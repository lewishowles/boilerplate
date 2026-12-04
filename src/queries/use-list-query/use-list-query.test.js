import { useListQuery } from "./use-list-query";
import { withAppContext } from "@lewishowles/testing/vue";
import { flushPromises } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test";
import { nextTick, ref } from "vue";

// Current-user state controlled separately for each list test.
const mockCurrentUser = vi.hoisted(() => ({
	error: null,
	haveUser: null,
	isInitialLoading: null,
	refetch: null,
	scopeParameters: null,
}));

vi.mock("@/queries/auth/current-user", () => ({
	/**
	 * Return the current-user state for the list under test.
	 *
	 * @returns  {object}
	 *     The current user's loading state, error, retry action and list
	 *     filter.
	 */
	useCurrentUser: () => mockCurrentUser,
}));

/**
 * Create a list query with a test API in a Vue app context.
 *
 * @param  {object}  [options]
 *     Settings for the test list.
 * @param  {object}  [options.response]
 *     The response returned by the test API.
 * @param  {object}  [options.mockData]
 *     The fixture response for mock mode.
 * @param  {object|Function}  [options.parameters]
 *     Reactive request parameters for a server list.
 * @param  {object|Function}  [options.queryOptions]
 *     The list cache key and any other query options.
 *
 * @returns  {object}
 *     The query state and its API and formatter spies.
 */
function createList({ response, mockData, parameters, queryOptions } = {}) {
	// The test API request, which resolves with the given response.
	const get = vi.fn().mockResolvedValue(response);
	// The test formatter, which marks each item so formatting is visible.
	const format = vi.fn((item) => ({ ...item, derived: {} }));
	// The domain definition passed to the list query.
	const domain = { api: { get }, endpoint: "records", format };

	// The list query state created inside the app context.
	const list = withAppContext(() =>
		useListQuery({
			domain,
			mockData,
			parameters,
			queryOptions: queryOptions ?? { key: ["records", "list"] },
		}),
	);

	return { ...list, format, get };
}

describe("useListQuery", () => {
	beforeEach(() => {
		vi.stubEnv("VITE_MOCK_DATA", "false");
		mockCurrentUser.error = ref(null);
		mockCurrentUser.haveUser = ref(true);
		mockCurrentUser.isInitialLoading = ref(false);
		mockCurrentUser.refetch = vi.fn();
		mockCurrentUser.scopeParameters = ref({});
	});

	afterEach(() => {
		vi.unstubAllEnvs();
	});

	test("Starts with empty items and the shared query state", () => {
		// Query state returned before a response is loaded.
		const { haveItems, isInitialLoading, isReady, items, lastFetched, refetch, totalRows } =
			createList();

		expect(items.value).toEqual([]);
		expect(totalRows.value).toBe(0);
		expect(haveItems.value).toBe(false);
		expect(isInitialLoading.value).toBe(true);
		expect(isReady.value).toBe(false);
		expect(lastFetched.value).toBe(null);
		expect(refetch).toBeTypeOf("function");
	});

	test("Requests and formats list items without parameters", async () => {
		// The API response with one item and a server total.
		const response = { items: [{ id: "record-1" }], itemsTotal: 42 };

		// Query state and the test spies for this list.
		const { format, get, haveItems, isReady, items, lastFetched, refetch, totalRows } = createList({
			response,
		});

		await refetch(true);

		expect(get).toHaveBeenCalledWith("records", undefined);
		expect(format).toHaveBeenCalledWith(response.items[0]);
		expect(items.value).toEqual([{ id: "record-1", derived: {} }]);
		expect(totalRows.value).toBe(42);
		expect(haveItems.value).toBe(true);
		expect(isReady.value).toBe(true);
		expect(lastFetched.value).toBeInstanceOf(Date);
	});

	test("Uses the current parameters for a server list", async () => {
		// The reactive parameters for the server list.
		const parameters = ref({ page: 2 });

		// The API spy and refetch action for this list.
		const { get, refetch } = createList({
			parameters,
			queryOptions: (requestParameters) => ({ key: ["records", "list", requestParameters] }),
			response: { items: [] },
		});

		await refetch(true);

		expect(get).toHaveBeenCalledWith("records", { page: 2 });

		parameters.value = { page: 3 };

		await nextTick();
		await refetch(true);

		expect(get).toHaveBeenLastCalledWith("records", { page: 3 });
	});

	test("Keeps previous items visible while the next page loads", async () => {
		// The page selected by the list caller.
		const parameters = ref({ page: 1 });

		// The query and API spy for the server list.
		const { get, items, refetch } = createList({
			parameters,
			queryOptions: (requestParameters) => ({
				key: ["records", "list", requestParameters],
				placeholderData: (previousData) => previousData,
			}),
			response: { items: [{ id: "page-1" }] },
		});

		await refetch(true);

		expect(items.value).toEqual([{ id: "page-1", derived: {} }]);

		// Resolves the second page request after the first page is checked.
		let resolveNextRequest;

		// The second page request, held open so the first page stays on screen.
		const nextRequest = new Promise((resolve) => {
			resolveNextRequest = resolve;
		});

		get.mockReturnValueOnce(nextRequest);

		parameters.value = { page: 2 };

		await vi.waitFor(() => expect(get).toHaveBeenLastCalledWith("records", { page: 2 }), {
			timeout: 500,
		});

		expect(items.value).toEqual([{ id: "page-1", derived: {} }]);

		resolveNextRequest({ items: [{ id: "page-2" }] });

		await vi.waitFor(() => expect(items.value).toEqual([{ id: "page-2", derived: {} }]), {
			timeout: 500,
		});
	});

	test.each([undefined, {}, { items: null }, { items: {} }, { items: [] }])(
		"Treats a response without items as an empty list: %s",
		async (response) => {
			// Query state returned after the response loads.
			const { haveItems, items, refetch, totalRows } = createList({ response });

			await refetch(true);

			expect(items.value).toEqual([]);
			expect(totalRows.value).toBe(0);
			expect(haveItems.value).toBe(false);
		},
	);

	test("Returns fixture data in mock mode without sending a request", async () => {
		vi.stubEnv("VITE_MOCK_DATA", "true");
		mockCurrentUser.haveUser.value = false;
		mockCurrentUser.error.value = new Error("The user request failed");
		mockCurrentUser.isInitialLoading.value = true;

		// The fixture response returned in mock mode.
		const mockData = { items: [{ id: "fixture" }], itemsTotal: 3 };

		// Query state and the API spy for the mock-mode list.
		const { error, get, isInitialLoading, items, refetch, totalRows } = createList({
			mockData,
		});

		await refetch(true);

		expect(get).not.toHaveBeenCalled();
		expect(mockCurrentUser.refetch).not.toHaveBeenCalled();
		expect(error.value).toBeNull();
		expect(isInitialLoading.value).toBe(false);
		expect(items.value).toEqual([{ id: "fixture", derived: {} }]);
		expect(totalRows.value).toBe(3);
	});

	test.each([
		["site", { site_id: 12 }],
		["site group", { site_group_id: 23 }],
		["organisation", { organisation_id: 34 }],
		["empty", {}],
	])("Sends the %s scope with the list request", async (_type, scope) => {
		mockCurrentUser.scopeParameters.value = scope;

		// The query options, which record the parameters the getter receives.
		const queryOptions = vi.fn((callerParameters) => ({
			key: ["records", "list", callerParameters],
		}));

		// The list API request and the function that loads the list.
		const { get, refetch } = createList({ parameters: { page: 2 }, queryOptions });

		await refetch(true);

		expect(get).toHaveBeenCalledWith("records", { ...scope, page: 2 });
		expect(queryOptions).toHaveBeenCalledWith({ page: 2 });
	});

	test("Lets caller parameters override the user's scope", async () => {
		mockCurrentUser.scopeParameters.value = { site_id: 12 };

		// The list request with an explicit site filter.
		const { get, refetch } = createList({ parameters: { site_id: 99 } });

		await refetch(true);

		expect(get).toHaveBeenCalledWith("records", { site_id: 99 });
	});

	test("Waits for a user before requesting a list", async () => {
		mockCurrentUser.haveUser.value = false;

		// The list API request.
		const { get } = createList({ response: { items: [] } });

		await nextTick();

		expect(get).not.toHaveBeenCalled();

		mockCurrentUser.scopeParameters.value = { site_id: 12 };
		mockCurrentUser.haveUser.value = true;

		await vi.waitFor(() => expect(get).toHaveBeenCalledWith("records", { site_id: 12 }));
	});

	test("Reports loading while the current user loads", () => {
		mockCurrentUser.haveUser.value = false;
		mockCurrentUser.isInitialLoading.value = true;

		// The list state while the signed-in user is still loading.
		const { get, isInitialLoading } = createList();

		expect(isInitialLoading.value).toBe(true);
		expect(get).not.toHaveBeenCalled();

		mockCurrentUser.isInitialLoading.value = false;

		expect(isInitialLoading.value).toBe(false);
	});

	test("Reports the current user error while the list waits for a user", () => {
		mockCurrentUser.haveUser.value = false;

		// The failed current-user request.
		const userError = new Error("User request failed");

		mockCurrentUser.error.value = userError;

		// The list state after the signed-in user request fails.
		const { error, get, isInitialLoading } = createList();

		expect(error.value).toBe(userError);
		expect(isInitialLoading.value).toBe(false);
		expect(get).not.toHaveBeenCalled();
	});

	test("Retries the signed-in user when Refresh runs without a user", async () => {
		mockCurrentUser.haveUser.value = false;

		// The user retry result returned to the Refresh caller.
		const userResult = { status: "success" };

		mockCurrentUser.refetch.mockResolvedValue(userResult);

		// The API spy and refetch action for this list.
		const { get, refetch } = createList();

		await expect(refetch(true)).resolves.toBe(userResult);

		expect(mockCurrentUser.refetch).toHaveBeenCalledWith(true);
		expect(get).not.toHaveBeenCalled();
	});

	test("Loads the list after Refresh recovers the signed-in user", async () => {
		mockCurrentUser.haveUser.value = false;

		// The failed user request before Refresh retries it.
		const userError = new Error("User request failed");

		mockCurrentUser.error.value = userError;
		mockCurrentUser.refetch.mockImplementation(async () => {
			mockCurrentUser.error.value = null;
			mockCurrentUser.haveUser.value = true;
		});

		// The API spy, error and refetch action for this list.
		const { error, get, refetch } = createList({ response: { items: [] } });

		expect(error.value).toBe(userError);

		await refetch(true);
		await vi.waitFor(() => expect(get).toHaveBeenCalledWith("records", undefined));

		expect(error.value).toBe(null);
	});

	test("Rejects with the signed-in user error when its retry fails", async () => {
		mockCurrentUser.haveUser.value = false;

		// The current-user error returned to the Refresh caller.
		const userError = new Error("User request failed");

		mockCurrentUser.refetch.mockRejectedValue(userError);

		// The API spy and refetch action for this list.
		const { get, refetch } = createList();

		await expect(refetch(true)).rejects.toBe(userError);

		expect(get).not.toHaveBeenCalled();
	});

	test.each(["false", "TRUE", "1", ""])(
		"Waits for a user when mock data is %s",
		async (mockMode) => {
			vi.stubEnv("VITE_MOCK_DATA", mockMode);
			mockCurrentUser.haveUser.value = false;

			// The list API request while mock data is switched off.
			const { get } = createList();

			await nextTick();

			expect(get).not.toHaveBeenCalled();
		},
	);

	test("Runs a mock-data list without a user or scope", async () => {
		vi.stubEnv("VITE_MOCK_DATA", "true");
		mockCurrentUser.haveUser.value = false;

		// The list API request and the formatted fixture items.
		const { get, items } = createList({ mockData: { items: [{ id: "fixture" }] } });

		await vi.waitFor(() => expect(items.value).toEqual([{ id: "fixture", derived: {} }]));

		expect(get).not.toHaveBeenCalled();
	});

	test("Respects a caller's disabled option in mock-data mode", async () => {
		vi.stubEnv("VITE_MOCK_DATA", "true");
		mockCurrentUser.haveUser.value = false;

		// The fixture list stays unloaded while the caller disables the query.
		const { format, items } = createList({
			mockData: { items: [{ id: "fixture" }] },
			queryOptions: { enabled: false, key: ["records", "list"] },
		});

		await nextTick();
		await flushPromises();

		expect(items.value).toEqual([]);
		expect(format).not.toHaveBeenCalled();
	});

	test("Rejects with the request error when mock mode is disabled", async () => {
		// Query state and the API spy for the failing list.
		const { get, isReady, items, lastFetched, refetch } = createList();

		get.mockRejectedValue(new Error("Request failed"));

		await expect(refetch(true)).rejects.toThrow("Request failed");

		expect(items.value).toEqual([]);
		expect(isReady.value).toBe(false);
		expect(lastFetched.value).toBe(null);
	});
});
