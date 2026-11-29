import { insertPathId } from "@/helpers/api/insert-path-id";
import { isRecordId } from "@/helpers/api/is-record-id";
import { useMutationWrapper } from "@/queries/use-mutation-wrapper/use-mutation-wrapper";
import { toValue } from "vue";

/**
 * Save records through a table's create and update routes.
 *
 * In sample mode, saves are logged and return a sample result, but nothing is
 * stored. Reloading shows the original sample.
 *
 * @param  {object}  options
 *     The table settings and mock result.
 * @param  {import("@/queries/use-record-query/use-record-query").RecordDomain}  options.domain
 *     The table's API, routes, ID name, mapper and cache keys.
 * @param  {object}  options.mockRecord
 *     The result returned for a mock create request.
 * @param  {string}  options.recordName
 *     The record name shown in mock logs, such as library book.
 *
 * @returns  {object}
 *     The create and update mutations with their state.
 */
export function useRecordMutation({ domain, mockRecord, recordName }) {
	// The API settings and routes for both record requests.
	const { api, idName, keys, prepare, routes } = domain;
	// Mock mode logs each prepared request and returns a sample result.
	const isMockData = import.meta.env.VITE_MOCK_DATA === "true";

	// The create mutation refreshes the list cache when it settles.
	const create = useMutationWrapper({
		invalidates: [keys.root],
		/**
		 * Save the values submitted to the create form.
		 *
		 * @param  {object|Ref<object>}  parameters
		 *     The submitted values.
		 *
		 * @returns  {Promise<object>}
		 *     The created record.
		 */
		mutation: (parameters) =>
			createRecord({ api, isMockData, mockRecord, parameters, prepare, recordName, routes }),
	});

	// The update mutation refreshes the list and record caches.
	const update = useMutationWrapper({
		/**
		 * Select the list and record caches affected by an update.
		 *
		 * @param  {object|Ref<object>}  variables
		 *     The submitted ID and values.
		 *
		 * @returns  {object[][]}
		 *     The cache keys to refresh.
		 */
		invalidates: (variables) => [keys.root, keys.byId(toValue(variables)[idName])],
		/**
		 * Save the values submitted to the edit form.
		 *
		 * @param  {object|Ref<object>}  variables
		 *     The submitted ID and values.
		 *
		 * @returns  {Promise<object>}
		 *     The updated record.
		 */
		mutation: (variables) =>
			updateRecord({ api, idName, isMockData, prepare, recordName, routes, variables }),
	});

	return { create, update };
}

/**
 * Send a create request or return the sample record in mock mode.
 *
 * @param  {object}  options
 *     The table settings and submitted values.
 * @param  {object}  options.api
 *     The API client used to send the request.
 * @param  {boolean}  options.isMockData
 *     Whether to log the request instead of sending it.
 * @param  {object}  options.mockRecord
 *     The sample record returned in mock mode.
 * @param  {object|Ref<object>}  options.parameters
 *     The values submitted by the create form.
 * @param  {Function}  options.prepare
 *     The table's form value mapper.
 * @param  {string}  options.recordName
 *     The record name shown in mock logs, such as library book.
 * @param  {object}  options.routes
 *     The table's record routes.
 *
 * @throws  {Error}
 *     When the table has no create route.
 *
 * @returns  {Promise<object>}
 *     The created record or sample record.
 */
function createRecord({ api, isMockData, mockRecord, parameters, prepare, recordName, routes }) {
	if (!routes?.create) {
		throw new Error("This table has no create endpoint.");
	}

	// The values sent in the request body.
	const body = prepare({ ...toValue(parameters) });

	if (isMockData) {
		console.info(`Mock create ${recordName}`, {
			method: routes.create.method,
			path: routes.create.path,
			body,
		});

		return Promise.resolve(mockRecord);
	}

	return api[routes.create.method.toLowerCase()](routes.create.path, body);
}

/**
 * Send an update request or return a mock success result.
 *
 * @param  {object}  options
 *     The table settings and submitted values.
 * @param  {object}  options.api
 *     The API client used to send the request.
 * @param  {string}  options.idName
 *     The field that identifies a record.
 * @param  {boolean}  options.isMockData
 *     Whether to log the request instead of sending it.
 * @param  {Function}  options.prepare
 *     The table's form value mapper.
 * @param  {string}  options.recordName
 *     The record name shown in mock logs, such as library book.
 * @param  {object}  options.routes
 *     The table's record routes.
 * @param  {object|Ref<object>}  options.variables
 *     The submitted ID and edit form values.
 *
 * @throws  {Error}
 *     When the table has no update route or the submitted ID is invalid.
 *
 * @returns  {Promise<object>}
 *     The updated record or mock success result.
 */
function updateRecord({ api, idName, isMockData, prepare, recordName, routes, variables }) {
	if (!routes?.update) {
		throw new Error("This table has no update endpoint.");
	}

	// The record ID for the path, and the values for the request body.
	const { [idName]: id, ...parameters } = toValue(variables);

	if (!isRecordId(id)) {
		throw new Error("A valid record ID is required to update this record.");
	}

	// The values sent in the request body.
	const body = prepare(parameters);
	// The route path with this record's ID.
	const path = insertPathId(routes.update.path, id);

	if (isMockData) {
		console.info(`Mock update ${recordName}`, {
			method: routes.update.method,
			path,
			body,
		});

		return Promise.resolve({ success: true });
	}

	return api[routes.update.method.toLowerCase()](path, body);
}
