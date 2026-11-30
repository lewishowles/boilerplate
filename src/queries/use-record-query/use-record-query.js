import { insertPathId } from "@/helpers/api/insert-path-id";
import { isRecordId } from "@/helpers/api/is-record-id";
import { useQueryWrapper } from "@/queries/use-query-wrapper/use-query-wrapper";
import { isNonEmptyObject } from "@lewishowles/helpers/object";
import { computed, toValue } from "vue";

/**
 * One API route used to load or save a record.
 *
 * @typedef  {object}  RecordRoute
 * @property  {string}  method
 * The HTTP method, which the resource's API client must provide, such as "GET".
 * @property  {string}  path
 * The API path. A single-record path has one placeholder for the ID, such as
 * `books/{id}`.
 */

/**
 * The settings a resource shares between its list, record query and save
 * actions.
 *
 * @typedef  {object}  RecordDomain
 * @property  {object}  api
 * The API client, with a method for each route's HTTP method.
 * @property  {string}  endpoint
 * The base path for list requests.
 * @property  {(record: object) => object}  format
 * Turns a raw API record into the shape pages use. Loaded records pass through
 * it; save actions return the raw API response.
 * @property  {string}  idName
 * The name of the field that holds the record ID. A valid ID is a non-empty
 * string or a finite number.
 * @property  {{root: unknown[], list: (...args: unknown[]) => unknown[], byId: (id: string|number) => unknown[]}}  keys
 * The cache keys. Every list and record key starts with the root key, so a save
 * marks all of the resource's lists and records out of date. Only those on
 * screen reload straight away.
 * @property  {(values: object) => object}  prepare
 * Turns a copy of the submitted form values into the request body. Updates
 * leave the ID out of the body.
 * @property  {{read?: RecordRoute, create?: RecordRoute, update?: RecordRoute}}  routes
 * The routes for loading, creating and updating one record. An action without a
 * route fails when used. In sample mode, matching IDs load sample rows, and
 * saves log the request without storing anything.
 */

/**
 * Load one record through the table's read route.
 *
 * @param  {object}  options
 *     The table settings, record ID and sample rows.
 * @param  {RecordDomain}  options.domain
 *     The table's API, route, keys and record formatter.
 * @param  {string|number|Ref<string|number>}  options.id
 *     No request is sent until it is a valid record ID.
 * @param  {object[]}  options.mockItems
 *     The sample rows available in mock mode.
 *
 * @returns  {object}
 *     The query state, record and whether a record was found.
 */
export function useRecordQuery({ domain, id, mockItems }) {
	// The API settings and route for this record.
	const { api, format, idName, keys, routes } = domain;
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

					// Mock mode loads the sample row with the requested ID.
					if (isMockData) {
						// The sample row whose ID matches the requested one, if
						// any.
						const mockRecord = mockItems.find((row) => String(row[idName]) === String(recordId));

						return mockRecord ? format(mockRecord) : null;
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
