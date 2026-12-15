// The sort direction values Xano accepts, keyed by the direction our data
// tables report.
const sortDirections = {
	ascending: "asc",
	descending: "desc",
};

/**
 * Convert the `sort` object our tables produce into the separate `sort_by` and
 * `sort_order` query parameters that Xano list endpoints expect. A sort we
 * don't translate is ignored by Xano, which quietly returns its own default
 * order instead.
 *
 * A sort we can't translate is left in place rather than removed, so the bad
 * value stays visible in the request. The results come back in Xano's default
 * order either way.
 *
 * @param  {object}  parameters
 *     The query parameters for a request, optionally including a `sort` object
 *     with `column` and `direction`.
 *
 * @returns  {object}
 *     A copy of the parameters, with the sort translated where possible.
 */
export default function translateSortParameters(parameters = {}) {
	// The sort to translate, and the parameters that stay as they are.
	const { sort, ...otherParameters } = parameters;
	// The Xano settings that replace the sort, or undefined when it can't be
	// translated.
	const sortParameters = getXanoSortParameters(sort?.column, sort?.direction);

	if (!sortParameters) {
		return { ...parameters };
	}

	return {
		...otherParameters,
		...sortParameters,
	};
}

/**
 * Get the `sort_by` and `sort_order` settings Xano expects for a sorted column.
 *
 * @param  {string}  [column]
 *     The name of the column, as the Xano endpoint knows it.
 * @param  {string}  [direction]
 *     The direction our data tables report, either `ascending` or `descending`.
 *
 * @returns  {{sort_by: string, sort_order: string}|undefined}
 *     The Xano settings, or undefined when the column is missing or the
 *     direction isn't recognised.
 */
export function getXanoSortParameters(column, direction) {
	if (!column || !Object.hasOwn(sortDirections, direction)) {
		return undefined;
	}

	return {
		sort_by: column,
		sort_order: sortDirections[direction],
	};
}
