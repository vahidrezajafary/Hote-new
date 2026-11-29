// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// Never set ssr.external or resolve.external: the Worker has no runtime module resolution, so
// the build fails. Never add compression (compressPublicAssets, vite-plugin-compression):
// hosting already compresses at the edge.
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

export default defineConfig({
  ...(process.env["NITRO_PRESET"] === "node-server" ? { nitro: { preset: "node-server" } } : {}),
  vite: { plugins: process.env["NITRO_PRESET"] === "node-server" ? [{
    name: "standalone-auth-client", enforce: "pre" as const,
    // The shared config resolves @ aliases before user resolveId hooks. Transform
    // the resolved module so Windows and Linux builds both use same-origin Auth.
    transform(_code: string, id: string) {
      if (id.replace(/\\/g, "/").split("?")[0]?.endsWith("/src/integrations/supabase/client.ts")) {
        return { code: 'export { supabase } from "@/lib/standalone-client";', map: null };
      }
      return null;
    },
  }] : [] },
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
});
