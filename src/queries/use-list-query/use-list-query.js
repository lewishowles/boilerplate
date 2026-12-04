import { useCurrentUser } from "@/queries/auth/current-user";
import { useQueryWrapper } from "@/queries/use-query-wrapper/use-query-wrapper";
import { isNonEmptyArray } from "@lewishowles/helpers/array";
import { isFunction } from "@lewishowles/helpers/general";
import { getPathValue as getPropertyValue, isNonEmptyObject } from "@lewishowles/helpers/object";
import { computed, toValue } from "vue";

/**
 * Load and expose a domain list using its API settings and formatter. The list
 * sends the current user's list filter. It waits for the user to load before
 * requesting, except when VITE_MOCK_DATA is "true".
 *
 * @param  {object}  options
 *     The list settings.
 * @param  {object}  options.domain
 *     The domain's API client, endpoint, and record formatter.
 * @param  {object}  options.mockData
 *     The fixture response to use in mock mode.
 * @param  {object|Function}  [options.parameters]
 *     Reactive request parameters for a server-side list.
 * @param  {object|Function}  options.queryOptions
 *     The list cache key and any other query options. A getter receives the
 *     caller's request parameters, before the user's list filter is added.
 *
 * @returns  {object}
 *     The query state, formatted items, total rows, and item presence.
 */
export function useListQuery({ domain, mockData, parameters, queryOptions }) {
	// The shared API settings for this domain.
	const { api, endpoint, format } = domain;

	// Whether the current user has loaded, the list filter for that user,
	// and the loading state, error and retry action of the user request.
	const {
		error: userError,
		haveUser,
		isInitialLoading: userIsInitialLoading,
		refetch: refetchUser,
		scopeParameters,
	} = useCurrentUser();

	// Whether the list shows fixture data and does not wait for a user.
	const isMockData = import.meta.env.VITE_MOCK_DATA === "true";

	/**
	 * Load the list from fixture data in mock mode or from the API otherwise.
	 *
	 * @param  {object|undefined}  requestParameters
	 *     The parameters to send with the request, also used for its cache key.
	 *
	 * @throws  {Error}
	 *     The API error when mock data is disabled.
	 *
	 * @returns  {Promise<object>}
	 *     The response with formatted items.
	 */
	async function loadList(requestParameters) {
		// The fixture data in mock mode, otherwise the API response.
		const listResponse = isMockData ? mockData : await api.get(endpoint, requestParameters);
		// The items from the response before formatting.
		const items = getPropertyValue(listResponse, "items");

		return {
			...listResponse,
			items: isNonEmptyArray(items) ? items.map((item) => format(item)) : [],
		};
	}

	// The current list query and its loading state.
	const currentList = useQueryWrapper({
		/**
		 * Add the shared list request to the caller's cache key and options.
		 *
		 * @returns  {object}
		 *     The query options for the current list.
		 */
		queryOptions: () => {
			// The caller's parameters before the user's list filter is added.
			const callerParameters = toValue(parameters);

			// The parameters to send. Caller values override the user's filter,
			// and a request with neither sends no parameters.
			const requestParameters =
				callerParameters === undefined && !isNonEmptyObject(scopeParameters.value)
					? undefined
					: { ...scopeParameters.value, ...callerParameters };

			// The options for the current parameter values.
			const currentQueryOptions = isFunction(queryOptions)
				? queryOptions(callerParameters)
				: toValue(queryOptions);

			return {
				...currentQueryOptions,
				// The caller's cache key with the user's list filter, so users
				// with different filters do not share a cached list.
				key: [...toValue(currentQueryOptions.key), scopeParameters.value],
				// In mock data mode, the list shows sample rows without waiting
				// for a user.
				enabled: (isMockData || haveUser.value) && toValue(currentQueryOptions.enabled ?? true),
				/**
				 * Load the list with the parameters used for this cache key.
				 *
				 * @returns  {Promise<object>}
				 *     The response with formatted items.
				 */
				query: () => loadList(requestParameters),
			};
		},
	});

	// The formatted items, or an empty list before a response loads.
	const items = computed(() => getPropertyValue(currentList.data.value, "items") ?? []);
	// The row count reported by the server, or 0 when there is none.
	const totalRows = computed(() => getPropertyValue(currentList.data.value, "itemsTotal") ?? 0);
	// Whether the current response contains any items.
	const haveItems = computed(() => isNonEmptyArray(items.value));
	// The list needs the signed-in user and it has not loaded yet.
	const isWaitingForUser = computed(() => !isMockData && !haveUser.value);

	// Show the list as loading while it waits for the signed-in user to load.
	const isInitialLoading = computed(
		() =>
			currentList.isInitialLoading.value || (isWaitingForUser.value && userIsInitialLoading.value),
	);

	// Show the signed-in user's error when the list cannot load without that
	// user.
	const error = computed(() => {
		if (isWaitingForUser.value) {
			return userError.value ?? currentList.error.value;
		}

		return currentList.error.value;
	});

	/**
	 * Reload the list. If the signed-in user has not loaded, retry the user
	 * request instead, so Refresh can recover after that request fails. Lists
	 * that use mock data always reload.
	 *
	 * @param  {boolean}  [throwOnError]
	 *     Whether to reject when the request fails.
	 *
	 * @returns  {Promise<object>}
	 *     The result of the list or user request.
	 */
	function refetch(throwOnError) {
		if (isWaitingForUser.value) {
			return refetchUser(throwOnError);
		}

		return currentList.refetch(throwOnError);
	}

	return {
		...currentList,
		error,
		haveItems,
		isInitialLoading,
		items,
		refetch,
		totalRows,
	};
}
