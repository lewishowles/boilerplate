import { use{{ NAME | pascal }} } from "@/queries/{{ NAME | kebab }}";
import { refDebounced } from "@vueuse/core";
import { computed, ref } from "vue";

// Delay search requests until typing pauses.
const searchDebounceDelay = 300;

/**
 * Provide independent state for the {{ NAME | words }} server table.
 *
 * @returns  {object}
 *     The table state and {{ NAME | words }} query actions.
 */
export function use{{ NAME | pascal }}Table() {
	// Create controls inside the composable so table instances do not share
	// state.
	// The current page number for the table.
	const page = ref(1);
	// The search text entered into the table.
	const search = ref("");
	// The selected table sort.
	const sort = ref(null);
	// The search text after the debounce delay.
	const debouncedSearch = refDebounced(search, searchDebounceDelay);

	// Keep the table inputs together for query keys and refetches.
	const parameters = computed(() => {
		// Only send sort inputs when the table has a sorted column.
		const sortParameters = sort.value?.column
			? {
					sort_by: sort.value.column,
					sort_order: sort.value.direction === "ascending" ? "asc" : "desc",
				}
			: {};

		return {
			page: page.value,
			// Match itemsPerPage in the generated server list.
			per_page: 10,
			search: debouncedSearch.value,
			...sortParameters,
		};
	});

	// Query state and actions for the {{ NAME | words }} list.
	const {
		error,
		isInitialLoading,
		isLoading,
		isReady,
		isRefreshing,
		lastFetched,
		refetch,
		{{ NAME | camel }},
		totalRows,
	} = use{{ NAME | pascal }}(parameters);

	return {
		error,
		// Use the table's fetching name so callers do not depend on query
		// terminology.
		isFetching: isLoading,
		isInitialLoading,
		isReady,
		isRefreshing,
		lastFetched,
		{{ NAME | camel }},
		page,
		parameters,
		refetch,
		search,
		sort,
		totalRows,
	};
}
