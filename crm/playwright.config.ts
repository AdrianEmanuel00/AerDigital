import { existsSync } from "node:fs";
import { defineConfig } from "@playwright/test";

const chromium = "/opt/pw-browsers/chromium";

/** Cere Supabase local pornit și `npm run build` făcut cu .env.local către el. */
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 90_000,
  expect: { timeout: 10_000 },
  workers: 1,
  reporter: "list",
  use: {
    actionTimeout: 10_000, navigationTimeout: 15_000,
    baseURL: "http://127.0.0.1:3000", locale: "ro-RO", timezoneId: "America/New_York", // alt fus orar: orele trebuie să rămână cele din România
    launchOptions: existsSync(chromium) ? { executablePath: chromium } : {},
  },
  webServer: { command: "npm start -- -H 127.0.0.1", url: "http://127.0.0.1:3000/login", reuseExistingServer: true },
});
