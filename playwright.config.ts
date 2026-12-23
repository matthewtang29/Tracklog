import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  workers: 2,
  timeout: 40_000,
  use: { baseURL: "http://localhost:3100", trace: "retain-on-failure", ...(process.env.CI ? {} : process.platform === "win32" ? { channel: "msedge" } : {}) },
  webServer: { command: "node e2e/server.ts", url: "http://localhost:3100/api/health", reuseExistingServer: false },
});
