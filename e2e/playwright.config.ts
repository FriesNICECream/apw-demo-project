import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  workers: 1,
  use: {
    baseURL: "http://localhost:3200",
  },
  projects: [
    { name: "desktop", use: devices["Desktop Chrome"] },
    { name: "mobile", use: devices["Pixel 5"] },
  ],
});
