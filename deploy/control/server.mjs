import http from "node:http";
import { createHmac, timingSafeEqual } from "node:crypto";
import { readFile, writeFile, mkdir, rename } from "node:fs/promises";
import { Resolver } from "node:dns/promises";
import tls from "node:tls";
import net from "node:net";
import { pathToFileURL } from "node:url";
export const domainPattern =
  /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
const blocked = new net.BlockList(),
  blocked6 = new net.BlockList();
for (const [ip, bits] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.168.0.0", 16],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
])
  blocked.addSubnet(ip, bits, "ipv4");
for (const [ip, bits] of [
  ["::", 128],
  ["::1", 128],
  ["::ffff:0:0", 96],
  ["fc00::", 7],
  ["fe80::", 10],
  ["ff00::", 8],
  ["2001:db8::", 32],
  ["2002::", 16],
])
  blocked6.addSubnet(ip, bits, "ipv6");
export function publicAddress(ip) {
  const family = net.isIP(ip);
  return !!family && !(family === 4 ? blocked : blocked6).check(ip, family === 4 ? "ipv4" : "ipv6");
}
export function validSettings(s) {
  return (
    !!s &&
    domainPattern.test(s.domain) &&
    !s.domain.endsWith(".local") &&
    typeof s.email === "string" &&
    /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(s.email) &&
    s.terms === true &&
    typeof s.domainOnly === "boolean"
  );
}
export function config(s) {
  return `{
 admin unix//admin/caddy.sock
 auto_https disable_redirects
 email ${s.email}
}
(supabase_routes) {
 handle_path /auth/v1/* { reverse_proxy auth:9999 }
 handle_path /rest/v1/* { reverse_proxy rest:3000 }
 handle /storage/v1/* { reverse_proxy storage:5000 }
 handle { respond "Not found" 404 }
}
(app_routes) {
 handle_path /secure-ai/ws/* {
  rewrite * /ws{path}
  reverse_proxy secure-link:9091
 }
 handle /supabase/auth/v1/admin* { respond "Not found" 404 }
 handle_path /supabase/* { import supabase_routes }
 handle { reverse_proxy app:3000 }
}
:8080 { import supabase_routes }
:8081 { import app_routes }
:80 { respond "ELY server ready for HTTPS setup." 200 }
${s.domain} {
 tls {
  issuer acme {
   dir https://acme-v02.api.letsencrypt.org/directory
  }
 }
 import app_routes
}
http://${s.domain} {
 redir https://${s.domain}{uri} permanent
}
`;
}
export function expand(text) {
  return text.replace(/\{ ([^{}\n]+) \}/g, "{\n $1\n}").replace(/\{ ([^{}\n]+) \}/g, "{\n $1\n}");
}
function tcp(host, port) {
  return new Promise((resolve) => {
    const s = net.connect({ host, port });
    const finish = (ok) => {
      s.destroy();
      resolve(ok);
    };
    s.setTimeout(2500, () => finish(false));
    s.once("connect", () => finish(true));
    s.once("error", () => finish(false));
  });
}
async function publicDNS(domain) {
  const r = new Resolver({ timeout: 2500, tries: 1 });
  r.setServers(["1.1.1.1", "8.8.8.8"]);
  const results = await Promise.allSettled([r.resolve4(domain), r.resolve6(domain)]);
  return [...new Set(results.flatMap((x) => (x.status === "fulfilled" ? x.value : [])))];
}
export function createControl({
  directory = "/control/state",
  socketPath = "/admin/caddy.sock",
  resolveDNS = publicDNS,
  probeTCP = tcp,
  loadProxy = null,
  readCertificate = null,
  key = process.env.HOTEL_CONTROL_KEY,
} = {}) {
  const used = new Map();
  let busy = false;
  let eventChain = Promise.resolve();
  let certStamp = "";
  let lastDiagnostics = null;
  const statePath = directory + "/config.json",
    eventsPath = directory + "/events.json";
  const state = async () => {
    try {
      return JSON.parse(await readFile(statePath, "utf8"));
    } catch {
      return { domain: "", email: "", domainOnly: true, mode: "local" };
    }
  };
  const events = async () => {
    try {
      return JSON.parse(await readFile(eventsPath, "utf8"));
    } catch {
      return [];
    }
  };
  const event = (kind, detail = "") => {
    eventChain = eventChain
      .then(async () => {
        const rows = await events();
        rows.unshift({ at: new Date().toISOString(), kind, detail });
        await mkdir(directory, { recursive: true });
        await writeFile(eventsPath + ".tmp", JSON.stringify(rows.slice(0, 100)), { mode: 0o600 });
        await rename(eventsPath + ".tmp", eventsPath);
      })
      .catch(() => {
        console.error("Could not persist HTTPS event");
      });
    return eventChain;
  };
  const certificate =
    readCertificate ??
    ((domain) => {
      if (!domain) return Promise.resolve(null);
      return new Promise((resolve) => {
        const socket = tls.connect(
          { host: "gateway", port: 443, servername: domain, rejectUnauthorized: true },
          () => {
            const c = socket.getPeerCertificate();
            socket.end();
            if (!c.valid_to || tls.checkServerIdentity(domain, c)) return resolve(null);
            resolve({
              expiresAt: new Date(c.valid_to).toISOString(),
              daysLeft: Math.floor((Date.parse(c.valid_to) - Date.now()) / 86400000),
              issuer: c.issuer?.O || "",
              serial: c.serialNumber,
            });
          },
        );
        socket.setTimeout(4000, () => {
          socket.destroy();
          resolve(null);
        });
        socket.on("error", () => resolve(null));
      });
    });
  const load =
    loadProxy ??
    ((s, force = false) =>
      new Promise((resolve, reject) => {
        const req = http.request(
          {
            socketPath,
            path: "/load",
            method: "POST",
            headers: {
              "Content-Type": "text/caddyfile",
              ...(force ? { "Cache-Control": "must-revalidate" } : {}),
            },
          },
          (res) => {
            res.resume();
            res.on("end", () =>
              res.statusCode === 200 ? resolve() : reject(Error("proxy_configuration_failed")),
            );
          },
        );
        req.setTimeout(7000, () => req.destroy(Error("proxy_timeout")));
        req.on("error", reject);
        req.end(expand(config(s)));
      }));
  const status = async () => {
    const s = await state(),
      cert = await certificate(s.domain);
    const stamp = cert?.serial ?? cert?.expiresAt ?? "";
    if (stamp && stamp !== certStamp) {
      await event("certificate_valid", cert.expiresAt);
      certStamp = stamp;
    }
    if (!stamp) certStamp = "";
    return {
      ...s,
      available: true,
      certificate: cert,
      storageFreeBytes: null,
      checkedAt: new Date().toISOString(),
      phase: !s.domain ? "unconfigured" : cert ? "secure" : "pending",
      autoRenew: true,
      diagnostics: lastDiagnostics,
      events: await events(),
    };
  };
  const diagnose = async (domain) => {
    if (!domainPattern.test(domain)) throw Error("invalid_domain");
    const addresses = await resolveDNS(domain);
    const safe = addresses.length > 0 && addresses.every(publicAddress);
    const ports = safe
      ? await Promise.all(
          addresses
            .slice(0, 4)
            .map(async (address) => ({
              address,
              http: await probeTCP(address, 80),
              https: await probeTCP(address, 443),
            })),
        )
      : [];
    return {
      domain,
      addresses,
      publicDNS: safe,
      ports,
      checkedAt: new Date().toISOString(),
      scope: "from_server_not_external",
    };
  };
  const server = http.createServer(async (req, res) => {
    let action = "";
    try {
      if (req.method !== "POST" || req.url !== "/control") {
        res.writeHead(404).end();
        return;
      }
      let body = "";
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 8192) throw Error("invalid_request");
      }
      const time = req.headers["x-control-time"],
        sig = req.headers["x-control-signature"];
      if (
        !key ||
        typeof time !== "string" ||
        typeof sig !== "string" ||
        !Number.isFinite(Number(time)) ||
        Math.abs(Date.now() - Number(time)) > 30000 ||
        !/^[a-f0-9]{64}$/.test(sig)
      )
        throw Error("unauthorized");
      const expected = createHmac("sha256", key)
        .update(time + "." + body)
        .digest();
      if (!timingSafeEqual(expected, Buffer.from(sig, "hex")) || used.has(sig))
        throw Error("unauthorized");
      used.set(sig, Date.now());
      for (const [k, v] of used) if (Date.now() - v > 60000) used.delete(k);
      const data = JSON.parse(body);
      action = data.action;
      if (action === "diagnose") {
        lastDiagnostics = await diagnose(data.domain);
        await event("diagnostics_checked", data.domain);
      } else if (action === "domain") {
        if (busy) throw Error("operation_busy");
        if (!validSettings(data.settings)) throw Error("invalid_settings");
        busy = true;
        try {
          const s = { ...data.settings, domainOnly: true };
          lastDiagnostics = await diagnose(s.domain);
          if (!lastDiagnostics.publicDNS) throw Error("public_dns_required");
          await event("https_requested", s.domain);
          await load(s);
          await mkdir(directory, { recursive: true });
          await writeFile(statePath + ".tmp", JSON.stringify(s), { mode: 0o600 });
          await rename(statePath + ".tmp", statePath);
          await event("configuration_applied", s.domain);
        } finally {
          busy = false;
        }
      } else if (action === "renew") {
        if (busy) throw Error("operation_busy");
        busy = true;
        try {
          const s = await state();
          if (!s.domain) throw Error("domain_required");
          await load(s, true);
          await event("renewal_check_requested", s.domain);
        } finally {
          busy = false;
        }
      } else if (action !== "status") throw Error("invalid_action");
      res
        .writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" })
        .end(JSON.stringify(await status()));
    } catch (e) {
      const allowed = [
        "unauthorized",
        "invalid_request",
        "invalid_domain",
        "invalid_settings",
        "public_dns_required",
        "operation_busy",
        "domain_required",
        "proxy_configuration_failed",
        "proxy_timeout",
      ];
      const error = allowed.includes(e.message) ? e.message : "operation_failed";
      if (error !== "unauthorized") await event("operation_failed", error);
      res
        .writeHead(error === "unauthorized" ? 401 : 400, { "Content-Type": "application/json" })
        .end(JSON.stringify({ error }));
    }
  });
  const restore = async () => {
    const s = await state();
    if (s.domain && !busy) {
      busy = true;
      try {
        await load(s);
        await status();
      } catch {
        await event("restore_failed");
      } finally {
        busy = false;
      }
    }
  };
  return { server, restore, status, diagnose };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const app = createControl();
  app.server.listen(9090, "0.0.0.0");
  void app.restore();
  setInterval(() => void app.restore(), 60000).unref();
}
