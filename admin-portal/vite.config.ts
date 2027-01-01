import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5174,
    // Proxy API calls through the main nginx container (5173) which routes to the backend container
    proxy: {
      "/api": {
        target: "http://127.0.0.1:5173",
        changeOrigin: true,
        rewrite: (path) => path,
      },
    },
  },
  build: { outDir: "dist" },
});
