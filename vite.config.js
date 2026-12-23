import { defineConfig } from "vite";

import tailwindcss from "@tailwindcss/vite";
export default defineConfig({
  plugins: [tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        // Las librerías base casi no cambian: en archivos aparte, el navegador las conserva entre versiones.
        manualChunks(id) {
          if (/node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/.test(id)) return "react";
          if (/node_modules[\\/]preline[\\/]/.test(id)) return "preline";
          if (/node_modules[\\/]zod[\\/]/.test(id)) return "zod";
        },
      },
    },
  },
  server: {
    port: 5174,
    hmr: {
      overlay: false, // Opcional: desactiva el overlay de errores HMR
    },
    watch: {
      usePolling: true, // Útil en algunos entornos como Docker/WSL2
    },
  },
});
