import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  fullyParallel: true,
  retries: process.env.CI ? 2 : 0,
  reporter: "list",
  use: {
    baseURL: "http://localhost:3100",
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npm run dev -- --port 3100",
    url: "http://localhost:3100",
    reuseExistingServer: !process.env.CI,
    env: {
      LEAD_DESTINATION_EMAIL: "test@example.com",
      RESEND_API_KEY: "re_test_key",
      // Force AddressField's plain-text fallback so E2E doesn't depend on
      // the live Google Places API, overriding any key set in .env.
      NEXT_PUBLIC_GOOGLE_PLACES_API_KEY: "",
    },
    timeout: 30_000,
  },
});
