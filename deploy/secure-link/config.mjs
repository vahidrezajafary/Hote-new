export function parseConfig(text) {
  if (typeof text !== "string" || Buffer.byteLength(text) > 65536) throw Error("invalid_config");
  let o;
  let v;
  try {
    v = JSON.parse(text);
  } catch {}
  if (v) {
    const list = v.outbounds?.filter((x) => !["freedom", "blackhole", "dns"].includes(x.protocol));
    if (list && list.length !== 1) throw Error("unsupported_config");
    o = list?.[0] ?? v;
  } else {
    const u = new URL(text.trim());
    if (!["vless:", "trojan:"].includes(u.protocol)) throw Error("unsupported_config");
    const q = u.searchParams,
      security = q.get("security") || "tls",
      network = q.get("type") || "tcp";
    if (!["tls", "reality"].includes(security) || !["tcp", "ws", "grpc"].includes(network))
      throw Error("unsupported_config");
    const streamSettings = { network, security };
    if (security === "tls")
      streamSettings.tlsSettings = { serverName: q.get("sni") || u.hostname, allowInsecure: false };
    else
      streamSettings.realitySettings = {
        serverName: q.get("sni"),
        fingerprint: q.get("fp") || "chrome",
        publicKey: q.get("pbk"),
        shortId: q.get("sid") || "",
      };
    if (network === "ws")
      streamSettings.wsSettings = {
        path: q.get("path") || "/",
        headers: { Host: q.get("host") || u.hostname },
      };
    if (network === "grpc")
      streamSettings.grpcSettings = { serviceName: q.get("serviceName") || "" };
    o = {
      protocol: u.protocol.slice(0, -1),
      settings:
        u.protocol === "vless:"
          ? {
              vnext: [
                {
                  address: u.hostname,
                  port: Number(u.port || 443),
                  users: [
                    {
                      id: decodeURIComponent(u.username),
                      encryption: "none",
                      flow: q.get("flow") || "",
                    },
                  ],
                },
              ],
            }
          : {
              servers: [
                {
                  address: u.hostname,
                  port: Number(u.port || 443),
                  password: decodeURIComponent(u.username),
                },
              ],
            },
      streamSettings,
    };
  }
  if (!o || !["vless", "vmess", "trojan", "shadowsocks", "socks", "http"].includes(o.protocol))
    throw Error("unsupported_config");
  if (
    o.proxySettings ||
    o.sendThrough ||
    o.streamSettings?.sockopt ||
    o.streamSettings?.tlsSettings?.allowInsecure
  )
    throw Error("unsupported_config");
  const forbidden = new Set([
    "certificateFile",
    "keyFile",
    "certificates",
    "keyLog",
    "allowInsecure",
    "sockopt",
    "proxySettings",
    "dialerProxy",
    "finalmask",
    "tcpMptcp",
    "echConfigList",
  ]);
  function check(value) {
    if (!value || typeof value !== "object") return;
    for (const [k, v] of Object.entries(value)) {
      if (forbidden.has(k) && v !== false) throw Error("unsupported_config");
      check(v);
    }
  }
  check(o);
  const servers = o.settings?.vnext || o.settings?.servers;
  if (!Array.isArray(servers) || servers.length !== 1) throw Error("invalid_config");
  for (const s of servers) {
    if (
      typeof s.address !== "string" ||
      s.address.length > 253 ||
      !/^[a-zA-Z0-9.:-]+$/.test(s.address) ||
      !Number.isInteger(s.port) ||
      s.port < 1 ||
      s.port > 65535
    )
      throw Error("invalid_config");
  }
  return {
    log: { loglevel: "none" },
    inbounds: [{ listen: "127.0.0.1", port: 10809, protocol: "http" }],
    outbounds: [
      {
        protocol: o.protocol,
        tag: "secure",
        settings: o.settings,
        streamSettings: o.streamSettings,
      },
    ],
  };
}
