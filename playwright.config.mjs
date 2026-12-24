import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 180_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["json", { outputFile: "test-results/e2e-results.json" }]],
  outputDir: "test-results/e2e-artifacts",
  webServer: {
    command: "node tests/e2e/fixture-server.mjs",
    port: 8734,
    reuseExistingServer: true,
    timeout: 20_000,
  },
});
