import { useRecordMutation } from "./use-record-mutation";
import { withAppContext } from "@lewishowles/testing/vue";
import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test";
import { ref } from "vue";

// The cache invalidation method used by both mutations.
const mockInvalidateQueries = vi.hoisted(() => vi.fn());

vi.mock("@pinia/colada", async (importOriginal) => {
	// The real Pinia Colada exports, kept alongside the replaced cache hook.
	const actual = await importOriginal();

	return {
		...actual,
		/**
		 * Give the mutation wrapper a cache invalidation spy.
		 *
		 * @returns  {object}
		 *     The test cache.
		 */
		useQueryCache: () => ({ invalidateQueries: mockInvalidateQueries }),
	};
});

/**
 * Create record mutations for a sample books table with API spies.
 *
 * @param  {object}  [options]
 *     The create and update routes to use.
 * @param  {object}  [options.routes]
 *     The table's record routes.
 *
 * @returns  {object}
 *     The mutations, mapper and request spies.
 */
function createRecordMutation({
	routes = {
		create: { method: "POST", path: "/books/new" },
		update: { method: "PUT", path: "/books/{book_id}" },
	},
} = {}) {
	// The POST request for creating a record.
	const post = vi.fn().mockResolvedValue({ book_id: 2 });
	// The PUT request for updating a record.
	const put = vi.fn().mockResolvedValue({ success: true });
	// The PATCH request for updating a record.
	const patch = vi.fn().mockResolvedValue({ success: true });
	// The mapper marks the body passed to the API.
	const prepare = vi.fn((values) => ({ ...values, prepared: true }));

	// The table settings used by the shared mutations.
	const domain = {
		api: { patch, post, put },
		idName: "book_id",
		keys: { root: ["books"], byId: (id) => ["books", id] },
		prepare,
		routes,
	};

	// The mutations created inside the app context.
	const mutations = withAppContext(() => useRecordMutation({ domain, mockRecord: { book_id: 1 } }));

	return { ...mutations, patch, post, prepare, put };
}

describe("useRecordMutation", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.stubEnv("VITE_MOCK_DATA", "false");
	});

	afterEach(() => {
		vi.unstubAllEnvs();
		vi.restoreAllMocks();
	});

	test("Creates through POST with a prepared copy and invalidates the list", async () => {
		const { create, post, prepare } = createRecordMutation();
		// The new record passed to the create mutation.
		const values = ref({ title: "New book" });

		await expect(create.mutateAsync(values)).resolves.toEqual({ book_id: 2 });

		expect(prepare.mock.calls[0][0]).not.toBe(values.value);
		expect(post).toHaveBeenCalledWith("/books/new", {
			title: "New book",
			prepared: true,
		});
		expect(mockInvalidateQueries).toHaveBeenCalledWith({ key: ["books"] });
	});

	test("Updates through PUT with an encoded ID and invalidates both caches", async () => {
		const { prepare, put, update } = createRecordMutation();
		// The existing record passed to the update mutation.
		const values = ref({ book_id: "a/b c", title: "Edited book" });

		await expect(update.mutateAsync(values)).resolves.toEqual({ success: true });

		expect(prepare).toHaveBeenCalledWith({ title: "Edited book" });
		expect(put).toHaveBeenCalledWith("/books/a%2Fb%20c", {
			title: "Edited book",
			prepared: true,
		});
		expect(values.value).toEqual({ book_id: "a/b c", title: "Edited book" });
		expect(mockInvalidateQueries).toHaveBeenCalledWith({ key: ["books"] });
		expect(mockInvalidateQueries).toHaveBeenCalledWith({ key: ["books", "a/b c"] });
	});

	test("Updates through PATCH when the update route uses PATCH", async () => {
		const { patch, put, update } = createRecordMutation({
			routes: { update: { method: "PATCH", path: "/books/{book_id}" } },
		});

		await update.mutateAsync({ book_id: 1, title: "Edited book" });

		expect(patch).toHaveBeenCalledWith("/books/1", {
			title: "Edited book",
			prepared: true,
		});
		expect(put).not.toHaveBeenCalled();
	});

	test("Updates a record with ID 0", async () => {
		const { put, update } = createRecordMutation();

		await update.mutateAsync({ book_id: 0, title: "Edited book" });

		expect(put).toHaveBeenCalledWith("/books/0", {
			title: "Edited book",
			prepared: true,
		});
	});

	test("Rejects an update without a valid ID before preparing or sending it", async () => {
		const { patch, post, prepare, put, update } = createRecordMutation();

		await expect(update.mutateAsync({ title: "Edited book" })).rejects.toThrow(
			"A valid record ID is required to update this record.",
		);

		expect(prepare).not.toHaveBeenCalled();
		expect(patch).not.toHaveBeenCalled();
		expect(post).not.toHaveBeenCalled();
		expect(put).not.toHaveBeenCalled();
	});

	test("Rejects when a create or update request fails", async () => {
		// The API failure returned by both save requests.
		const error = new Error("Request failed");
		const { create, post, put, update } = createRecordMutation();

		post.mockRejectedValueOnce(error);
		put.mockRejectedValueOnce(error);

		await expect(create.mutateAsync({ title: "New book" })).rejects.toBe(error);
		await expect(update.mutateAsync({ book_id: 1, title: "Edited book" })).rejects.toBe(error);
	});

	test("Logs mock saves and returns the sample results", async () => {
		vi.stubEnv("VITE_MOCK_DATA", "true");

		// The log spy for sample saves.
		const info = vi.spyOn(console, "info").mockImplementation(() => {});
		const { create, post, put, update } = createRecordMutation();

		await expect(create.mutateAsync({ title: "New book" })).resolves.toEqual({ book_id: 1 });

		await expect(update.mutateAsync({ book_id: 4, title: "Edited book" })).resolves.toEqual({
			success: true,
		});

		expect(info).toHaveBeenCalledWith("Sample mode is on, so nothing was saved.", {
			method: "POST",
			path: "/books/new",
			body: { title: "New book", prepared: true },
		});
		expect(info).toHaveBeenCalledWith("Sample mode is on, so nothing was saved.", {
			method: "PUT",
			path: "/books/4",
			body: { title: "Edited book", prepared: true },
		});
		expect(post).not.toHaveBeenCalled();
		expect(put).not.toHaveBeenCalled();
	});

	test("Rejects missing routes before preparing a body", async () => {
		const { create, prepare, update } = createRecordMutation({ routes: {} });

		await expect(create.mutateAsync({ title: "New" })).rejects.toThrow(
			"This table has no create endpoint.",
		);

		await expect(update.mutateAsync({ book_id: 1, title: "Edited" })).rejects.toThrow(
			"This table has no update endpoint.",
		);

		expect(prepare).not.toHaveBeenCalled();
	});
});
