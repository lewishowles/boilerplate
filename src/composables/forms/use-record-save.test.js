import { useRecordSave } from "./use-record-save";
import { describe, expect, test, vi } from "vite-plus/test";
import { ref } from "vue";

/**
 * Set up a book form whose save action the test controls.
 *
 * @param  {Function}  save
 *     The action called for each save.
 *
 * @returns  {object}
 *     The record ID and save state available to the form.
 */
function createSaveHarness(save) {
	// The record currently shown by the form.
	const recordId = ref("123");

	// The save state and handler for that record.
	const state = useRecordSave({
		recordId,
		save,
		successMessage: "Book saved.",
		errorMessage: "Unable to save this book. Try again.",
	});

	return { recordId, ...state };
}

describe("useRecordSave", () => {
	test("Saves a new record without an ID", async () => {
		// The action that records the values passed by the form.
		const save = vi.fn();
		// The save state for the book form.
		const { recordId, saveRecord, saveStatus } = createSaveHarness(save);

		recordId.value = undefined;

		await saveRecord({ title: "New book" });

		expect(save).toHaveBeenCalledWith(undefined, {}, { title: "New book" });
		expect(saveStatus.value).toEqual({ type: "success", message: "Book saved." });
	});

	test("Makes repeat submits wait for the running save", async () => {
		// The pending action that holds the first submission open.
		const { promise, resolve } = Promise.withResolvers();
		// The action spy for the current record.
		const save = vi.fn(() => promise);
		// The save state for the book form.
		const { loadedRecord, saveRecord, saveStatus } = createSaveHarness(save);

		loadedRecord.value = { title: "Book" };

		// The first submission, which stays pending until the test settles it.
		const firstSave = saveRecord({ title: "New book" });
		// A second submission made while the first is still saving.
		const repeatedSave = saveRecord({ title: "Another book" });

		expect(repeatedSave).toBe(firstSave);
		expect(save).toHaveBeenCalledTimes(1);
		expect(save).toHaveBeenCalledWith("123", { title: "Book" }, { title: "New book" });

		resolve();
		await firstSave;

		expect(loadedRecord.value).toEqual({ title: "New book" });
		expect(saveStatus.value).toEqual({ type: "success", message: "Book saved." });

		await saveRecord({ title: "Another book" });

		expect(save).toHaveBeenCalledTimes(2);
		expect(save).toHaveBeenLastCalledWith("123", { title: "New book" }, { title: "Another book" });
	});

	test("Keeps a failed save available to every waiting submit", async () => {
		// The failure returned by the update action.
		const failure = new Error("Update failed");
		// The pending action that lets both submissions observe the failure.
		const { promise, reject } = Promise.withResolvers();
		// The save state for the book form.
		const { loadedRecord, saveRecord, saveStatus } = createSaveHarness(() => promise);

		loadedRecord.value = { title: "Book" };

		// The first submission, which stays pending until the test settles it.
		const firstSave = saveRecord({ title: "New book" });
		// A second submission made while the first is still saving.
		const repeatedSave = saveRecord({ title: "New book" });

		expect(repeatedSave).toBe(firstSave);

		reject(failure);

		await expect(firstSave).rejects.toBe(failure);
		await expect(repeatedSave).rejects.toBe(failure);

		expect(loadedRecord.value).toEqual({ title: "Book" });
		expect(saveStatus.value).toEqual({
			type: "error",
			message: "Unable to save this book. Try again.",
		});
	});

	test("Keeps the next record's values when the previous save finishes", async () => {
		// The pending actions for each record opened by the form.
		const saves = [];

		// The save state for a form that switches between two books.
		const { loadedRecord, recordId, saveRecord, saveStatus } = createSaveHarness(
			(id, baseline, values) => {
				// The pending action for this record.
				const { promise, resolve } = Promise.withResolvers();

				saves.push({ id, baseline, values, resolve });

				return promise;
			},
		);

		loadedRecord.value = { book_id: "123", title: "Book A" };

		// The save for the first book.
		const firstSave = saveRecord({ title: "Updated A" });

		recordId.value = "456";
		loadedRecord.value = { book_id: "456", title: "Book B" };

		// The save for the second book.
		const secondSave = saveRecord({ title: "Updated B" });

		expect(saves.map(({ id, baseline }) => ({ id, baseline }))).toEqual([
			{ id: "123", baseline: { book_id: "123", title: "Book A" } },
			{ id: "456", baseline: { book_id: "456", title: "Book B" } },
		]);

		saves[0].resolve();
		await firstSave;

		expect(loadedRecord.value).toEqual({ book_id: "456", title: "Book B" });
		expect(saveStatus.value).toBeNull();

		saves[1].resolve();
		await secondSave;

		expect(loadedRecord.value).toEqual({ book_id: "456", title: "Updated B" });
		expect(saveStatus.value).toEqual({ type: "success", message: "Book saved." });
	});
});
