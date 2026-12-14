import { isEqual } from "@lewishowles/helpers/general";
import { deepCopy, isNonEmptyObject } from "@lewishowles/helpers/object";
import { computed, ref, toValue, watch } from "vue";

/**
 * Keep the page, page size, search, filters and sort for one server-side data
 * table, and work out the request for the page it shows. Each call keeps its
 * own state. Typed search text waits 300 ms before it reaches the query
 * parameters, and the table returns to page 1 when that search takes effect or
 * the page size, sort or another filter changes.
 *
 * @param  {object}  [options]
 *     The table options.
 * @param  {string|object}  [options.scope]
 *     The unique value that identifies the data source for this table. If this
 *     value changes, the table's state will reset.
 *
 * @returns  {object}
 *     The table state, reactive query parameters, and reset function.
 */
export function useServerDataTable(options = {}) {
	// The controlled state bound to the data table.
	const state = ref(getInitialState());
	// The current text search from the table filters.
	const search = computed(() => state.value.filters?.search ?? "");
	// The text search used in requests after typing settles.
	const settledSearch = ref("");

	// The parameters to request the current page with.
	const queryParameters = computed(() =>
		getQueryParametersFromDataTableState(state.value, settledSearch.value),
	);

	// Send a typed search 300 ms after typing stops, and return to page 1 when
	// it takes effect. Clearing the search removes it from requests straight
	// away. Newer search text or a reset cancels a search that is still
	// waiting.
	watch(
		search,
		(value, _previousValue, onCleanup) => {
			if (!value) {
				if (settledSearch.value) {
					state.value.page = 1;
				}

				settledSearch.value = "";

				return;
			}

			// The pending update for this search text.
			const timeout = setTimeout(() => {
				if (settledSearch.value !== value) {
					state.value.page = 1;
					settledSearch.value = value;
				}
			}, 300);

			onCleanup(() => clearTimeout(timeout));
		},
		{ flush: "sync" },
	);

	// Return to page 1 in the same update as a page size, sort or non-search
	// filter change. The values are compared because the table can replace its
	// state with an equal copy, which must keep the current page.
	watch(
		() => getResultSettings(state.value),
		(resultSettings, previousResultSettings) => {
			if (!isEqual(resultSettings, previousResultSettings)) {
				state.value.page = 1;
			}
		},
		{ flush: "sync" },
	);

	// Restore the default state when the table shows a different data source.
	watch(() => toValue(options.scope), reset);

	/**
	 * Restore the default table state for a new data source.
	 */
	function reset() {
		state.value = getInitialState();
	}

	return {
		queryParameters,
		reset,
		state,
	};
}

/**
 * Create the default state used by server-side data tables.
 *
 * @returns  {object}
 *     The initial controlled table state.
 */
function getInitialState() {
	return {
		filters: {
			search: "",
		},
		itemsPerPage: 10,
		page: 1,
		sort: null,
	};
}

/**
 * Copy the result settings that take effect without a search delay.
 *
 * @param  {object}  state
 *     The controlled data-table state.
 *
 * @returns  {object}
 *     A copy of the page size, non-search filters and sort, unaffected by later
 *     changes to the state.
 */
function getResultSettings(state) {
	// Search changes take effect separately after typing settles.
	const filters = { ...state.filters };

	delete filters.search;

	return deepCopy({
		filters,
		itemsPerPage: state.itemsPerPage,
		sort: state.sort,
	});
}

/**
 * Translate controlled table state to domain-level query parameters.
 *
 * @param  {object}  state
 *     The controlled data-table state.
 * @param  {string}  [search]
 *     The settled text search to use instead of the immediate table value.
 *
 * @returns  {object}
 *     The canonical query parameters for the current table state.
 */
export function getQueryParametersFromDataTableState(state, search = state.filters?.search) {
	// The resource filters, excluding the top-level text search.
	const filter = { ...state.filters };

	delete filter.search;

	// The canonical query parameters for the current table state.
	const queryParameters = {
		page: state.page,
		perPage: state.itemsPerPage,
	};

	// Add any filters.
	if (isNonEmptyObject(filter)) {
		queryParameters.filter = filter;
	}

	// Add any search query.
	if (search) {
		queryParameters.search = search;
	}

	// Add the sort only when both a column and a direction are set.
	if (state.sort?.column && state.sort?.direction) {
		queryParameters.sort = {
			direction: state.sort.direction,
			field: state.sort.column,
		};
	}

	return queryParameters;
}
