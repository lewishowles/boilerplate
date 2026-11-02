import { afterAll, beforeEach, describe, expect, test, vi } from "vite-plus/test";

// Group ID used to check the configured Core adapter.
const coreGroupId = vi.hoisted(() => {
	// Test Core group ID read when the module loads.
	const groupId = "api:core";

	vi.stubEnv("VITE_API_CORE_GROUP", groupId);

	return groupId;
});

// Group adapter used to observe Core requests.
const mockUseGroupApi = vi.hoisted(() => vi.fn());

vi.mock("../use-group-api", () => ({
	default: mockUseGroupApi,
}));

import useCoreApi from ".";

describe("use-core-api in grouped Xano mode", () => {
	afterAll(() => {
		vi.unstubAllEnvs();
	});

	beforeEach(() => {
		mockUseGroupApi.mockReset();
	});

	test("Uses the configured Core group", () => {
		useCoreApi();

		expect(mockUseGroupApi).toHaveBeenCalledWith(coreGroupId);
	});

	test("Returns the Core group adapter", () => {
		// API adapter supplied by the configured Core group.
		const adapter = { post: vi.fn() };

		mockUseGroupApi.mockReturnValue(adapter);

		expect(useCoreApi()).toBe(adapter);
	});
});
