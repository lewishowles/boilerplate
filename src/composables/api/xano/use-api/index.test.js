import { apiErrorCodes } from "@/constants/api.js";
import { beforeEach, describe, expect, test, vi } from "vite-plus/test";

import useApi from "./index";
import ApiError from "@/composables/api/api-error";

// Mock used to observe Xano GET requests.
const mockGet = vi.hoisted(() => vi.fn());

vi.mock("@/composables/api/xano/xano-client", () => ({
	xano: {
		get: mockGet,
	},
}));

describe("useApi (Xano)", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	test("Delegates requests to the configured Xano API-group client", async () => {
		// Response body returned by the Xano client stub.
		const body = { examples: [] };

		mockGet.mockResolvedValue({
			/**
			 * Provide the Xano response stub.
			 *
			 * @returns  {object}
			 *     The stubbed Xano response body.
			 */
			getBody: () => body,
		});

		// Xano GET method under test.
		const { get } = useApi();

		await expect(get("/examples")).resolves.toEqual(body);

		expect(mockGet).toHaveBeenCalledWith("/examples");
	});

	describe("getFinalUrl", () => {
		test("Strips a leading slash from the endpoint", () => {
			// URL builder under test.
			const { getFinalUrl } = useApi();

			expect(getFinalUrl("/examples")).toBe("/examples");
		});

		test("Throws when the endpoint is not a non-empty string", () => {
			// URL builder under test.
			const { getFinalUrl } = useApi();

			expect(() => getFinalUrl("")).toThrow();
		});
	});

	describe("isUnauthorisedError", () => {
		test("Returns true for an API error with the unauthorised code", () => {
			// Auth-error checker under test.
			const { isUnauthorisedError } = useApi();
			// API error that only its code can mark as unauthorised.
			const error = new ApiError(403, { code: apiErrorCodes.ERROR_CODE_UNAUTHORIZED });

			expect(isUnauthorisedError(error)).toBe(true);
		});

		test("Returns false for an API error with a different code", () => {
			// Auth-error checker under test.
			const { isUnauthorisedError } = useApi();
			// API error carrying a code unrelated to authorisation.
			const error = new ApiError(404, { code: apiErrorCodes.ERROR_CODE_NOT_FOUND });

			expect(isUnauthorisedError(error)).toBe(false);
		});

		test("Returns false for an API error with no code", () => {
			// Auth-error checker under test.
			const { isUnauthorisedError } = useApi();
			// API error whose response body omits the code.
			const error = new ApiError(403, {});

			expect(isUnauthorisedError(error)).toBe(false);
		});

		test("Returns false for a plain object with the unauthorised code", () => {
			// Auth-error checker under test.
			const { isUnauthorisedError } = useApi();

			expect(isUnauthorisedError({ code: apiErrorCodes.ERROR_CODE_UNAUTHORIZED })).toBe(false);
		});
	});
});
