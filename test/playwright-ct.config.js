import {
	chromiumProject,
	loadTestEnv,
	sharedUse,
	snapshotDir,
} from "@lewishowles/testing/playwright";
import { defineConfig } from "@playwright/test";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// Directory containing this component-test configuration.
const configDir = dirname(fileURLToPath(import.meta.url));
// Port for the dev server that the tests start. It stays off 5173, where
// another project's dev server may already be running.
const testServerPort = 5199;
// Gallery page served by the app's Vite development server.
const galleryUrl = `http://localhost:${testServerPort}/test/component/gallery/index.html`;

loadTestEnv(configDir);

export default defineConfig({
	testDir: join(configDir, "../src"),
	testMatch: "**/*.pw.js",
	snapshotDir: snapshotDir(configDir),
	reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
	fullyParallel: Boolean(process.env.CI),
	retries: process.env.CI ? 1 : 0,
	workers: process.env.CI ? 2 : 1,
	use: {
		...sharedUse,
		baseURL: galleryUrl,
		reuseContext: true,
		serviceWorkers: "block",
		trace: process.env.CI ? "on-first-retry" : "off",
	},
	projects: [chromiumProject],
	// Start a new dev server for every run and stop with an "already used"
	// error when the port is taken, so the tests never open a different app.
	webServer: {
		// --bypass-lock lets this server start while the project's own dev
		// server is open, which Vite otherwise refuses.
		command: `bun run dev --port ${testServerPort} --strictPort --bypass-lock`,
		env: { SKIP_ENV_CHECK: "true" },
		reuseExistingServer: false,
		url: galleryUrl,
	},
});
