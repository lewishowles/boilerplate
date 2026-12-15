import {
	chromiumProject,
	loadTestEnv,
	sharedUse,
	snapshotDir,
} from "@lewishowles/testing/playwright";
import { defineConfig } from "@playwright/test";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

// Directory containing this end-to-end test configuration.
const configDir = dirname(fileURLToPath(import.meta.url));
// Port for the dev server that the tests start. It stays off 5173, where
// another project's dev server may already be running.
const testServerPort = 5199;

loadTestEnv(configDir);

// The address of an app that is already running, such as a deployed copy, for
// the tests to open instead of starting this project's dev server. It is read
// after loadTestEnv so that a value set in the project .env file counts.
const existingAppUrl = process.env.VITE_APP_URL;

export default defineConfig({
	testDir: "./e2e/journeys",
	testMatch: "**/*.e2e.js",
	snapshotDir: snapshotDir(configDir),
	reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
	fullyParallel: Boolean(process.env.CI),
	retries: process.env.CI ? 1 : 0,
	workers: process.env.CI ? 2 : 1,
	use: {
		...sharedUse,
		baseURL: existingAppUrl ?? `http://localhost:${testServerPort}`,
		trace: process.env.CI ? "on-first-retry" : "off",
	},
	projects: [chromiumProject],
	// Start a new dev server for every run, unless VITE_APP_URL names an app
	// that is already running. Stop with an "already used" error when the port
	// is taken, so the tests never open a different app by mistake.
	webServer: existingAppUrl
		? undefined
		: {
				// --bypass-lock lets this server start while the project's own
				// dev server is open, which Vite otherwise refuses.
				command: `bun run dev --port ${testServerPort} --strictPort --bypass-lock`,
				// The journeys test page focus, not logging in, so the server
				// skips the login check and the tests pass without a live API.
				env: { SKIP_ENV_CHECK: "true", VITE_MOCK_AUTH: "true" },
				url: `http://localhost:${testServerPort}`,
				reuseExistingServer: false,
			},
});
