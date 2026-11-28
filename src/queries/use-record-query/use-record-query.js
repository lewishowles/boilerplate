import { insertPathId } from "@/helpers/api/insert-path-id";
import { isRecordId } from "@/helpers/api/is-record-id";
import { useQueryWrapper } from "@/queries/use-query-wrapper/use-query-wrapper";
import { isNonEmptyObject } from "@lewishowles/helpers/object";
import { computed, toValue } from "vue";

/**
 * Load one record through the table's read route.
 *
 * @param  {object}  options
 *     The table settings, record ID and sample record.
 * @param  {object}  options.domain
 *     The table's API, route, keys and record formatter.
 * @param  {string|number|Ref<string|number>}  options.id
 *     No request is sent until it is a valid record ID.
 * @param  {object}  options.mockRecord
 *     The sample record for ID 1 in mock mode.
 *
 * @returns  {object}
 *     The query state, record and whether a record was found.
 */
export function useRecordQuery({ domain, id, mockRecord }) {
	// The API settings and route for this record.
	const { api, format, keys, routes } = domain;
	// Mock mode returns a sample record without making a request.
	const isMockData = import.meta.env.VITE_MOCK_DATA === "true";

	// The current record query and its loading state.
	const currentRecord = useQueryWrapper({
		/**
		 * Describe the request for the current ID.
		 *
		 * @returns  {object}
		 *     The cache key, request condition and request.
		 */
		queryOptions: () => {
			// The ID shared by the cache key and request.
			const recordId = toValue(id);

			return {
				key: keys.byId(recordId),
				enabled: isRecordId(recordId),
				/**
				 * Load and format the requested record.
				 *
				 * @throws  {Error}
				 *     When the table has no read route or the request fails.
				 *
				 * @returns  {Promise<object|null>}
				 *     The formatted record, or null when none has the ID.
				 */
				query: async () => {
					// Tables without a read endpoint still get this query.
					if (!routes?.read) {
						throw new Error("This table has no read endpoint.");
					}

					// Mock mode loads the sample record for ID 1 only.
					if (isMockData) {
						return String(recordId) === "1" ? format(mockRecord) : null;
					}

					try {
						// The API record for the requested ID.
						const response = await api[routes.read.method.toLowerCase()](
							insertPathId(routes.read.path, recordId),
						);

						return format(response);
					} catch (error) {
						// A 404 is a missing record, not a failed load.
						if (error.status === 404) {
							return null;
						}

						throw error;
					}
				},
			};
		},
		/**
		 * Check whether the response contains a record.
		 *
		 * @param  {object}  data
		 *     The current record response.
		 *
		 * @returns  {boolean}
		 *     Whether the response contains a record.
		 */
		isReady: (data) => isNonEmptyObject(data),
	});

	// The formatted record, which is empty until a response loads.
	const record = currentRecord.data;
	// Whether the current response contains a record.
	const haveRecord = computed(() => isNonEmptyObject(record.value));

	return {
		...currentRecord,
		haveRecord,
		record,
	};
}
