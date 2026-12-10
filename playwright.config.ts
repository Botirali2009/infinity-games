import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:3311";
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;

export default defineConfig({
  testDir: "./tests",
  timeout: 90_000,
  expect: { timeout: 25_000 },
  use: {
    baseURL,
    browserName: "chromium",
    launchOptions: {
      executablePath,
      args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
    },
  },
  webServer: {
    command: "npm run start -- --hostname 127.0.0.1 --port 3311",
    url: baseURL,
  },
});
