import http from "node:http";
import https from "node:https";
import tls from "node:tls";
import { spawn, execFile } from "node:child_process";
import { promisify } from "node:util";
import { readFile, writeFile, rename, mkdir } from "node:fs/promises";
import {
  createHmac,
  timingSafeEqual,
  createHash,
  randomBytes,
  createCipheriv,
  createDecipheriv,
} from "node:crypto";
import { parseConfig } from "./config.mjs";
const key = process.env.HOTEL_CONTROL_KEY;
if (!key) throw Error("key_required");
const secret = createHash("sha256").update(key).digest(),
  dir = "/state";
await mkdir(dir, { recursive: true });
let enabled = false,
  child = null,
  busy = false,
  configured = false,
  lastTest = null,
  events = [];
const seen = new Map();
function event(kind) {
  events = [{ at: new Date().toISOString(), kind }, ...events].slice(0, 60);
  void writeFile(dir + "/events.json", JSON.stringify(events), { mode: 0o600 }).catch(() => {});
}
try {
  events = JSON.parse(await readFile(dir + "/events.json", "utf8"));
} catch {}
async function save(config, on) {
  const iv = randomBytes(12),
    c = createCipheriv("aes-256-gcm", secret, iv),
    data = Buffer.concat([c.update(JSON.stringify({ config, enabled: on })), c.final()]);
  await writeFile(
    dir + "/settings.tmp",
    JSON.stringify({
      iv: iv.toString("hex"),
      tag: c.getAuthTag().toString("hex"),
      data: data.toString("hex"),
    }),
    { mode: 0o600 },
  );
  await rename(dir + "/settings.tmp", dir + "/settings.json");
}
// Restore the previous working profile if a replacement cannot be started or persisted.
async function replace(config) {
  const previous = configured ? await stored() : null;
  try {
    if (enabled) await start(config);
    await save(config, enabled);
  } catch (e) {
    if (previous && enabled) {
      try {
        await start(previous.config);
      } catch {
        event("restore_failed");
      }
    }
    throw e;
  }
}
async function stored() {
  const b = JSON.parse(await readFile(dir + "/settings.json", "utf8")),
    c = createDecipheriv("aes-256-gcm", secret, Buffer.from(b.iv, "hex"));
  c.setAuthTag(Buffer.from(b.tag, "hex"));
  return JSON.parse(Buffer.concat([c.update(Buffer.from(b.data, "hex")), c.final()]));
}
async function stop() {
  if (child) {
    const p = child;
    child = null;
    await new Promise((r) => {
      p.once("exit", r);
      p.kill();
      setTimeout(() => {
        p.kill("SIGKILL");
        r();
      }, 2000).unref();
    });
  }
}
async function start(config) {
  await writeFile("/tmp/link.json", JSON.stringify(config), { mode: 0o600 });
  await promisify(execFile)(
    "/usr/local/bin/link-core",
    ["run", "-test", "-config", "/tmp/link.json"],
    { timeout: 8000 },
  );
  await stop();
  const p = spawn("/usr/local/bin/link-core", ["run", "-config", "/tmp/link.json"], {
    stdio: "ignore",
  });
  child = p;
  p.on("exit", () => {
    if (child === p) {
      child = null;
      event("disconnected");
    }
  });
  await new Promise((r) => setTimeout(r, 500));
  if (child !== p) throw Error("start_failed");
  event("started");
}
async function socket() {
  if (!enabled)
    return tls.connect({
      host: "generativelanguage.googleapis.com",
      port: 443,
      servername: "generativelanguage.googleapis.com",
    });
  if (!child) throw Error("disconnected");
  return new Promise((resolve, reject) => {
    const r = http.request({
      host: "127.0.0.1",
      port: 10809,
      method: "CONNECT",
      path: "generativelanguage.googleapis.com:443",
      timeout: 10000,
    });
    r.on("connect", (res, s, head) => {
      if (res.statusCode !== 200) {
        s.destroy();
        return reject(Error("connect_failed"));
      }
      if (head.length) s.unshift(head);
      resolve(tls.connect({ socket: s, servername: "generativelanguage.googleapis.com" }));
    });
    r.on("timeout", () => r.destroy(Error("timeout")));
    r.on("error", reject);
    r.end();
  });
}
async function forward(req, res) {
  try {
    const s = await socket();
    s.setTimeout(30000, () => s.destroy());
    const agent = new https.Agent();
    agent.createConnection = (_o, cb) => {
      cb(null, s);
      return s;
    };
    const headers = { ...req.headers, host: "generativelanguage.googleapis.com" };
    delete headers["x-link-key"];
    delete headers.cookie;
    delete headers.authorization;
    const upstream = https.request(
      {
        host: "generativelanguage.googleapis.com",
        path: req.url,
        method: req.method,
        headers,
        agent,
      },
      (r) => {
        res.writeHead(r.statusCode, r.headers);
        r.pipe(res);
      },
    );
    upstream.on("error", () => {
      if (!res.headersSent) res.writeHead(502);
      res.end();
    });
    req.pipe(upstream);
    res.on("close", () => upstream.destroy());
  } catch {
    res.writeHead(502).end();
  }
}
function status() {
  return { available: true, configured, enabled, running: !!child, lastTest, events };
}
const server = http.createServer(async (req, res) => {
  if (req.url !== "/control") {
    if (req.headers["x-link-key"] !== key) return res.writeHead(403).end();
    return forward(req, res);
  }
  try {
    let body = "";
    for await (const b of req) {
      body += b;
      if (body.length > 70000) throw Error("invalid_config");
    }
    const time = req.headers["x-control-time"],
      sig = req.headers["x-control-signature"];
    if (
      typeof time !== "string" ||
      typeof sig !== "string" ||
      !/^\d+$/.test(time) ||
      Math.abs(Date.now() - Number(time)) > 30000 ||
      !/^[a-f0-9]{64}$/.test(sig) ||
      seen.has(sig) ||
      !timingSafeEqual(
        createHmac("sha256", key)
          .update(time + "." + body)
          .digest(),
        Buffer.from(sig, "hex"),
      )
    )
      return res.writeHead(401).end();
    seen.set(sig, Date.now());
    for (const [k, t] of seen) if (Date.now() - t > 60000) seen.delete(k);
    const d = JSON.parse(body);
    if (d.action === "status")
      return res
        .writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" })
        .end(JSON.stringify(status()));
    if (busy) throw Error("busy");
    busy = true;
    try {
      if (d.action === "save") {
        const config = parseConfig(d.config);
        await writeFile("/tmp/check.json", JSON.stringify(config), { mode: 0o600 });
        await promisify(execFile)(
          "/usr/local/bin/link-core",
          ["run", "-test", "-config", "/tmp/check.json"],
          { timeout: 8000 },
        );
        await replace(config);
        configured = true;
        lastTest = null;
        event("saved");
      } else if (d.action === "connect") {
        const s = await stored();
        await start(s.config);
        enabled = true;
        await save(s.config, true);
      } else if (d.action === "disconnect") {
        const s = await stored();
        await stop();
        enabled = false;
        await save(s.config, false);
        lastTest = null;
        event("direct");
      } else if (d.action === "test") {
        const t = Date.now();
        try {
          const s = await socket();
          await new Promise((resolve, reject) => {
            s.setTimeout(12000, () => s.destroy(Error("timeout")));
            s.once("secureConnect", resolve);
            s.once("error", reject);
          });
          s.destroy();
          lastTest = {
            ok: true,
            ms: Date.now() - t,
            at: new Date().toISOString(),
            route: enabled ? "secure" : "direct",
          };
          event("test_ok");
        } catch {
          lastTest = {
            ok: false,
            at: new Date().toISOString(),
            route: enabled ? "secure" : "direct",
          };
          event("test_failed");
        }
      } else if (d.action !== "status") throw Error("invalid_action");
    } finally {
      busy = false;
    }
    res
      .writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" })
      .end(JSON.stringify(status()));
  } catch (e) {
    res
      .writeHead(400, { "Content-Type": "application/json" })
      .end(
        JSON.stringify({
          error: ["invalid_config", "unsupported_config", "busy"].includes(e.message)
            ? e.message
            : "operation_failed",
        }),
      );
  }
});
let activeSockets = 0;
server.on("upgrade", async (req, client, head) => {
  const url = new URL(req.url, "http://local");
  const token = url.searchParams.get("access_token");
  if (
    activeSockets >= 100 ||
    req.url.length > 8192 ||
    !/^\/ws\/google\.ai\.generativelanguage\.v1beta\.GenerativeService\.BidiGenerateContentConstrained$/.test(
      url.pathname,
    ) ||
    !token?.startsWith("auth_tokens/") ||
    !req.headers["sec-websocket-key"]
  )
    return client.destroy();
  activeSockets++;
  let remote;
  let closed = false;
  client.on("error", () => client.destroy());
  client.once("close", () => {
    closed = true;
    activeSockets--;
    remote?.destroy();
  });
  const timer = setTimeout(() => {
    client.destroy();
    remote?.destroy();
  }, 15000);
  timer.unref();
  try {
    remote = await socket();
    if (closed) {
      clearTimeout(timer);
      return remote.destroy();
    }
    remote.once("error", () => client.destroy());
    remote.once("close", () => {
      clearTimeout(timer);
      client.destroy();
    });
    remote.once("secureConnect", () => {
      clearTimeout(timer);
      remote.setTimeout(120000, () => remote.destroy());
      remote.write(
        `GET ${req.url} HTTP/1.1\r\nHost: generativelanguage.googleapis.com\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: ${req.headers["sec-websocket-key"]}\r\nSec-WebSocket-Version: 13\r\n\r\n`,
      );
      if (head.length) remote.write(head);
      remote.pipe(client);
      client.pipe(remote);
    });
  } catch {
    clearTimeout(timer);
    client.destroy();
  }
});
try {
  const s = await stored();
  configured = true;
  enabled = s.enabled;
  if (enabled) await start(s.config);
} catch {
  if (enabled) event("restore_failed");
}
server.requestTimeout = 30000;
server.headersTimeout = 15000;
server.maxHeadersCount = 40;
server.listen(9091, "0.0.0.0");
setInterval(async () => {
  if (enabled && !child && !busy) {
    busy = true;
    try {
      await start((await stored()).config);
    } catch {
    } finally {
      busy = false;
    }
  }
}, 15000).unref();
