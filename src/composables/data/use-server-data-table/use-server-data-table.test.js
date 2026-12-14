import { getQueryParametersFromDataTableState, useServerDataTable } from "./index";
import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { nextTick, ref } from "vue";

describe("useServerDataTable", () => {
	afterEach(() => {
		vi.useRealTimers();
	});

	describe("Initialisation", () => {
		test("Provides the initial table state and query parameters", () => {
			const { queryParameters, state } = useServerDataTable();

			expect(state.value).toEqual({
				filters: { search: "" },
				itemsPerPage: 10,
				page: 1,
				sort: null,
			});
			expect(queryParameters.value).toEqual({
				page: 1,
				perPage: 10,
			});
		});
	});

	describe("State", () => {
		test("Debounces search without delaying other query parameters", async () => {
			vi.useFakeTimers();

			const { queryParameters, state } = useServerDataTable();

			state.value = {
				filters: { outcome: "new", search: "AB12" },
				itemsPerPage: 25,
				page: 3,
				sort: { column: "occurred_at", direction: "descending" },
			};

			expect(queryParameters.value).toEqual({
				filter: { outcome: "new" },
				page: 1,
				perPage: 25,
				sort: { direction: "descending", field: "occurred_at" },
			});

			await vi.advanceTimersByTimeAsync(300);

			expect(queryParameters.value).toEqual({
				filter: { outcome: "new" },
				page: 1,
				perPage: 25,
				search: "AB12",
				sort: { direction: "descending", field: "occurred_at" },
			});
		});

		test("Applies a new search on page 1 after paging during the delay", async () => {
			vi.useFakeTimers();

			const { queryParameters, state } = useServerDataTable();

			state.value.filters.search = "Smith";
			await vi.advanceTimersByTimeAsync(300);
			state.value.page = 3;
			state.value.filters.search = "Jones";

			expect(queryParameters.value).toEqual({ page: 3, perPage: 10, search: "Smith" });

			state.value.page = 2;

			expect(queryParameters.value).toEqual({ page: 2, perPage: 10, search: "Smith" });

			await vi.advanceTimersByTimeAsync(300);

			expect(queryParameters.value).toEqual({ page: 1, perPage: 10, search: "Jones" });
		});

		test("Applies only the last of several typed searches", async () => {
			vi.useFakeTimers();

			const { queryParameters, state } = useServerDataTable();

			state.value.filters.search = "Smith";
			await vi.advanceTimersByTimeAsync(150);
			state.value.filters.search = "Jones";
			await vi.advanceTimersByTimeAsync(150);

			expect(queryParameters.value).toEqual({ page: 1, perPage: 10 });

			await vi.advanceTimersByTimeAsync(150);

			expect(queryParameters.value).toEqual({ page: 1, perPage: 10, search: "Jones" });
		});

		test("Drops the settled search when cleared before another search", async () => {
			vi.useFakeTimers();

			const { queryParameters, state } = useServerDataTable();

			state.value.filters.search = "Smith";
			await vi.advanceTimersByTimeAsync(300);
			state.value.page = 3;
			state.value.filters.search = "";

			expect(queryParameters.value).toEqual({ page: 1, perPage: 10 });

			state.value.filters.search = "Jones";

			expect(queryParameters.value).toEqual({ page: 1, perPage: 10 });

			await vi.advanceTimersByTimeAsync(300);

			expect(queryParameters.value).toEqual({ page: 1, perPage: 10, search: "Jones" });
		});

		test.each([
			[
				"page size changes",
				(state) => {
					state.itemsPerPage = 25;
				},
				{ page: 1, perPage: 25 },
			],
			[
				"sort changes",
				(state) => {
					state.sort = { column: "occurred_at", direction: "ascending" };
				},
				{ page: 1, perPage: 10, sort: { direction: "ascending", field: "occurred_at" } },
			],
			[
				"filter changes",
				(state) => {
					state.filters.outcome = "new";
				},
				{ filter: { outcome: "new" }, page: 1, perPage: 10 },
			],
		])("Returns to page 1 when %s", (_description, changeState, expectedQueryParameters) => {
			const { queryParameters, state } = useServerDataTable();

			state.value.page = 3;
			changeState(state.value);

			expect(state.value.page).toBe(1);
			expect(queryParameters.value).toEqual(expectedQueryParameters);
		});

		test("Keeps the page when the table replaces state with the same settings", () => {
			const { queryParameters, state } = useServerDataTable();

			state.value.filters.outcome = "new";
			state.value.sort = { column: "occurred_at", direction: "ascending" };
			state.value = {
				...state.value,
				filters: { ...state.value.filters },
				page: 2,
				sort: { ...state.value.sort },
			};

			expect(state.value.page).toBe(2);
			expect(queryParameters.value).toEqual({
				filter: { outcome: "new" },
				page: 2,
				perPage: 10,
				sort: { direction: "ascending", field: "occurred_at" },
			});
		});

		test("Omits a removed filter and sort on page 1", () => {
			const { queryParameters, state } = useServerDataTable();

			state.value.filters.outcome = "new";
			state.value.sort = { column: "occurred_at", direction: "ascending" };
			state.value.page = 3;
			state.value.filters = { search: "" };

			expect(queryParameters.value).toEqual({
				page: 1,
				perPage: 10,
				sort: { direction: "ascending", field: "occurred_at" },
			});

			state.value.page = 3;
			state.value.sort = null;

			expect(queryParameters.value).toEqual({ page: 1, perPage: 10 });
		});

		test("Keeps two tables' state separate", () => {
			const firstTable = useServerDataTable();
			const secondTable = useServerDataTable();

			firstTable.state.value.page = 3;
			firstTable.state.value.filters.outcome = "new";
			secondTable.state.value.page = 4;

			expect(firstTable.state.value.page).toBe(1);
			expect(firstTable.queryParameters.value.filter).toEqual({ outcome: "new" });
			expect(secondTable.queryParameters.value).toEqual({ page: 4, perPage: 10 });
		});

		test("Sends no search when a table never sets one", () => {
			const { queryParameters, state } = useServerDataTable();

			state.value.page = 3;

			expect(queryParameters.value).toEqual({ page: 3, perPage: 10 });
		});

		test("Resets state and settled search when its scope changes", async () => {
			vi.useFakeTimers();

			const scope = ref("site-123");
			const { queryParameters, state } = useServerDataTable({ scope });

			state.value = {
				filters: { search: "AB12" },
				itemsPerPage: 25,
				page: 3,
				sort: { column: "occurred_at", direction: "descending" },
			};

			await vi.advanceTimersByTimeAsync(300);

			expect(queryParameters.value.search).toBe("AB12");

			scope.value = "site-456";

			await nextTick();

			expect(state.value).toEqual({
				filters: { search: "" },
				itemsPerPage: 10,
				page: 1,
				sort: null,
			});
			expect(queryParameters.value).toEqual({
				page: 1,
				perPage: 10,
			});

			state.value.filters.search = "Jones";

			expect(queryParameters.value).toEqual({ page: 1, perPage: 10 });

			await vi.advanceTimersByTimeAsync(300);

			expect(queryParameters.value).toEqual({ page: 1, perPage: 10, search: "Jones" });
		});

		test("Cancels a pending search when the scope changes", async () => {
			vi.useFakeTimers();

			const scope = ref("site-123");
			const { queryParameters, state } = useServerDataTable({ scope });

			state.value.filters.search = "Smith";
			await vi.advanceTimersByTimeAsync(150);
			scope.value = "site-456";
			await nextTick();

			expect(queryParameters.value).toEqual({ page: 1, perPage: 10 });

			state.value.filters.search = "Jones";
			await vi.advanceTimersByTimeAsync(150);

			expect(queryParameters.value).toEqual({ page: 1, perPage: 10 });

			await vi.advanceTimersByTimeAsync(150);

			expect(queryParameters.value).toEqual({ page: 1, perPage: 10, search: "Jones" });
		});
	});
});

describe("getQueryParametersFromDataTableState", () => {
	test("Translates table state to canonical query parameters", () => {
		const state = {
			filters: { outcome: "new", search: "AB12 CDE" },
			itemsPerPage: 25,
			page: 3,
			sort: { column: "registration", direction: "ascending" },
		};

		const queryParameters = getQueryParametersFromDataTableState(state);

		expect(queryParameters).toEqual({
			filter: { outcome: "new" },
			page: 3,
			perPage: 25,
			search: "AB12 CDE",
			sort: { direction: "ascending", field: "registration" },
		});
	});

	test("Omits empty search, filters, and incomplete sorting", () => {
		const state = {
			filters: { search: "" },
			itemsPerPage: 10,
			page: 1,
			sort: { column: "computed_status" },
		};

		const queryParameters = getQueryParametersFromDataTableState(state);

		expect(queryParameters).toEqual({
			page: 1,
			perPage: 10,
		});
	});
});
