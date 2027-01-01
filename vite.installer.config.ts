import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { resolve } from "node:path";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": resolve(__dirname, "src"),
    },
  },
  clearScreen: false,
  build: {
    target: "es2021",
    outDir: "dist-installer",
    emptyOutDir: true,
    rollupOptions: {
      input: {
        installer: resolve(__dirname, "installer.html"),
      },
    },
  },
});
