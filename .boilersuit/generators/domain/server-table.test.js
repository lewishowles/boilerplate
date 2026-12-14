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
				parameters,
				refetch,
				tableState,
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
			expect(tableState.value).toEqual({
				filters: { search: "" },
				itemsPerPage: 10,
				page: 1,
				sort: null,
			});
			expect(parameters.value).toEqual({ page: 1, per_page: 10 });
			expect(refetch).toBeTypeOf("function");
			expect(totalRows.value).toBe(42);
		});

		test("Returns to page 1 when the page size changes", () => {
			// Table controls used by this test.
			const { parameters, tableState } = create{{ NAME | pascal }}Table();

			tableState.value.page = 2;

			expect(parameters.value).toEqual({
				page: 2,
				per_page: 10,
			});

			tableState.value.itemsPerPage = 25;

			expect(parameters.value).toEqual({
				page: 1,
				per_page: 25,
			});
		});

		test("Sends sort inputs only while a column is sorted", () => {
			// Table sort and request inputs used by this test.
			const { parameters, tableState } = create{{ NAME | pascal }}Table();

			tableState.value.page = 3;
			tableState.value.sort = { column: "name", direction: "ascending" };

			expect(parameters.value).toEqual({
				page: 1,
				per_page: 10,
				sort_by: "name",
				sort_order: "asc",
			});

			tableState.value.sort = { column: "name", direction: "descending" };

			expect(parameters.value.sort_order).toBe("desc");

			tableState.value.sort = null;

			expect(parameters.value).toEqual({ page: 1, per_page: 10 });
		});
{{#if SEARCH_ENABLED}}
		test("Waits for search, resets the page, and omits cleared search", async () => {
			vi.useFakeTimers();

			try {
				// Search control and query parameters used by this test.
				const { parameters, tableState } = create{{ NAME | pascal }}Table();

				tableState.value.page = 3;
				tableState.value.filters.search = "example";

				await nextTick();

				expect(parameters.value).toEqual({ page: 3, per_page: 10 });

				vi.advanceTimersByTime(300);

				await nextTick();

				expect(parameters.value).toEqual({ page: 1, per_page: 10, search: "example" });

				tableState.value.page = 3;
				tableState.value.filters.search = "";

				expect(parameters.value).toEqual({ page: 1, per_page: 10 });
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

			firstTable.tableState.value.page = 2;
			firstTable.tableState.value.sort = { column: "name", direction: "descending" };
{{#if SEARCH_ENABLED}}			firstTable.tableState.value.filters.search = "example";
{{/if}}
			expect(secondTable.tableState.value.page).toBe(1);
			expect(secondTable.tableState.value.sort).toBe(null);
			expect(secondTable.tableState.value.filters.search).toBe("");
			expect(queryParameters).toHaveLength(2);
		});
	});
});
