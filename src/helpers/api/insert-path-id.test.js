import { insertPathId } from "./insert-path-id";
import { describe, expect, test } from "vite-plus/test";

describe("insertPathId", () => {
	test("Encodes the record ID in the first named placeholder", () => {
		expect(insertPathId("/books/{book_id}/copies/{copy_id}", "a/b c")).toBe(
			"/books/a%2Fb%20c/copies/{copy_id}",
		);
	});

	test("Keeps a path without a placeholder unchanged", () => {
		expect(insertPathId("/books", 1)).toBe("/books");
	});
});
