import { setupConsole } from "@lewishowles/testing/vitest";
import { createDeepMount } from "@lewishowles/testing/vue";
import { PiniaColada } from "@pinia/colada";
import { flushPromises } from "@vue/test-utils";
import { createPinia } from "pinia";
import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test";

import {{ MOCK_API_NAME }} from "{{ MOCK_API_IMPORT }}";

import DetailsPage from "./[{{ ID_NAME }}].vue";
import {{ SINGULAR_NAME | pascal }}Form from "@/components/{{ NAME | kebab }}/{{ SINGULAR_NAME | kebab }}-form/{{ SINGULAR_NAME | kebab }}-form.vue";

// Supplies the record ID the page loads and saves.
// Leaves the route trail empty for the breadcrumbs.
const mockRoute = vi.hoisted(() => ({ matched: [], params: { {{ ID_NAME }}: "item-123" } }));

vi.mock("vue-router", async (importOriginal) => ({
	...(await importOriginal()),
	useRoute: () => mockRoute,
}));

// Keeps the record query and update action real.
// Replaces only the API client they call.
vi.mock("{{ API_IMPORT }}", async () => (await import("@lewishowles/testing/vue")).mockApiModule);

// Mount the page with its form so its submit event reaches the save handler.
const mount = createDeepMount(DetailsPage);

/**
 * Mount the page with the query plugins used by its record actions.
 *
 * @returns  {object}
 *     The mounted edit page.
 */
function mountPage() {
	return mount({
		global: { plugins: [createPinia(), PiniaColada] },
	});
}

describe("{{ NAME | kebab }} edit page", () => {
	setupConsole();

	beforeEach(() => {
		vi.clearAllMocks();
		vi.stubEnv("VITE_MOCK_DATA", "false");
	});

	afterEach(() => {
		vi.unstubAllEnvs();
	});

	test("Loads the record named by the route ID", async () => {
		{{ MOCK_API_NAME }}.get.mockResolvedValue({ {{ ID_NAME }}: "item-123", name: "Loaded example" });

		const wrapper = mountPage();

		await flushPromises();

		expect({{ MOCK_API_NAME }}.get).toHaveBeenCalledWith("{{ ENDPOINT }}/item-123");
		expect(wrapper.get('[data-test="form-input"] input').element.value).toBe("Loaded example");
	});

	test("Saves the route ID and name without other loaded values", async () => {
		{{ MOCK_API_NAME }}.get.mockResolvedValue({
			{{ ID_NAME }}: "item-123",
			name: "Loaded example",
			category: "Loaded only",
		});

		{{ MOCK_API_NAME }}.patch.mockResolvedValue({ {{ ID_NAME }}: "item-123" });

		const wrapper = mountPage();

		await flushPromises();
		await wrapper.get('[data-test="form-input"] input').setValue("Updated example");
		await wrapper.get("form").trigger("submit");
		await flushPromises();

		expect({{ MOCK_API_NAME }}.patch).toHaveBeenCalledWith("{{ ENDPOINT }}/item-123", {
			name: "Updated example",
		});

		expect(wrapper.getComponent({{ SINGULAR_NAME | pascal }}Form).props("status")).toEqual({
			message: "{{ SINGULAR_NAME | sentence }} saved.",
			type: "success",
		});
	});

	test("Shows an error when saving fails", async () => {
		{{ MOCK_API_NAME }}.get.mockResolvedValue({ {{ ID_NAME }}: "item-123", name: "Loaded example" });
		{{ MOCK_API_NAME }}.patch.mockRejectedValue(new Error("Update failed"));

		const wrapper = mountPage();

		await flushPromises();
		await wrapper.get('[data-test="form-input"] input').setValue("Updated example");
		await wrapper.get("form").trigger("submit");
		await flushPromises();

		expect(wrapper.getComponent({{ SINGULAR_NAME | pascal }}Form).props("status")).toEqual({
			message: "Unable to save this {{ SINGULAR_NAME | words }}. Try again.",
			type: "error",
		});
	});
});
