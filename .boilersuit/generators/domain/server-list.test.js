import { {{ NAME | constant }}_KEYS, use{{ NAME | pascal }} } from ".";
import { setupConsole } from "@lewishowles/testing/vitest";
import { withAppContext } from "@lewishowles/testing/vue";
import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test";
import { nextTick, ref } from "vue";

import mockApi from "@test/unit/support/mock-api";

// Current-user state controlled by each generated server list test.
const mockCurrentUser = vi.hoisted(() => ({ haveUser: null, scopeParameters: null }));

vi.mock("@/queries/auth/current-user", () => ({
	/**
	 * Return the user state for the generated server list test.
	 *
	 * @returns  {object}
	 *     The current user's readiness and list filter.
	 */
	useCurrentUser: () => mockCurrentUser,
}));

// Declare the API mock in this file, where Vitest runs it before the imports,
// so it applies whatever order the imports are in.
vi.mock("@/composables/api", async () => (await import("@lewishowles/testing/vue")).mockApiModule);

/**
 * Create the {{ NAME | words }} list query wrapper in a Vue app context.
 *
 * @param  {object}  parameters
 *     Query parameters for the {{ NAME | words }} list.
 *
 * @returns  {object}
 *     The {{ NAME | words }} query state and actions.
 */
function create{{ NAME | pascal }}(parameters) {
	return withAppContext(() => use{{ NAME | pascal }}(parameters));
}

describe("{{ NAME | words }} list", () => {
	setupConsole();

	beforeEach(() => {
		vi.stubEnv("VITE_MOCK_DATA", "false");
		mockCurrentUser.haveUser = ref(true);
		mockCurrentUser.scopeParameters = ref({ site_id: 12 });
		mockApi.get.mockClear();
	});

	afterEach(() => {
		vi.unstubAllEnvs();
	});

	// Parameters passed to the list query.
	const parameters = {
		page: 2,
		per_page: 10,
{{#if SEARCH_ENABLED}}		search: "example",
{{/if}}		sort_by: "name",
		sort_order: "desc",
	};

	// Response returned by the list request.
	const validResponse = {
		items: [
			{
				id: "item-123",
			},
		],
		itemsTotal: 42,
	};

	describe("{{ NAME | constant }}_KEYS", () => {
		test("Creates a parameterised list key", () => {
			expect({{ NAME | constant }}_KEYS.root).toEqual(["{{ NAME | kebab }}"]);
			expect({{ NAME | constant }}_KEYS.list(parameters)).toEqual(["{{ NAME | kebab }}", "list", parameters]);
		});
	});

	describe("use{{ NAME | pascal }}", () => {
		test("Loads and stores {{ NAME | words }}", async () => {
			mockApi.get.mockResolvedValue(validResponse);

			// Query state returned after the response loads.
			const { have{{ NAME | pascal }}, refetch, {{ NAME | camel }}, totalRows } = create{{ NAME | pascal }}(parameters);

			await refetch(true);

			expect(mockApi.get).toHaveBeenCalledWith("{{ ENDPOINT }}", {
				site_id: 12,
				...parameters,
			});
			expect({{ NAME | camel }}.value).toEqual([{ ...validResponse.items[0], derived: {} }]);
			expect(totalRows.value).toBe(validResponse.itemsTotal);
			expect(have{{ NAME | pascal }}.value).toBe(true);
		});

		test("Requests a different page size without search or sort", async () => {
			mockApi.get.mockResolvedValue(validResponse);

			// Inputs from a table with no active search or sorted column.
			const tableParameters = { page: 1, per_page: 25 };
			const { refetch } = create{{ NAME | pascal }}(tableParameters);

			await refetch(true);

			expect(mockApi.get).toHaveBeenCalledWith("{{ ENDPOINT }}", {
				site_id: 12,
				...tableParameters,
			});
		});

		test("Waits for a user before requesting {{ NAME | words }}", async () => {
			mockCurrentUser.haveUser.value = false;
			mockCurrentUser.scopeParameters.value = {};
			mockApi.get.mockResolvedValue(validResponse);

			create{{ NAME | pascal }}(parameters);

			await nextTick();

			expect(mockApi.get).not.toHaveBeenCalled();

			mockCurrentUser.scopeParameters.value = { site_id: 12 };
			mockCurrentUser.haveUser.value = true;

			await vi.waitFor(() =>
				expect(mockApi.get).toHaveBeenCalledWith("{{ ENDPOINT }}", {
					site_id: 12,
					...parameters,
				}),
			);
		});
	});
});
