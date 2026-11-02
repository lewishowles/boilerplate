import { describe, expect, test, vi } from "vite-plus/test";

// Normal API adapter used by fetch and single-group Xano projects.
const mockUseApi = vi.hoisted(() => vi.fn());

vi.mock("@/composables/api", () => ({
	default: mockUseApi,
}));

import useCoreApi from ".";

describe("use-core-api in standard API modes", () => {
	test("Returns the normal API adapter", () => {
		// API adapter supplied by the selected fetch or Xano mode.
		const adapter = { post: vi.fn() };

		mockUseApi.mockReturnValue(adapter);

		expect(useCoreApi()).toBe(adapter);
	});
});
