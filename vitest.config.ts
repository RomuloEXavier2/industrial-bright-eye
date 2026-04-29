import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react-swc";
import path from "path";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
    // Stubs para que módulos que criam o supabase client no topo
    // (ex: src/integrations/supabase/client.ts) não quebrem ao serem importados.
    // Estes valores NUNCA tocam um Supabase real.
    env: {
      VITE_SUPABASE_URL: "http://localhost:54321",
      VITE_SUPABASE_PUBLISHABLE_KEY: "test-stub-key",
      VITE_SUPABASE_PROJECT_ID: "test-stub",
      VITE_ENABLE_SIMULATOR: "false",
    },
  },
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
});
