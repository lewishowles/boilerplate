import { isNonEmptyString } from "@lewishowles/helpers/string";

/**
 * Check whether a value can identify a record.
 *
 * @param  {unknown}  id
 *     The ID from a route parameter or submitted form values.
 *
 * @returns  {boolean}
 *     Whether the ID is a non-empty string or finite number.
 */
export function isRecordId(id) {
	return isNonEmptyString(id) || Number.isFinite(id);
}
