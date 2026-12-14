import { useServerDataTable } from "@/composables/data/use-server-data-table";
import { use{{ NAME | pascal }} } from "@/queries/{{ NAME | kebab }}";
import { computed } from "vue";

/**
 * Provide independent state and query actions for the {{ NAME | words }} server table.
 *
 * @returns  {object}
 *     The table state and {{ NAME | words }} query actions.
 */
export function use{{ NAME | pascal }}Table() {
	// The table's page, page size, search and sort, and the request inputs
	// built from them. Search text reaches the request once typing pauses.
	const { queryParameters, state: tableState } = useServerDataTable();

	// The request in the fetch API's names.
	const parameters = computed(() => {
		// The helper's request inputs for the current table state.
		const { page, perPage, search, sort } = queryParameters.value;

		// Only send search text once the table has some.
		const searchParameters = search ? { search } : {};

		// Only send sort inputs when the table has a sorted column.
		const sortParameters = sort
			? {
					sort_by: sort.field,
					sort_order: sort.direction === "ascending" ? "asc" : "desc",
				}
			: {};

		return {
			page,
			per_page: perPage,
			...searchParameters,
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
		parameters,
		refetch,
		tableState,
		totalRows,
	};
}
