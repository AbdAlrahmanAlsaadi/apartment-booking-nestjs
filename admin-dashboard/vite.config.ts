import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Dev proxy avoids production CORS restrictions while testing against the live API.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/api": {
        target: "https://apartment-booking-api-3vds.onrender.com",
        changeOrigin: true,
      },
      "/uploads": {
        target: "https://apartment-booking-api-3vds.onrender.com",
        changeOrigin: true,
      },
    },
  },
});
