import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createHmac } from "node:crypto";
import { createControl, publicAddress, validSettings } from "./server.mjs";
test("public address filter", () => {
  for (const ip of [
    "127.0.0.1",
    "10.0.0.2",
    "169.254.169.254",
    "100.64.1.1",
    "::1",
    "::ffff:127.0.0.1",
    "fc00::1",
    "192.0.2.2",
  ])
    assert.equal(publicAddress(ip), false, ip);
  for (const ip of ["1.1.1.1", "8.8.8.8", "2606:4700:4700::1111"])
    assert.equal(publicAddress(ip), true, ip);
  assert.equal(
    validSettings({
      domain: "x.example.com\n:9000",
      email: "x@y.com",
      terms: true,
      domainOnly: true,
    }),
    false,
  );
});
test("signed setup, DNS guard, certificate pending/valid, renewal and replay", async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "ely-control-test-"));
  let cert = null,
    ips = ["127.0.0.1"],
    loads = [],
    probes = 0;
  const app = createControl({
    directory,
    key: "test-only",
    resolveDNS: async () => ips,
    probeTCP: async () => {
      probes++;
      return true;
    },
    loadProxy: async (s, force) => loads.push({ s, force }),
    readCertificate: async () => cert,
  });
  await new Promise((r) => app.server.listen(0, "127.0.0.1", r));
  const url = `http://127.0.0.1:${app.server.address().port}/control`;
  let seq = 0;
  const signed = (data) => {
    const body = JSON.stringify(data),
      time = String(Date.now() + seq++);
    return {
      method: "POST",
      body,
      headers: {
        "x-control-time": time,
        "x-control-signature": createHmac("sha256", "test-only")
          .update(time + "." + body)
          .digest("hex"),
      },
    };
  };
  const send = async (data) => {
    const r = await fetch(url, signed(data));
    return { status: r.status, data: await r.json() };
  };
  try {
    assert.equal((await fetch(url, { method: "POST", body: "{}" })).status, 401);
    assert.equal((await send({ action: "status" })).data.phase, "unconfigured");
    const settings = {
      domain: "hotel.example.com",
      email: "admin@example.com",
      terms: true,
      domainOnly: true,
      mode: "local",
    };
    assert.equal((await send({ action: "domain", settings })).data.error, "public_dns_required");
    assert.equal(probes, 0);
    assert.equal(loads.length, 0);
    ips = ["1.1.1.1"];
    let r = await send({ action: "domain", settings });
    assert.equal(r.data.phase, "pending");
    assert.equal(loads.length, 1);
    cert = { expiresAt: "2027-02-23T00:00:00Z", daysLeft: 90, serial: "test", issuer: "test" };
    r = await send({ action: "status" });
    assert.equal(r.data.phase, "secure");
    assert.ok(r.data.events.some((e) => e.kind === "certificate_valid"));
    await send({ action: "renew" });
    assert.equal(loads.at(-1).force, true);
    const request = signed({ action: "status" });
    assert.equal((await fetch(url, request)).status, 200);
    assert.equal((await fetch(url, request)).status, 401);
    await app.restore();
    assert.equal(loads.at(-1).s.domain, settings.domain);
  } finally {
    await new Promise((r) => app.server.close(r));
    await rm(directory, { recursive: true, force: true });
  }
});
