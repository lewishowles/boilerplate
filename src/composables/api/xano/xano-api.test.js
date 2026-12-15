import { apiErrorCodes } from "@/constants/api.js";
import { beforeEach, describe, expect, test, vi } from "vite-plus/test";

import createXanoApi from "./xano-api";
import ApiError from "@/composables/api/api-error";

// Mock used to observe Xano GET requests.
const mockGet = vi.hoisted(() => vi.fn());
// Mock used to observe Xano auth-token reads.
const mockHasAuthToken = vi.hoisted(() => vi.fn());
// Mock used to observe automatic auth-session resets.
const mockResetAuthSession = vi.hoisted(() => vi.fn());
// Mock used to observe Xano auth-token writes.
const mockSetAuthToken = vi.hoisted(() => vi.fn());

/**
 * Build the error the Xano client rejects with for a failed request, with the
 * server body and an optional HTTP status.
 *
 * @param  {*}  body
 *     The server body returned with the failed request.
 * @param  {number|undefined}  status
 *     The HTTP status, or undefined when the response has no status getter.
 *
 * @returns  {object}
 *     The error the Xano client mock rejects with.
 */
function createXanoRequestError(body, status) {
	// The failed server response exposed by the Xano error.
	const response = {
		/**
		 * Provide the server body for the adapter.
		 *
		 * @returns  {*}
		 *     The original server body.
		 */
		getBody: () => body,
	};

	if (status !== undefined) {
		/**
		 * Provide the HTTP status when the response exposes one.
		 *
		 * @returns  {number}
		 *     The HTTP status of the failed request.
		 */
		response.getStatusCode = () => status;
	}

	return {
		/**
		 * Provide the failed response to the adapter.
		 *
		 * @returns  {object}
		 *     The response with its body and optional status getter.
		 */
		getResponse: () => response,
	};
}

vi.mock("@/composables/api/session-reset", () => ({
	resetAuthSession: mockResetAuthSession,
}));

describe("createXanoApi", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockResetAuthSession.mockResolvedValue(undefined);
	});

	test("Returns the response body from a successful request", async () => {
		// Successful Xano response body.
		const body = { widgets: [] };

		mockGet.mockResolvedValue({
			/**
			 * Provide the Xano response stub.
			 *
			 * @returns  {object}
			 *     The stubbed Xano response body.
			 */
			getBody: () => body,
		});

		// Xano API adapter under test.
		const api = createXanoApi({ client: { get: mockGet } });

		await expect(api.get("widgets")).resolves.toEqual(body);

		expect(api.isReady.value).toBe(true);
	});

	test("Tracks loading and readiness while a request is in flight", async () => {
		// Resolve the pending Xano response after checking the request state.
		let resolveRequest;

		// Xano response held open until the state has been checked.
		const pendingRequest = new Promise((resolve) => {
			resolveRequest = resolve;
		});

		mockGet.mockReturnValue(pendingRequest);

		// Xano API adapter under test.
		const api = createXanoApi({ client: { get: mockGet } });

		expect(api.isLoading.value).toBe(false);
		expect(api.isReady.value).toBe(false);

		// Request that remains open while the state is checked.
		const request = api.get("widgets");

		expect(api.isLoading.value).toBe(true);
		expect(api.isReady.value).toBe(false);

		resolveRequest({ getBody: () => ({ id: 1 }) });

		await expect(request).resolves.toEqual({ id: 1 });

		expect(api.isLoading.value).toBe(false);
		expect(api.isReady.value).toBe(true);
	});

	test.each([
		{ method: "post", parameters: { name: "Ada" } },
		{ method: "patch", parameters: { name: "Grace" } },
		{ method: "delete", parameters: undefined },
	])("Sends $method requests and returns the response body", async ({ method, parameters }) => {
		// Body returned by the Xano client.
		const body = { id: 1 };
		// Xano method used by the adapter.
		const clientMethod = vi.fn().mockResolvedValue({ getBody: () => body });
		// Xano API adapter under test.
		const api = createXanoApi({ client: { [method]: clientMethod } });

		await expect(api[method]("widgets/1", parameters)).resolves.toBe(body);

		if (parameters === undefined) {
			expect(clientMethod).toHaveBeenCalledWith("/widgets/1");
		} else {
			expect(clientMethod).toHaveBeenCalledWith("/widgets/1", parameters);
		}
	});

	test.each([
		{ method: "post", parameters: { name: "Ada" } },
		{ method: "patch", parameters: { name: "Grace" } },
		{ method: "delete", parameters: undefined },
	])("Rejects a failed $method request with an API error", async ({ method, parameters }) => {
		// Server response body for a failed request.
		const body = { message: "Request failed" };
		// Xano method used by the adapter.
		const clientMethod = vi.fn().mockRejectedValue(createXanoRequestError(body, 422));
		// Xano API adapter under test.
		const api = createXanoApi({ client: { [method]: clientMethod } });

		await expect(api[method]("widgets/1", parameters)).rejects.toMatchObject({ body, status: 422 });

		expect(clientMethod).toHaveBeenCalledWith(
			"/widgets/1",
			...(parameters === undefined ? [] : [parameters]),
		);
		expect(api.isLoading.value).toBe(false);
		expect(api.isReady.value).toBe(false);
	});

	test("Sends PUT requests with the body through the Xano client", async () => {
		// Request body sent to the Xano client.
		const parameters = { name: "Ada" };
		// Body returned by the Xano client.
		const body = { id: 1, name: "Ada" };

		// Mock used to observe Xano PUT requests.
		const mockPut = vi.fn().mockResolvedValue({
			/**
			 * Provide the saved record from the Xano response stub.
			 *
			 * @returns  {object}
			 *     The saved record.
			 */
			getBody: () => body,
		});

		// Xano API adapter under test.
		const api = createXanoApi({ client: { put: mockPut } });

		await expect(api.put("widgets/1", parameters)).resolves.toEqual(body);

		expect(mockPut).toHaveBeenCalledWith("/widgets/1", parameters);
		expect(api.isReady.value).toBe(true);
	});

	test("Throws an API error with the status and body from a Xano request error", async () => {
		// Failed Xano response body.
		const body = { message: "Request failed" };

		mockGet.mockRejectedValue(createXanoRequestError(body, 422));

		// Xano API adapter under test.
		const api = createXanoApi({ client: { get: mockGet } });
		// Error thrown to the request caller.
		const error = await api.get("widgets").catch((failure) => failure);

		expect(error).toBeInstanceOf(ApiError);
		expect(error.status).toBe(422);
		expect(error.body).toBe(body);
		expect(api.isReady.value).toBe(false);
	});

	test("Leaves the status undefined when a Xano error response has no status getter", async () => {
		// Failed Xano response body.
		const body = { message: "Request failed" };
		// Xano API adapter under test.
		const api = createXanoApi({ client: { get: mockGet } });

		mockGet.mockRejectedValue(createXanoRequestError(body));

		// Error thrown to the request caller.
		const error = await api.get("widgets").catch((failure) => failure);

		expect(error).toBeInstanceOf(ApiError);
		expect(error.status).toBeUndefined();
		expect(error.body).toBe(body);
	});

	test("Rethrows a network error unchanged", async () => {
		// Network failure that has no Xano response.
		const networkError = new Error("Connection failed");
		// Xano API adapter under test.
		const api = createXanoApi({ client: { get: mockGet } });

		mockGet.mockRejectedValue(networkError);

		await expect(api.get("widgets")).rejects.toBe(networkError);
	});

	test.each([
		{ description: "undefined", endpoint: undefined },
		{ description: "null", endpoint: null },
		{ description: "a number", endpoint: 42 },
		{ description: "an empty string", endpoint: "" },
		{ description: "only slashes", endpoint: "///" },
	])("Rejects $description as an invalid endpoint", async ({ endpoint }) => {
		// Xano API adapter under test.
		const api = createXanoApi({ client: { get: mockGet } });

		await expect(api.get(endpoint)).rejects.toThrow("Expected non-empty string <endpoint>");

		expect(mockGet).not.toHaveBeenCalled();
	});

	test.each([
		{ description: "undefined", groupId: undefined },
		{ description: "empty", groupId: "" },
		{ description: "non-string", groupId: 42 },
	])("Rejects a required group ID that is $description", ({ groupId }) => {
		expect(() => createXanoApi({ client: {}, groupId, requireGroupId: true })).toThrow(
			"Expected non-empty string <groupId>",
		);
	});

	test.each([
		{ description: "an API error", error: new ApiError(422, { message: "Request failed" }) },
		{ description: "an error without a Xano response", error: new Error("Connection failed") },
	])("Rethrows $description unchanged", async ({ error }) => {
		mockGet.mockRejectedValue(error);

		// Xano API adapter under test.
		const api = createXanoApi({ client: { get: mockGet } });

		await expect(api.get("widgets")).rejects.toBe(error);
	});

	test("Keeps the auth session for a plain error with an unauthorised code", async () => {
		// Plain error used to confirm that only API errors can reset the
		// session.
		const error = Object.assign(new Error("Request failed"), {
			code: apiErrorCodes.ERROR_CODE_UNAUTHORIZED,
		});

		// Xano API adapter under test.
		const api = createXanoApi({ client: { get: mockGet } });

		mockGet.mockRejectedValue(error);

		await expect(api.get("widgets")).rejects.toBe(error);
		expect(mockResetAuthSession).not.toHaveBeenCalled();
	});

	test("Adds the fixed group and translates GET sorting", async () => {
		// Xano API adapter with a fixed API group.
		const api = createXanoApi({ client: { get: mockGet }, groupId: "api:group" });

		mockGet.mockResolvedValue({ getBody: () => ({}) });

		await api.get("/widgets", { sort: { column: "name", direction: "ascending" } });

		expect(mockGet).toHaveBeenCalledWith("/api:group/widgets", {
			sort_by: "name",
			sort_order: "asc",
		});
	});

	test.each([
		{ method: "get", parameters: undefined },
		{ method: "post", parameters: { name: "Ada" } },
		{ method: "patch", parameters: { name: "Grace" } },
		{ method: "put", parameters: { name: "Lin" } },
		{ method: "delete", parameters: undefined },
	])(
		"Adds the fixed group to $method requests with leading slashes",
		async ({ method, parameters }) => {
			// Xano method used by the adapter.
			const clientMethod = vi.fn().mockResolvedValue({ getBody: () => ({}) });

			// Xano API adapter under test.
			const api = createXanoApi({
				client: { [method]: clientMethod },
				groupId: "api:group",
			});

			await api[method]("///widgets", parameters);

			if (parameters === undefined) {
				expect(clientMethod).toHaveBeenCalledWith("/api:group/widgets");
			} else {
				expect(clientMethod).toHaveBeenCalledWith("/api:group/widgets", parameters);
			}
		},
	);

	test("Delegates token storage to the shared Xano client", () => {
		mockHasAuthToken.mockReturnValue(true);

		// Xano API adapter under test.
		const api = createXanoApi({
			client: {
				get: mockGet,
				hasAuthToken: mockHasAuthToken,
				setAuthToken: mockSetAuthToken,
			},
		});

		expect(api.hasAuthToken()).toBe(true);

		api.setAuthToken("token-123");

		expect(mockSetAuthToken).toHaveBeenCalledWith("token-123");
	});

	test("Resets the auth session for an unauthorised non-login error", async () => {
		// Unauthorised Xano response body.
		const body = { code: apiErrorCodes.ERROR_CODE_UNAUTHORIZED };

		// Finish the session reset after checking that the request is still
		// pending.
		let resolveReset;

		// Session reset that stays pending until the test resolves it.
		const pendingReset = new Promise((resolve) => {
			resolveReset = resolve;
		});

		mockResetAuthSession.mockReturnValue(pendingReset);

		mockGet.mockRejectedValue(createXanoRequestError(body, 401));

		// Xano API adapter under test.
		const api = createXanoApi({ client: { get: mockGet } });
		// Observe whether the request settles before the session reset
		// finishes.
		const onRequestSettled = vi.fn();
		// Request held open by the pending session reset.
		const request = api.get("widgets");

		request.then(onRequestSettled, onRequestSettled);

		await vi.waitFor(() => {
			expect(mockResetAuthSession).toHaveBeenCalledTimes(1);
		});

		expect(onRequestSettled).not.toHaveBeenCalled();

		resolveReset();

		await expect(request).rejects.toMatchObject({
			body,
			code: body.code,
			status: 401,
		});

		expect(mockResetAuthSession).toHaveBeenCalledTimes(1);
	});

	test("Resets the auth session for an unauthorised code with a 403 status", async () => {
		// Xano response body that marks a non-401 failure as unauthorised.
		const body = { code: apiErrorCodes.ERROR_CODE_UNAUTHORIZED };

		mockGet.mockRejectedValue(createXanoRequestError(body, 403));

		// Xano API adapter under test.
		const api = createXanoApi({ client: { get: mockGet } });

		await expect(api.get("widgets")).rejects.toMatchObject({
			body,
			code: body.code,
			status: 403,
		});

		expect(mockResetAuthSession).toHaveBeenCalledTimes(1);
	});

	test.each([
		{ body: "<html>Unauthorised</html>", description: "HTML" },
		{ body: "", description: "empty" },
	])("Resets the auth session for a 401 with an $description body", async ({ body }) => {
		// Finish the session reset after checking that the request is still
		// pending.
		let resolveReset;

		// Session reset that stays pending until the test resolves it.
		const pendingReset = new Promise((resolve) => {
			resolveReset = resolve;
		});

		mockResetAuthSession.mockReturnValue(pendingReset);

		mockGet.mockRejectedValue(createXanoRequestError(body, 401));

		// Xano API adapter under test.
		const api = createXanoApi({ client: { get: mockGet } });
		// Observe whether the request settles before the session reset
		// finishes.
		const onRequestSettled = vi.fn();
		// Request held open by the pending session reset.
		const request = api.get("widgets");

		request.then(onRequestSettled, onRequestSettled);

		await vi.waitFor(() => {
			expect(mockResetAuthSession).toHaveBeenCalledTimes(1);
		});

		expect(onRequestSettled).not.toHaveBeenCalled();

		resolveReset();

		await expect(request).rejects.toMatchObject({ body, status: 401 });
		expect(mockResetAuthSession).toHaveBeenCalledTimes(1);
	});

	test("Rethrows the original API error when the session reset fails", async () => {
		// Original API failure returned to the caller even if resetting fails.
		const error = new ApiError(401, { code: apiErrorCodes.ERROR_CODE_UNAUTHORIZED });
		// Xano API adapter under test.
		const api = createXanoApi({ client: { get: mockGet } });

		mockGet.mockRejectedValue(error);
		mockResetAuthSession.mockRejectedValue(new Error("Session reset failed"));

		await expect(api.get("widgets")).rejects.toBe(error);

		expect(mockResetAuthSession).toHaveBeenCalledTimes(1);
	});

	test("Keeps the auth session for an unauthorised login error", async () => {
		// Unauthorised Xano response body.
		const body = { code: apiErrorCodes.ERROR_CODE_UNAUTHORIZED };

		mockGet.mockRejectedValue(createXanoRequestError(body, 401));

		// Xano API adapter under test.
		const api = createXanoApi({ client: { get: mockGet } });

		await expect(api.get("auth/login")).rejects.toMatchObject({
			body,
			code: body.code,
			status: 401,
		});

		expect(mockResetAuthSession).not.toHaveBeenCalled();
	});

	test("Keeps the auth session for a login 401 with an HTML body", async () => {
		// Unauthorised proxy response body.
		const body = "<html>Unauthorised</html>";

		mockGet.mockRejectedValue(createXanoRequestError(body, 401));

		// Xano API adapter under test.
		const api = createXanoApi({ client: { get: mockGet } });

		await expect(api.get("auth/login")).rejects.toMatchObject({ body, status: 401 });
		await vi.dynamicImportSettled();

		expect(mockResetAuthSession).not.toHaveBeenCalled();
	});
});
