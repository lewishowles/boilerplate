import { createMount } from "@lewishowles/testing/vue";
import { flushPromises } from "@vue/test-utils";
import { beforeEach, describe, expect, test, vi } from "vite-plus/test";

import AppLayout from "./(app).vue";

// The action that re-sends this browser's push subscription.
const mockResendPushSubscription = vi.hoisted(() => vi.fn());
// The router hook the layout uses to move focus after navigation.
const mockAfterEach = vi.hoisted(() => vi.fn());

vi.mock("@/composables/push-notifications", () => ({
	useResendPushSubscription: () => mockResendPushSubscription,
}));

vi.mock("vue-router", async (importOriginal) => ({
	...(await importOriginal()),
	useRouter: () => ({ afterEach: mockAfterEach }),
}));

// Mounts the signed-in layout.
const mount = createMount(AppLayout);

describe("(app)", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockResendPushSubscription.mockResolvedValue(undefined);
		mockAfterEach.mockReturnValue(vi.fn());
	});

	test("Starts one push re-send each time the signed-in layout mounts", () => {
		mount();

		expect(mockResendPushSubscription).toHaveBeenCalledOnce();

		mount();

		expect(mockResendPushSubscription).toHaveBeenCalledTimes(2);
	});

	test("Renders the signed-in layout when the push re-send fails", async () => {
		mockResendPushSubscription.mockRejectedValueOnce(new Error("Push request failed"));

		// The layout after its push request fails.
		const wrapper = mount();

		await flushPromises();

		expect(wrapper.find('[data-test="app.main"]').exists()).toBe(true);
	});

	test("Renders the signed-in layout while the push re-send is pending", () => {
		mockResendPushSubscription.mockReturnValueOnce(new Promise(() => {}));

		// The layout before its push request finishes.
		const wrapper = mount();

		expect(wrapper.find('[data-test="app.main"]').exists()).toBe(true);
	});
});
