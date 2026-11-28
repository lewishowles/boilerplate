import { PUSH_SUBSCRIPTION_STATUSES } from "@/composables/push-notifications";
import { createMount } from "@lewishowles/testing/vue";
import { flushPromises } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test";
import { ref } from "vue";

import PushNotifications from "./push-notifications.vue";

// The device check started by the page.
const mockCheck = vi.hoisted(() => vi.fn());
// The enable action exposed to the page.
const mockEnable = vi.hoisted(() => vi.fn());
// The error shown when a device check or request fails.
const mockErrorMessage = ref(null);
// Whether the first check has completed.
const mockHasChecked = ref(true);
// The subscription state shown by the page.
const mockStatus = ref(PUSH_SUBSCRIPTION_STATUSES.UNSUBSCRIBED);

vi.mock("@/composables/push-notifications", async (importOriginal) => ({
	...(await importOriginal()),
	useNotificationSubscription: () => ({
		check: mockCheck,
		enable: mockEnable,
		errorMessage: mockErrorMessage,
		hasChecked: mockHasChecked,
		status: mockStatus,
	}),
}));

// Mounts the page with stand-in alerts that keep their text and props.
const mount = createMount(PushNotifications, {
	stubs: [{ AlertMessage: { slots: ["title", "default"], props: ["live", "titleTag", "type"] } }],
});

describe("push-notifications", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockStatus.value = PUSH_SUBSCRIPTION_STATUSES.UNSUBSCRIBED;
		mockHasChecked.value = true;
		mockErrorMessage.value = null;
		window.matchMedia = vi.fn(() => ({ matches: false }));
		vi.spyOn(navigator, "platform", "get").mockReturnValue("Linux");
	});

	afterEach(() => {
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
	});

	describe("Initialisation", () => {
		test("Checks for an existing device subscription once when opened", () => {
			mount();

			expect(mockCheck).toHaveBeenCalledOnce();
		});
	});

	describe("Device states", () => {
		test("Shows progress while checking this device", () => {
			mockHasChecked.value = false;

			// The page while the first device check is running.
			const wrapper = mount();

			expect(wrapper.find('[data-test="push-notifications.checking"]').exists()).toBe(true);
			expect(wrapper.find('[data-test="push-notifications.enable"]').exists()).toBe(false);
		});

		test("Offers Enable when this device is unsubscribed", () => {
			// The page for a device without a subscription.
			const wrapper = mount();

			expect(wrapper.find('[data-test="push-notifications.enable"]').exists()).toBe(true);
		});

		test("Shows an existing subscription without offering Enable", () => {
			mockStatus.value = PUSH_SUBSCRIPTION_STATUSES.SUBSCRIBED;

			// The page for a device that is already subscribed.
			const wrapper = mount();

			expect(wrapper.find('[data-test="push-notifications.subscribed"]').text()).toContain(
				"Notifications are enabled for this device.",
			);
			expect(wrapper.findComponent({ name: "AlertMessage" }).props()).toMatchObject({
				live: false,
				titleTag: "h2",
				type: "success",
			});
			expect(wrapper.find('[data-test="push-notifications.enable"]').exists()).toBe(false);
		});

		test("Explains how to unblock notification permission", () => {
			mockStatus.value = PUSH_SUBSCRIPTION_STATUSES.PERMISSION_REQUIRED;

			// The page for a device whose browser blocks notifications.
			const wrapper = mount();

			expect(wrapper.find('[data-test="push-notifications.permission-required"]').text()).toContain(
				"Allow notifications for this site in your browser settings, then reload this page.",
			);
			expect(wrapper.findComponent({ name: "AlertMessage" }).props()).toMatchObject({
				live: false,
				titleTag: "h2",
				type: "error",
			});
			expect(wrapper.find('[data-test="push-notifications.enable"]').exists()).toBe(false);
		});

		test("Explains when this device cannot receive notifications", () => {
			mockStatus.value = PUSH_SUBSCRIPTION_STATUSES.UNSUPPORTED;

			// The page for a device that cannot receive notifications.
			const wrapper = mount();

			expect(wrapper.find('[data-test="push-notifications.unsupported"]').text()).toContain(
				"Notifications are not supported on this device.",
			);
			expect(wrapper.findComponent({ name: "AlertMessage" }).props()).toMatchObject({
				live: false,
				titleTag: "h2",
				type: "muted",
			});
			expect(wrapper.find('[data-test="push-notifications.enable"]').exists()).toBe(false);
		});

		test("Keeps Enable available after an error", () => {
			mockStatus.value = PUSH_SUBSCRIPTION_STATUSES.ERROR;
			mockErrorMessage.value = "This device's notification status could not be checked.";

			// The page after a failed device check.
			const wrapper = mount();

			expect(wrapper.find('[data-test="push-notifications.error"]').text()).toContain(
				"This device's notification status could not be checked.",
			);
			expect(wrapper.findComponent({ name: "AlertMessage" }).props()).toMatchObject({
				live: false,
				titleTag: "h2",
				type: "error",
			});
			expect(wrapper.find('[data-test="push-notifications.enable"]').exists()).toBe(true);
		});
	});

	describe("Home Screen guidance", () => {
		test("Guides iPhone users before offering Enable", async () => {
			vi.spyOn(navigator, "userAgent", "get").mockReturnValue("iPhone");
			vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Manifest unavailable")));

			// The page on an iPhone browser when the manifest fails to load.
			const wrapper = mount();

			await flushPromises();

			expect(
				wrapper.find('[data-test="push-notifications.home-screen-guidance"]').text(),
			).toContain('then "Add to Home Screen".');
			expect(wrapper.find('[data-test="push-notifications.app-icon"]').attributes("alt")).toBe(
				"App home screen icon",
			);
			expect(wrapper.find('[data-test="push-notifications.enable"]').exists()).toBe(false);
		});

		test("Shows the app name beneath the icon and outside the announced area", async () => {
			vi.spyOn(navigator, "userAgent", "get").mockReturnValue("iPhone");
			vi.stubGlobal(
				"fetch",
				vi.fn().mockResolvedValue({ json: async () => ({ short_name: "Example App" }) }),
			);

			// The page on an iPhone browser once the manifest loads.
			const wrapper = mount();

			await flushPromises();

			expect(wrapper.find('[data-test="push-notifications.app-icon"]').attributes("alt")).toBe(
				"Example App home screen icon",
			);
			expect(wrapper.text()).toContain("Example App");
			expect(
				wrapper.find('[data-test="push-notifications.app-icon"]').element.closest("[aria-live]"),
			).toBeNull();
		});

		test("Guides iPads that report themselves as Macs", () => {
			vi.spyOn(navigator, "userAgent", "get").mockReturnValue("Macintosh");
			vi.spyOn(navigator, "platform", "get").mockReturnValue("MacIntel");
			vi.spyOn(navigator, "maxTouchPoints", "get").mockReturnValue(5);
			vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Manifest unavailable")));

			// The page on an iPad that reports itself as a Mac.
			const wrapper = mount();

			expect(wrapper.find('[data-test="push-notifications.home-screen-guidance"]').exists()).toBe(
				true,
			);
			expect(wrapper.find('[data-test="push-notifications.enable"]').exists()).toBe(false);
		});

		test("Offers Enable from an installed iPhone app", () => {
			vi.spyOn(navigator, "userAgent", "get").mockReturnValue("iPhone");
			window.matchMedia = vi.fn(() => ({ matches: true }));

			// The page opened from the iPhone home screen.
			const wrapper = mount();

			expect(wrapper.find('[data-test="push-notifications.home-screen-guidance"]').exists()).toBe(
				false,
			);
			expect(wrapper.find('[data-test="push-notifications.enable"]').exists()).toBe(true);
		});
	});

	describe("Enable", () => {
		test("Prevents a second request while Enable is running", async () => {
			// Lets the test finish the Enable request after the second tap.
			let finishEnable;

			mockEnable.mockReturnValue(
				new Promise((resolve) => {
					finishEnable = resolve;
				}),
			);

			// The page for a device without a subscription.
			const wrapper = mount();
			// The Enable button, tapped across the whole request.
			const button = wrapper.find('[data-test="push-notifications.enable"]');

			await button.trigger("click");
			await button.trigger("click");

			expect(mockEnable).toHaveBeenCalledOnce();

			finishEnable();
			await flushPromises();

			await button.trigger("click");

			expect(mockEnable).toHaveBeenCalledTimes(2);
		});
	});
});
