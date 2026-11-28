/**
 * Put a record ID into the route's one named placeholder.
 *
 * @param  {string}  path
 *     The route path with one placeholder, such as `{book_id}`.
 * @param  {string|number}  id
 *     The record ID to use in the path.
 *
 * @returns  {string}
 *     The path for the requested record.
 */
export function insertPathId(path, id) {
	return path.replace(/\{[^{}]+\}/, encodeURIComponent(id));
}
