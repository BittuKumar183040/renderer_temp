import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The API runs on port 3000, the app on port 5173.
// The proxy lets the app call "/api/..." during local development.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      "/api": "http://localhost:3000",
      "/uploads": "http://localhost:3000",
    },
  },
});
