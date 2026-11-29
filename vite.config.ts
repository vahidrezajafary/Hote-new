import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsconfigPaths from "vite-tsconfig-paths";
import { nitro } from "nitro/vite";
export default defineConfig({
 define: { "import.meta.env.VITE_STANDALONE": JSON.stringify("true") },
 resolve: { dedupe: ["react", "react-dom", "@tanstack/react-router", "@tanstack/react-start"] },
 plugins: [tailwindcss(), tsconfigPaths(),tanstackStart({server:{entry:"server"}}),nitro({preset:"node-server"}),react()],
});
