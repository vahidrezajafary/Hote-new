import { createFileRoute } from "@tanstack/react-router";

// The same release image runs in every installation. Only the publishable key is public.
export const Route = createFileRoute("/api/public/auth-config")({
  server: { handlers: { GET: async () => {
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"] ?? process.env["SUPABASE_ANON_KEY"];
    if (!key) return new Response("/* Authentication configuration unavailable */", {status:503});
    return new Response(`window.__ELY_PUBLIC_AUTH_KEY__=${JSON.stringify(key).replace(/</g,"\\u003c")};`, {
      headers: {"Content-Type":"application/javascript; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"},
    });
  } } },
});
