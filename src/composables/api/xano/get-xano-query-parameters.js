import { getXanoSortParameters } from "./translate-sort-parameters";
import { isNonEmptyObject } from "@lewishowles/helpers/object";

/**
 * Turn a table's query parameters into the parameters a Xano endpoint accepts,
 * leaving out any filter or sort field the endpoint does not list.
 *
 * @param  {object}  [queryParameters]
 *     The table's page, perPage, search, filter and sort, as returned by
 *     getQueryParametersFromDataTableState.
 * @param  {object}  [fields]
 *     The resource fields supported by the Xano endpoint.
 * @param  {object}  [fields.filter]
 *     Domain filter names mapped to Xano parameter names.
 * @param  {object}  [fields.sort]
 *     Domain sort names mapped to Xano parameter names.
 *
 * @returns  {object|undefined}
 *     The supported Xano parameters, or undefined when there are none.
 */
export function getXanoQueryParameters(queryParameters, fields = {}) {
	if (!isNonEmptyObject(queryParameters)) {
		return undefined;
	}

	// The parameters to send to Xano.
	const xanoParameters = {};
	// The table's filters, keyed by domain field name.
	const filter = queryParameters.filter ?? {};

	for (const [field, parameter] of Object.entries(fields.filter ?? {})) {
		if (filter[field] !== undefined) {
			xanoParameters[parameter] = filter[field];
		}
	}

	if (queryParameters.page !== undefined) {
		xanoParameters.page = queryParameters.page;
	}

	if (queryParameters.perPage !== undefined) {
		xanoParameters.per_page = queryParameters.perPage;
	}

	if (queryParameters.search) {
		xanoParameters.search = queryParameters.search;
	}

	// The Xano field for the requested domain sort.
	const sortColumn = fields.sort?.[queryParameters.sort?.field];
	// The Xano settings for the requested sort. These are undefined when the
	// sort can't be translated, so nothing is added to the request.
	const sortParameters = getXanoSortParameters(sortColumn, queryParameters.sort?.direction);

	Object.assign(xanoParameters, sortParameters);

	return isNonEmptyObject(xanoParameters) ? xanoParameters : undefined;
}
