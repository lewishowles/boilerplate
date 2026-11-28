import { isRecordId } from "./is-record-id";
import { describe, expect, test } from "vite-plus/test";

describe("isRecordId", () => {
	test("Accepts non-empty strings and finite numbers", () => {
		expect(isRecordId("book-1")).toBe(true);
		expect(isRecordId("0")).toBe(true);
		expect(isRecordId(0)).toBe(true);
		expect(isRecordId(2)).toBe(true);
		expect(isRecordId(-2)).toBe(true);
	});

	test("Rejects empty or unsupported IDs", () => {
		expect(isRecordId(undefined)).toBe(false);
		expect(isRecordId(null)).toBe(false);
		expect(isRecordId("")).toBe(false);
		expect(isRecordId(Number.NaN)).toBe(false);
		expect(isRecordId(Infinity)).toBe(false);
		expect(isRecordId(-Infinity)).toBe(false);
		expect(isRecordId({})).toBe(false);
		expect(isRecordId(false)).toBe(false);
	});
});
