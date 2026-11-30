import { useRecordQuery } from "./use-record-query";
import { withAppContext } from "@lewishowles/testing/vue";
import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test";
import { nextTick, ref } from "vue";

/**
 * Create a record query for a sample books table with API spies.
 *
 * @param  {object}  [options]
 *     The record ID, route and API response to use.
 * @param  {string|number|Ref<string|number>}  [options.id]
 *     The record to load.
 * @param  {string}  [options.method]
 *     The route's HTTP method.
 * @param  {object}  [options.response]
 *     The API record to return.
 * @param  {Error}  [options.error]
 *     The API failure to return instead of a record.
 * @param  {Function}  [options.formatter]
 *     The formatter applied to an API record.
 * @param  {object}  [options.routes]
 *     The table's record routes.
 *
 * @returns  {object}
 *     The query state and API spies.
 */
function createRecordQuery({
	id = "1",
	method = "GET",
	response = { title: "Book" },
	error,
	formatter = (record) => (record ? { ...record, formatted: true } : null),
	routes = { read: { method, path: "/books/{book_id}" } },
} = {}) {
	// The GET request, which can return a record or fail.
	const get = error ? vi.fn().mockRejectedValue(error) : vi.fn().mockResolvedValue(response);
	// The POST request for a read route using POST.
	const post = vi.fn().mockResolvedValue(response);
	// The formatter marks records returned by the query.
	const format = vi.fn(formatter);

	// The table settings used by the shared query.
	const domain = {
		api: { get, post },
		format,
		idName: "book_id",
		keys: { byId: (recordId) => ["books", recordId] },
		routes,
	};

	// The query created inside the app context.
	const query = withAppContext(() =>
		useRecordQuery({
			domain,
			id,
			mockItems: [
				{ book_id: 1, title: "First sample book" },
				{ book_id: 2, title: "Second sample book" },
			],
		}),
	);

	return { ...query, format, get, post };
}

describe("useRecordQuery", () => {
	beforeEach(() => {
		vi.stubEnv("VITE_MOCK_DATA", "false");
	});

	afterEach(() => {
		vi.unstubAllEnvs();
	});

	test("Loads and formats a record through GET", async () => {
		const { get, haveRecord, record, refetch } = createRecordQuery();

		await refetch(true);

		expect(get).toHaveBeenCalledWith("/books/1");
		expect(record.value).toEqual({ title: "Book", formatted: true });
		expect(haveRecord.value).toBe(true);
	});

	test("Reads through the route's method and refetches when the ID changes", async () => {
		// The record ID, changed after the first request.
		const id = ref("1");

		const { get, post, record, refetch } = createRecordQuery({
			id,
			method: "POST",
			response: { title: "Second book" },
		});

		post.mockResolvedValueOnce({ title: "First book" });

		await refetch(true);

		expect(post).toHaveBeenCalledWith("/books/1");
		expect(get).not.toHaveBeenCalled();
		expect(record.value).toEqual({ title: "First book", formatted: true });

		id.value = "2";
		await vi.waitFor(() => expect(post).toHaveBeenCalledWith("/books/2"));
		await vi.waitFor(() => expect(record.value).toEqual({ title: "Second book", formatted: true }));
	});

	test("Loads a record with ID 0", async () => {
		const { get, record, refetch } = createRecordQuery({ id: 0 });

		await refetch(true);

		expect(get).toHaveBeenCalledWith("/books/0");
		expect(record.value).toEqual({ title: "Book", formatted: true });
	});

	test("Loads matching sample rows in mock mode without an API request", async () => {
		vi.stubEnv("VITE_MOCK_DATA", "true");

		const { get, record, refetch } = createRecordQuery();

		await refetch(true);

		expect(record.value).toEqual({ book_id: 1, title: "First sample book", formatted: true });
		expect(get).not.toHaveBeenCalled();

		// A second query for another sample row.
		const other = createRecordQuery({ id: "2" });

		await other.refetch(true);

		expect(other.record.value).toEqual({
			book_id: 2,
			title: "Second sample book",
			formatted: true,
		});
		expect(other.get).not.toHaveBeenCalled();
	});

	test("Returns null for a missing sample without formatting it", async () => {
		vi.stubEnv("VITE_MOCK_DATA", "true");

		// A formatter that fails when given null.
		const formatter = vi.fn((record) => ({ title: record.title }));
		const { format, record, refetch } = createRecordQuery({ id: "3", formatter });

		await refetch(true);

		expect(record.value).toBeNull();
		expect(format).not.toHaveBeenCalled();
	});

	test("Does not request a record when the ID is empty", async () => {
		const { asyncStatus, get, haveRecord, record } = createRecordQuery({ id: "" });

		await nextTick();

		expect(get).not.toHaveBeenCalled();
		expect(record.value).toBeNull();
		expect(haveRecord.value).toBe(false);
		expect(asyncStatus.value).toBe("idle");
	});

	test("Leaves an empty response without a record", async () => {
		const { haveRecord, record, refetch } = createRecordQuery({
			formatter: (response) => response,
			response: {},
		});

		await refetch(true);

		expect(record.value).toEqual({});
		expect(haveRecord.value).toBe(false);
	});

	test("Treats a 404 as a missing record", async () => {
		// The missing-record response from the API.
		const error = Object.assign(new Error("Missing book"), { status: 404 });
		const { haveRecord, record, refetch } = createRecordQuery({ error });

		await refetch(true);

		expect(record.value).toBeNull();
		expect(haveRecord.value).toBe(false);
	});

	test("Rethrows other request errors", async () => {
		// A server error that is not a 404.
		const error = Object.assign(new Error("Request failed"), { status: 500 });
		const { refetch } = createRecordQuery({ error });

		await expect(refetch(true)).rejects.toBe(error);
	});

	test("Rejects tables without a read route", async () => {
		const { refetch } = createRecordQuery({ routes: {} });

		await expect(refetch(true)).rejects.toThrow("This table has no read endpoint.");
	});
});
