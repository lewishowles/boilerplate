import { setupConsole } from "@lewishowles/testing/vitest";
import { createDeepMount } from "@lewishowles/testing/vue";
import { PiniaColada } from "@pinia/colada";
import { flushPromises } from "@vue/test-utils";
import { createPinia } from "pinia";
import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test";

import {{ MOCK_API_NAME }} from "{{ MOCK_API_IMPORT }}";

import CreatePage from "./create.vue";
import {{ SINGULAR_NAME | pascal }}Form from "@/components/{{ NAME | kebab }}/{{ SINGULAR_NAME | kebab }}-form/{{ SINGULAR_NAME | kebab }}-form.vue";

// Records where the page navigates after a save.
const mockRouter = vi.hoisted(() => ({ push: vi.fn() }));
// Gives the breadcrumbs in the page title an empty route to read.
const mockRoute = vi.hoisted(() => ({ matched: [] }));
// Records the flash messages the page sends.
const mockSendMessage = vi.hoisted(() => vi.fn());

vi.mock("vue-router", async (importOriginal) => ({
	...(await importOriginal()),
	useRoute: () => mockRoute,
	useRouter: () => mockRouter,
}));

vi.mock("@lewishowles/components/composables", async (importOriginal) => ({
	...(await importOriginal()),
	useFlashMessages: () => ({ sendMessage: mockSendMessage }),
}));

// Keep the create action real while replacing its API client.
vi.mock("{{ API_IMPORT }}", async () => (await import("@lewishowles/testing/vue")).mockApiModule);

// Mount the page with its form so its submit event reaches the save handler.
const mount = createDeepMount(CreatePage);

/**
 * Mount the page with the query plugins used by its create action.
 *
 * @returns  {object}
 *     The mounted create page.
 */
function mountPage() {
	return mount({
		global: { plugins: [createPinia(), PiniaColada] },
	});
}

describe("{{ NAME | kebab }} create page", () => {
	setupConsole();

	beforeEach(() => {
		vi.clearAllMocks();
		vi.stubEnv("VITE_MOCK_DATA", "false");
	});

	afterEach(() => {
		vi.unstubAllEnvs();
	});

	test("Shows success and opens the created record", async () => {
		{{ MOCK_API_NAME }}.post.mockResolvedValue({ {{ ID_NAME }}: "item-123" });

		const wrapper = mountPage();

		await wrapper.get('[data-test="form-input"] input').setValue("Example");
		await wrapper.get("form").trigger("submit");
		await flushPromises();

		expect(mockSendMessage).toHaveBeenCalledWith({
			message: "{{ SINGULAR_NAME | sentence }} added successfully",
			type: "success",
		});

		expect(mockRouter.push).toHaveBeenCalledWith({
			name: "{{ NAME | kebab }}-edit",
			params: { {{ ID_NAME }}: "item-123" },
		});

		expect(wrapper.getComponent({{ SINGULAR_NAME | pascal }}Form).props("status")).toEqual({
			message: "{{ SINGULAR_NAME | sentence }} added.",
			type: "success",
		});
	});

	test("Shows an error without opening a record when creation fails", async () => {
		{{ MOCK_API_NAME }}.post.mockRejectedValue(new Error("Create failed"));

		const wrapper = mountPage();

		await wrapper.get('[data-test="form-input"] input').setValue("Example");
		await wrapper.get("form").trigger("submit");
		await flushPromises();

		expect(wrapper.getComponent({{ SINGULAR_NAME | pascal }}Form).props("status")).toEqual({
			message: "Unable to add this {{ SINGULAR_NAME | words }}. Try again.",
			type: "error",
		});

		expect(mockRouter.push).not.toHaveBeenCalled();
		expect(mockSendMessage).not.toHaveBeenCalled();
	});

	test("Shows success and opens the sample record returned by a sample create", async () => {
		vi.stubEnv("VITE_MOCK_DATA", "true");

		const wrapper = mountPage();

		await wrapper.get('[data-test="form-input"] input').setValue("Example");
		await wrapper.get("form").trigger("submit");
		await flushPromises();

		expect({{ MOCK_API_NAME }}.post).not.toHaveBeenCalled();

		expect(mockSendMessage).toHaveBeenCalledWith({
			message: "{{ SINGULAR_NAME | sentence }} added successfully",
			type: "success",
		});

		expect(mockRouter.push).toHaveBeenCalledWith({
			name: "{{ NAME | kebab }}-edit",
			params: { {{ ID_NAME }}: 1 },
		});
	});
});
