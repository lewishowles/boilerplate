import { getMissingEnvKeys, getRequiredEnvKeys } from "./env-settings.js";
import { alias } from "./support/aliases.js";
import { componentsResolver } from "@lewishowles/components/resolver";
import { comments, lintConfig, vue as vueLint } from "@lewishowles/lint-config/layers";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, lazyPlugins, loadEnv } from "vite-plus";

import fmt from "./.oxfmtrc.json" with { type: "json" };
import localLintConfig from "./.oxlintrc.json" with { type: "json" };
import importsConfig from "@lewishowles/lint-config/imports.json" with { type: "json" };
import tailwindcss from "@tailwindcss/vite";
import vue from "@vitejs/plugin-vue";
import Components from "unplugin-vue-components/vite";
import vueDevTools from "vite-plugin-vue-devtools";
import VueRouter from "vue-router/vite";

export default defineConfig(({ command, isPreview, mode }) => {
	// Preview serves a bundle that is already built, so its settings can no
	// longer change.
	if (!isPreview) {
		checkEnvSettings(command, mode);
	}

	return {
		staged: {
			"*": "vp check --fix",
		},
		// The project's formatter settings, plus the shared rules for sorting
		// and grouping imports.
		fmt: { ...fmt, ...importsConfig },
		// The shared Vue and comment lint rules, plus the project's own
		// settings from .oxlintrc.json. Vite+ only reads lint settings from
		// here, and lintConfig ignores the extends list in .oxlintrc.json, so
		// the shared layers are listed in both places. Keep the two lists in
		// step.
		lint: lintConfig([vueLint, comments], localLintConfig),
		base: "/",
		plugins: lazyPlugins(() => [
			VueRouter({
				dts: false,
				// Match the next Vue Router major release's default for the
				// experimental resolver.
				caseSensitive: true,
				// Vitest cannot stop the route plugin's own file watcher, so
				// test runs turn it off to avoid running out of open files.
				watch: !process.env.VITEST,
			}),
			Components({
				dts: false,
				// Automatically resolve components and layout components.
				dirs: ["src/components", "src/layout"],
				// Automatically resolve components in the component library.
				resolvers: [componentsResolver()],
			}),
			tailwindcss(),
			vue(),
			vueDevTools(),
		]),
		resolve: {
			alias,
		},
		optimizeDeps: {
			// The files Vite reads when the server starts to find the packages
			// to bundle: both HTML pages and every source file. Vite's own scan
			// only follows import lines from the HTML pages and misses some
			// packages, which it then finds on the first page load, reloading
			// the page and breaking the first component test of a fresh run.
			// Test files stay out because their packages only run in Node. The
			// Xano folder stays out because its package is only installed in
			// projects that choose Xano, and one missing package stops the
			// whole scan.
			entries: [
				"index.html",
				"test/component/gallery/index.html",
				"src/**/*.{js,vue}",
				"!src/**/*.{pw,test}.js",
				"!src/composables/api/xano/**",
			],
		},
		build: {
			outDir: "build",
		},
	};
});

/**
 * Stops the dev server, or warns during a build, when a setting that the root
 * .env.example asks for is missing or empty. The message names the missing
 * settings but never shows any values. Lint and the pre-commit check load this
 * config as a build, so they show the same warning.
 *
 * @param  {string}  command
 *     "serve" for the dev server, or "build" for a production build.
 * @param  {string}  mode
 *     The Vite mode, which decides which .env files Vite loads.
 *
 * @throws  {Error}
 *     When the dev server starts with required settings missing, so it stops
 *     before serving the app.
 */
function checkEnvSettings(command, mode) {
	// Unit tests and the browser and component test servers run without API
	// settings.
	if (process.env.VITEST || process.env.SKIP_ENV_CHECK === "true") {
		return;
	}

	// The file that lists the settings the project needs. The unmodified
	// template has none, so there is nothing to check.
	const examplePath = resolve(process.cwd(), ".env.example");

	if (!existsSync(examplePath)) {
		return;
	}

	// The values Vite loads for this mode from .env files and the shell, in
	// Vite's own priority order.
	const values = loadEnv(mode, process.cwd(), "");

	// Mock data mode serves sample rows and needs no API settings.
	if (values.VITE_MOCK_DATA === "true") {
		return;
	}

	// The settings without a "# Optional" line above them.
	const requiredKeys = getRequiredEnvKeys(readFileSync(examplePath, "utf8"));
	// The required settings that are missing or empty.
	const missingKeys = getMissingEnvKeys(requiredKeys, values);

	if (missingKeys.length === 0) {
		return;
	}

	// The terminal message, with each missing setting on its own line.
	const message = [
		"These settings are missing or empty. Copy them from .env.example into .env and fill them in:",
		...missingKeys.map((key) => `- ${key}`),
	].join("\n");

	if (command === "serve") {
		throw new Error(message);
	}

	console.warn(message);
}
