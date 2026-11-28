import { buildUpdatePayload } from "./build-update-payload";
import { describe, expect, test } from "vite-plus/test";

// The update inputs accepted by a sample book form.
const updateFields = [
	{ key: "title", fieldType: "text", required: true },
	{ key: "notes", fieldType: "text", required: false },
	{ key: "password", fieldType: "password", required: true },
];

describe("buildUpdatePayload", () => {
	test("Sends required inputs when the record is unchanged", () => {
		// The record already shown by the form.
		const loaded = { title: "Book", notes: "First edition" };
		// The body sent to the update action for this save.
		const payload = buildUpdatePayload(updateFields, loaded, { ...loaded });

		expect(payload).toEqual({ title: "Book" });
	});

	test("Sends an optional input when it changes", () => {
		// The record already shown by the form.
		const loaded = { title: "Book", notes: "First edition" };

		// The body sent to the update action for this save.
		const payload = buildUpdatePayload(updateFields, loaded, {
			...loaded,
			notes: "Revised edition",
		});

		expect(payload).toEqual({ title: "Book", notes: "Revised edition" });
	});

	test("Sends a changed required input", () => {
		// The body sent to the update action for this save.
		const payload = buildUpdatePayload(updateFields, { title: "Book" }, { title: "New book" });

		expect(payload).toEqual({ title: "New book" });
	});

	test("Leaves an empty required password out of the update", () => {
		// The body sent to the update action for this save.
		const payload = buildUpdatePayload(
			updateFields,
			{ title: "Book" },
			{ title: "Book", password: "" },
		);

		expect(payload).toEqual({ title: "Book" });
	});

	test("Leaves a loaded password out when the form does not submit it", () => {
		// The body sent to the update action for this save.
		const payload = buildUpdatePayload(
			updateFields,
			{ title: "Book", password: "Stored password" },
			{ title: "Book" },
		);

		expect(payload).toEqual({ title: "Book" });
	});

	test("Sends a new password when the form submits one", () => {
		// The body sent to the update action for this save.
		const payload = buildUpdatePayload(
			updateFields,
			{ title: "Book" },
			{ title: "Book", password: "New password" },
		);

		expect(payload).toEqual({ title: "Book", password: "New password" });
	});

	test("Sends the loaded value of a required input the form does not submit", () => {
		// The body sent to the update action for this save.
		const payload = buildUpdatePayload(updateFields, { title: "Book" }, {});

		expect(payload).toEqual({ title: "Book" });
	});
});
