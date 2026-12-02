import { getMissingEnvKeys, getRequiredEnvKeys } from "./env-settings.js";
import { describe, expect, test } from "vite-plus/test";

describe("getRequiredEnvKeys", () => {
	test("Includes uncommented assignments and ignores commented-out keys", () => {
		// Example text with an active key and a commented-out key.
		const exampleText = 'VITE_API_BASE_URL="https://example.com"\n# VITE_MOCK_DATA=true';

		expect(getRequiredEnvKeys(exampleText)).toEqual(["VITE_API_BASE_URL"]);
	});

	test("Skips a key with an Optional marker directly above it", () => {
		// Example text with a marked optional key and a required key.
		const exampleText = '# Optional\nVITE_VAPID_PUBLIC_KEY=""\nVITE_API_BASE_URL=""';

		expect(getRequiredEnvKeys(exampleText)).toEqual(["VITE_API_BASE_URL"]);
	});

	test("Does not skip a key when a blank line separates it from an Optional marker", () => {
		// Example text with a marker separated from the assignment.
		const exampleText = '# Optional\n\nVITE_API_BASE_URL=""';

		expect(getRequiredEnvKeys(exampleText)).toEqual(["VITE_API_BASE_URL"]);
	});

	test("Does not skip a key when a comment separates it from an Optional marker", () => {
		// Example text with a comment between the marker and assignment.
		const exampleText = '# Optional\n# API settings\nVITE_API_BASE_URL=""';

		expect(getRequiredEnvKeys(exampleText)).toEqual(["VITE_API_BASE_URL"]);
	});

	test("Reads CRLF lines and applies the Optional marker", () => {
		// Example text with Windows line endings.
		const exampleText =
			'# Optional\r\nVITE_VAPID_PUBLIC_KEY=""\r\nVITE_API_BASE_URL=""\r\nVITE_API_APP_GROUP=""';

		expect(getRequiredEnvKeys(exampleText)).toEqual(["VITE_API_BASE_URL", "VITE_API_APP_GROUP"]);
	});

	test("Lists duplicate needed keys once in first-seen order", () => {
		// Example text with a repeated key after a different key.
		const exampleText = 'VITE_API_BASE_URL=""\nVITE_API_APP_GROUP=""\nVITE_API_BASE_URL=""';

		expect(getRequiredEnvKeys(exampleText)).toEqual(["VITE_API_BASE_URL", "VITE_API_APP_GROUP"]);
	});

	test("Needs no keys from an empty example file", () => {
		expect(getRequiredEnvKeys("")).toEqual([]);
	});

	test("Ignores blank lines and reads keys with quoted example values", () => {
		// Example text with blank lines and both quote styles.
		const exampleText =
			"\nVITE_API_BASE_URL=\"https://example.com/api\"\n\nVITE_API_APP_GROUP='api:example'\n";

		expect(getRequiredEnvKeys(exampleText)).toEqual(["VITE_API_BASE_URL", "VITE_API_APP_GROUP"]);
	});
});

describe("getMissingEnvKeys", () => {
	test("Reports absent, empty, and whitespace-only values", () => {
		// Required keys covering the missing value cases.
		const requiredKeys = ["ABSENT", "EMPTY", "WHITESPACE"];
		// Loaded values for the keys that are present.
		const values = { EMPTY: "", WHITESPACE: " \t " };

		expect(getMissingEnvKeys(requiredKeys, values)).toEqual(requiredKeys);
	});

	test("Reports only the keys without a value", () => {
		// Required keys with one populated and one empty loaded value.
		const requiredKeys = ["VITE_API_BASE_URL", "VITE_API_APP_GROUP"];
		// Loaded values from the environment.
		const values = { VITE_API_BASE_URL: "https://example.com", VITE_API_APP_GROUP: "" };

		expect(getMissingEnvKeys(requiredKeys, values)).toEqual(["VITE_API_APP_GROUP"]);
	});

	test("Reports nothing when all needed values are filled in", () => {
		// The settings the example marks as needed.
		const requiredKeys = ["VITE_API_BASE_URL", "VITE_API_APP_GROUP"];
		// Every needed setting with a real value.
		const values = { VITE_API_BASE_URL: "https://example.com", VITE_API_APP_GROUP: "api:example" };

		expect(getMissingEnvKeys(requiredKeys, values)).toEqual([]);
	});

	test("Ignores loaded values not listed in the example", () => {
		// Only the example's key is needed.
		const requiredKeys = ["VITE_API_BASE_URL"];
		// The needed setting filled in, plus an empty setting the example
		// does not list.
		const values = { VITE_API_BASE_URL: "https://example.com", EXTRA_VALUE: "" };

		expect(getMissingEnvKeys(requiredKeys, values)).toEqual([]);
	});

	test("Treats false and zero strings as filled in", () => {
		// Needed settings whose values look like false or zero.
		const requiredKeys = ["FEATURE_ENABLED", "RETRY_COUNT"];
		// Values that read as false or zero but are still filled in.
		const values = { FEATURE_ENABLED: "false", RETRY_COUNT: "0" };

		expect(getMissingEnvKeys(requiredKeys, values)).toEqual([]);
	});
});
