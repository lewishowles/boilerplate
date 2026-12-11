import { withAppContext } from "@lewishowles/testing/vue";
import { beforeEach, describe, expect, test, vi } from "vite-plus/test";
{{#if SEARCH_ENABLED}}import { nextTick, ref } from "vue";
{{/if}}{{#if SEARCH_DISABLED}}import { ref } from "vue";
{{/if}}
// Mocked {{ NAME | words }} list query.
const mockUse{{ NAME | pascal }} = vi.hoisted(() => vi.fn());

vi.mock("@/queries/{{ NAME | kebab }}", () => ({
	use{{ NAME | pascal }}: mockUse{{ NAME | pascal }},
}));

import { use{{ NAME | pascal }}Table } from ".";

// Record the inputs passed to the mocked list query.
const queryParameters = [];

/**
 * Create the {{ NAME | words }} table composable in a Vue app context.
 *
 * @returns  {object}
 *     The {{ NAME | words }} table state and actions.
 */
function create{{ NAME | pascal }}Table() {
	return withAppContext(() => use{{ NAME | pascal }}Table());
}

/**
 * Create the mocked {{ NAME | words }} list query state.
 *
 * @returns  {object}
 *     The mocked {{ NAME | words }} query state.
 */
function createQueryState() {
	return {
		error: ref(null),
		isInitialLoading: ref(false),
		isLoading: ref(false),
		isReady: ref(true),
		isRefreshing: ref(false),
		lastFetched: ref(new Date("2026-01-01T00:00:00.000Z")),
		refetch: vi.fn(),
		{{ NAME | camel }}: ref([
			{
				id: "item-123",
			},
		]),
		totalRows: ref(42),
	};
}

describe("{{ NAME | words }} table", () => {
	beforeEach(() => {
		queryParameters.length = 0;

		mockUse{{ NAME | pascal }}.mockReset();

		mockUse{{ NAME | pascal }}.mockImplementation((parameters) => {
			queryParameters.push(parameters);

			return createQueryState();
		});
	});

	describe("use{{ NAME | pascal }}Table", () => {
		test("Exposes table state and query {{ NAME | words }}", () => {
			// Table state returned by the composable.
			const {
				error,
				isFetching,
				isInitialLoading,
				isReady,
				isRefreshing,
				lastFetched,
				page,
				parameters,
				refetch,
{{#if SEARCH_ENABLED}}				search,
{{/if}}				sort,
				totalRows,
				{{ NAME | camel }},
			} = create{{ NAME | pascal }}Table();

			expect(error.value).toBe(null);
			expect({{ NAME | camel }}.value).toEqual([{ id: "item-123" }]);
			expect(isFetching.value).toBe(false);
			expect(isInitialLoading.value).toBe(false);
			expect(isReady.value).toBe(true);
			expect(isRefreshing.value).toBe(false);
			expect(lastFetched.value).toEqual(new Date("2026-01-01T00:00:00.000Z"));
			expect(page.value).toBe(1);
{{#if SEARCH_ENABLED}}			expect(parameters.value).toEqual({ page: 1, per_page: 10, search: "" });
{{/if}}{{#if SEARCH_DISABLED}}			expect(parameters.value).toEqual({ page: 1, per_page: 10 });
{{/if}}			expect(refetch).toBeTypeOf("function");
{{#if SEARCH_ENABLED}}			expect(search.value).toBe("");
{{/if}}			expect(sort.value).toBe(null);
			expect(totalRows.value).toBe(42);
		});

		test("Builds page and descending sort request inputs", () => {
			// Table controls used by this test.
			const { page, parameters, sort } = create{{ NAME | pascal }}Table();

			page.value = 2;
			sort.value = { column: "name", direction: "descending" };

			expect(parameters.value).toEqual({
				page: 2,
				per_page: 10,
{{#if SEARCH_ENABLED}}				search: "",
{{/if}}				sort_by: "name",
				sort_order: "desc",
			});
		});

		test("Sends ascending sort inputs only while a column is sorted", () => {
			// Table sort and request inputs used by this test.
			const { parameters, sort } = create{{ NAME | pascal }}Table();

			sort.value = { column: "name", direction: "ascending" };

			expect(parameters.value).toEqual({
				page: 1,
				per_page: 10,
{{#if SEARCH_ENABLED}}				search: "",
{{/if}}				sort_by: "name",
				sort_order: "asc",
			});

			sort.value = null;

{{#if SEARCH_ENABLED}}			expect(parameters.value).toEqual({ page: 1, per_page: 10, search: "" });
{{/if}}{{#if SEARCH_DISABLED}}			expect(parameters.value).toEqual({ page: 1, per_page: 10 });
{{/if}}		});
{{#if SEARCH_ENABLED}}
		test("Debounces search before updating query parameters", async () => {
			vi.useFakeTimers();

			try {
				// Search control and query parameters used by this test.
				const { parameters, search } = create{{ NAME | pascal }}Table();

				search.value = "example";

				await nextTick();

				expect(parameters.value.search).toBe("");

				vi.advanceTimersByTime(300);

				await nextTick();

				expect(parameters.value.search).toBe("example");
			} finally {
				vi.useRealTimers();
			}
		});
{{/if}}
		test("Creates independent state for each table instance", () => {
			// First table instance used by this test.
			const firstTable = create{{ NAME | pascal }}Table();
			// Second table instance used by this test.
			const secondTable = create{{ NAME | pascal }}Table();

			firstTable.page.value = 2;
			firstTable.sort.value = { column: "name", direction: "descending" };
{{#if SEARCH_ENABLED}}			firstTable.search.value = "example";
{{/if}}
			expect(secondTable.page.value).toBe(1);
			expect(secondTable.sort.value).toBe(null);
{{#if SEARCH_ENABLED}}			expect(secondTable.search.value).toBe("");
{{/if}}			expect(queryParameters).toHaveLength(2);
		});
	});
});
