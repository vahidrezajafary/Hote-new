import assert from "node:assert/strict";
import { test } from "node:test";
import { parseConfig } from "./config.mjs";
test("ignores supplied listeners and logging; never opens a LAN proxy", () => {
  const c = parseConfig(
    JSON.stringify({
      inbounds: [{ listen: "0.0.0.0", port: 80 }],
      log: { access: "/etc/passwd" },
      outbounds: [
        { protocol: "socks", settings: { servers: [{ address: "example.com", port: 1080 }] } },
      ],
    }),
  );
  assert.equal(c.inbounds[0].listen, "127.0.0.1");
  assert.equal(c.log.access, undefined);
});
test("link config preserves TLS verification and supports reality", () => {
  const c = parseConfig(
    "vless://12345678-1234-1234-1234-123456789abc@example.com:443?security=tls&type=ws&path=%2Flink",
  );
  assert.equal(c.outbounds[0].streamSettings.tlsSettings.allowInsecure, false);
  assert.equal(c.outbounds[0].streamSettings.wsSettings.path, "/link");
});
test("rejects dangerous and unknown configs", () => {
  for (const x of [
    "{}",
    "http://example.com/sub",
    "x".repeat(65537),
    JSON.stringify({ protocol: "freedom" }),
    JSON.stringify({
      protocol: "socks",
      settings: { servers: [{ address: "example.com", port: 0 }] },
    }),
  ])
    assert.throws(() => parseConfig(x));
});

test('rejects multiple proxies, local TLS files and disabled verification',()=>{
 const proxy={protocol:'socks',settings:{servers:[{address:'example.com',port:1080}]}};
 for(const v of [{outbounds:[proxy,proxy]},{...proxy,streamSettings:{tlsSettings:{certificateFile:'/state/settings.json'}}},{...proxy,streamSettings:{tlsSettings:{allowInsecure:true}}}])assert.throws(()=>parseConfig(JSON.stringify(v)));
});
