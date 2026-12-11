import { use{{ SINGULAR_NAME | pascal }}Actions } from ".";
import { {{ NAME | camel }}Domain } from "./definition.js";
import { setupConsole } from "@lewishowles/testing/vitest";
import { withAppContext } from "@lewishowles/testing/vue";
import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test";

import mockApi from "@test/unit/support/mock-api";

// Declare the API mock in this file, where Vitest runs it before the imports,
// so it applies whatever order the imports are in.
vi.mock("@/composables/api", async () => (await import("@lewishowles/testing/vue")).mockApiModule);

/**
 * Create {{ SINGULAR_NAME | words }} actions in a Vue app context.
 *
 * @returns  {object}
 *     The {{ SINGULAR_NAME | words }} actions.
 */
function create{{ SINGULAR_NAME | pascal }}Actions() {
	return withAppContext(() => use{{ SINGULAR_NAME | pascal }}Actions());
}

describe("{{ SINGULAR_NAME | words }} actions", () => {
	setupConsole();

	beforeEach(() => {
		vi.clearAllMocks();
		vi.stubEnv("VITE_MOCK_DATA", "false");
	});

	afterEach(() => {
		vi.unstubAllEnvs();
		vi.restoreAllMocks();
	});

	test("Creates {{ SINGULAR_NAME | words }} with prepared values", async () => {
		// Values submitted to the create action.
		const parameters = { name: "Example" };
		// Response returned by the create request.
		const response = { id: "item-123" };

		mockApi.post.mockResolvedValue(response);

		vi.spyOn({{ NAME | camel }}Domain, "prepare").mockReturnValue({
			name: "Prepared example",
		});

		// Create action returned by the composable.
		const { create{{ SINGULAR_NAME | pascal }} } = create{{ SINGULAR_NAME | pascal }}Actions();

		await expect(create{{ SINGULAR_NAME | pascal }}(parameters)).resolves.toEqual(response);

		expect(mockApi.post).toHaveBeenCalledWith("{{ ENDPOINT }}", {
			name: "Prepared example",
		});
	});

	test("Updates {{ SINGULAR_NAME | words }} without sending the record ID", async () => {
		// Values submitted to the update action.
		const parameters = { {{ ID_NAME }}: "item-123", name: "Updated example" };
		// Response returned by the update request.
		const response = { id: "item-123" };

		mockApi.patch.mockResolvedValue(response);

		// Update action returned by the composable.
		const { update{{ SINGULAR_NAME | pascal }} } = create{{ SINGULAR_NAME | pascal }}Actions();

		await expect(update{{ SINGULAR_NAME | pascal }}(parameters)).resolves.toEqual(response);

		expect(mockApi.patch).toHaveBeenCalledWith("{{ ENDPOINT }}/item-123", {
			name: "Updated example",
		});
	});

	test("Returns the sample record for a create without an API request", async () => {
		vi.stubEnv("VITE_MOCK_DATA", "true");

		const { create{{ SINGULAR_NAME | pascal }} } = create{{ SINGULAR_NAME | pascal }}Actions();

		await expect(create{{ SINGULAR_NAME | pascal }}({ name: "Example" })).resolves.toEqual({
			{{ ID_NAME }}: 1,
			name: "Sample name 1",
		});

		expect(mockApi.post).not.toHaveBeenCalled();
	});
});
