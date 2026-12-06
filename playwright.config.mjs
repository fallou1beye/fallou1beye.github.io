import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests",
  timeout: 45_000,
  fullyParallel: true,
  reporter: [["list"]],
  use: { baseURL: "http://localhost:4173", channel: "chrome", reducedMotion: "reduce" },
  webServer: { command: "node tools/serve.mjs", url: "http://localhost:4173/", reuseExistingServer: true },
});
