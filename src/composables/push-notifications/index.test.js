import {
	PUSH_SUBSCRIPTION_STATUSES,
	useNotificationSubscription,
	useResendPushSubscription,
} from ".";
import { afterEach, beforeEach, describe, expect, test, vi } from "vite-plus/test";

// Server action that saves a browser subscription.
const mockCreatePushSubscription = vi.hoisted(() => vi.fn());
// Browser method that reads an existing subscription.
const mockGetSubscription = vi.hoisted(() => vi.fn());
// Browser method that finds this app's worker registration.
const mockGetRegistration = vi.hoisted(() => vi.fn());
// Browser method that asks the user for notification permission.
const mockRequestPermission = vi.hoisted(() => vi.fn());
// Browser method that creates a push subscription.
const mockSubscribe = vi.hoisted(() => vi.fn());

vi.mock("@/queries/push-subscriptions", () => ({
	usePushSubscriptionActions: () => ({
		createPushSubscription: mockCreatePushSubscription,
	}),
}));

// Browser subscription returned by the mocked push manager.
const rawSubscription = {
	toJSON: () => ({
		endpoint: "https://push.example.com/abc",
		expirationTime: null,
		keys: { auth: "auth-key", p256dh: "p256dh-key" },
	}),
};

beforeEach(() => {
	vi.clearAllMocks();
	mockGetSubscription.mockReset();
	mockGetRegistration.mockReset();
	mockRequestPermission.mockReset();
	mockSubscribe.mockReset();
	mockCreatePushSubscription.mockReset();

	// The same worker supports checking an existing subscription and enabling
	// one.
	const registration = {
		pushManager: {
			getSubscription: mockGetSubscription,
			subscribe: mockSubscribe,
		},
	};

	mockGetRegistration.mockResolvedValue(registration);

	vi.stubGlobal("navigator", {
		serviceWorker: {
			getRegistration: mockGetRegistration,
			ready: Promise.resolve(registration),
		},
		userAgent: "test-agent",
	});

	vi.stubGlobal("Notification", {
		permission: "granted",
		requestPermission: mockRequestPermission,
	});

	vi.stubGlobal("PushManager", class {});

	vi.stubEnv("VITE_VAPID_PUBLIC_KEY", "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA");
});

afterEach(() => {
	vi.unstubAllGlobals();
	vi.unstubAllEnvs();
});

describe("useNotificationSubscription", () => {
	describe("Initialisation", () => {
		test("Starts as unsubscribed when push notifications are supported", () => {
			const { status, hasChecked, errorMessage } = useNotificationSubscription();

			expect(status.value).toBe(PUSH_SUBSCRIPTION_STATUSES.UNSUBSCRIBED);
			expect(hasChecked.value).toBe(false);
			expect(errorMessage.value).toBeNull();
		});

		test("Starts as unsupported when the browser lacks the required APIs", () => {
			vi.stubGlobal("navigator", { userAgent: "test-agent" });

			const { status } = useNotificationSubscription();

			expect(status.value).toBe(PUSH_SUBSCRIPTION_STATUSES.UNSUPPORTED);
		});
	});

	describe("check", () => {
		test("Sets status to unsupported when the browser lacks the required APIs", async () => {
			vi.stubGlobal("navigator", { userAgent: "test-agent" });

			const { status, check, hasChecked } = useNotificationSubscription();

			await expect(check()).resolves.toBeNull();

			expect(status.value).toBe(PUSH_SUBSCRIPTION_STATUSES.UNSUPPORTED);
			expect(hasChecked.value).toBe(true);
		});

		test("Sets status to unsupported without checking the worker when the VAPID public key is empty", async () => {
			vi.stubEnv("VITE_VAPID_PUBLIC_KEY", "");

			const { status, check, hasChecked } = useNotificationSubscription();

			await expect(check()).resolves.toBeNull();

			expect(status.value).toBe(PUSH_SUBSCRIPTION_STATUSES.UNSUPPORTED);
			expect(hasChecked.value).toBe(true);
			expect(mockGetRegistration).not.toHaveBeenCalled();
		});

		test("Sets status to unsubscribed when no existing subscription is found", async () => {
			mockGetSubscription.mockResolvedValue(null);

			const { status, check } = useNotificationSubscription();

			await check();

			expect(status.value).toBe(PUSH_SUBSCRIPTION_STATUSES.UNSUBSCRIBED);
		});

		test("Sets status to subscribed when an existing subscription is found", async () => {
			mockGetSubscription.mockResolvedValue(rawSubscription);

			const { status, check } = useNotificationSubscription();

			await check();

			expect(status.value).toBe(PUSH_SUBSCRIPTION_STATUSES.SUBSCRIBED);
		});

		test("Sets status to permission required when notifications have been denied", async () => {
			mockGetSubscription.mockResolvedValue(null);
			vi.stubGlobal("Notification", {
				permission: "denied",
				requestPermission: mockRequestPermission,
			});

			const { status, check, hasChecked } = useNotificationSubscription();

			await check();

			expect(status.value).toBe(PUSH_SUBSCRIPTION_STATUSES.PERMISSION_REQUIRED);
			expect(hasChecked.value).toBe(true);
		});

		test("Sets an error and finishes checking when reading the subscription fails", async () => {
			mockGetSubscription.mockRejectedValue(new Error("Unavailable"));

			const { status, check, hasChecked, errorMessage } = useNotificationSubscription();

			await check();

			expect(status.value).toBe(PUSH_SUBSCRIPTION_STATUSES.ERROR);
			expect(hasChecked.value).toBe(true);
			expect(errorMessage.value).toBe("This device's notification status could not be checked.");
		});

		test("Sets an error and finishes checking when no service worker is registered", async () => {
			mockGetRegistration.mockResolvedValue(undefined);

			const { status, check, hasChecked, errorMessage } = useNotificationSubscription();

			await expect(check()).resolves.toBeNull();

			expect(status.value).toBe(PUSH_SUBSCRIPTION_STATUSES.ERROR);
			expect(hasChecked.value).toBe(true);
			expect(errorMessage.value).toBe("This device's notification status could not be checked.");
		});

		test("Sets an error and finishes checking when finding the service worker fails", async () => {
			mockGetRegistration.mockRejectedValue(new Error("Registration unavailable"));

			const { status, check, hasChecked } = useNotificationSubscription();

			await expect(check()).resolves.toBeNull();

			expect(status.value).toBe(PUSH_SUBSCRIPTION_STATUSES.ERROR);
			expect(hasChecked.value).toBe(true);
		});

		test("Does not register anything with the server", async () => {
			mockGetSubscription.mockResolvedValue(rawSubscription);

			const { check } = useNotificationSubscription();

			await check();

			expect(mockCreatePushSubscription).not.toHaveBeenCalled();
		});

		test("Does not prompt for permission or create a new subscription", async () => {
			mockGetSubscription.mockResolvedValue(null);

			const { check } = useNotificationSubscription();

			await check();

			expect(mockRequestPermission).not.toHaveBeenCalled();
			expect(mockSubscribe).not.toHaveBeenCalled();
		});
	});

	describe("enable", () => {
		test("Sets status to unsupported without prompting when the browser does not support push notifications", async () => {
			vi.stubGlobal("navigator", { userAgent: "test-agent" });

			const { status, enable } = useNotificationSubscription();

			await enable();

			expect(status.value).toBe(PUSH_SUBSCRIPTION_STATUSES.UNSUPPORTED);
			expect(mockRequestPermission).not.toHaveBeenCalled();
		});

		test("Shows permission required when the user denies notifications", async () => {
			mockRequestPermission.mockResolvedValue("denied");

			const { status, enable } = useNotificationSubscription();

			await enable();

			expect(status.value).toBe(PUSH_SUBSCRIPTION_STATUSES.PERMISSION_REQUIRED);
			expect(mockSubscribe).not.toHaveBeenCalled();
		});

		test("Keeps the device unsubscribed when the permission prompt is dismissed", async () => {
			mockRequestPermission.mockResolvedValue("default");

			const { status, enable } = useNotificationSubscription();

			await enable();

			expect(status.value).toBe(PUSH_SUBSCRIPTION_STATUSES.UNSUBSCRIBED);
			expect(mockSubscribe).not.toHaveBeenCalled();
		});

		test("Shows an error when requesting permission fails", async () => {
			mockRequestPermission.mockRejectedValue(new Error("Permission unavailable"));

			const { status, errorMessage, enable } = useNotificationSubscription();

			await expect(enable()).resolves.toBeUndefined();

			expect(status.value).toBe(PUSH_SUBSCRIPTION_STATUSES.ERROR);
			expect(errorMessage.value).toBe("Notification permission could not be requested.");
			expect(mockSubscribe).not.toHaveBeenCalled();
		});

		test("Subscribes and registers the new subscription with the server", async () => {
			mockRequestPermission.mockResolvedValue("granted");
			mockSubscribe.mockResolvedValue(rawSubscription);
			mockCreatePushSubscription.mockResolvedValue({});

			const { status, enable } = useNotificationSubscription();

			await enable();

			expect(mockSubscribe).toHaveBeenCalledWith({
				applicationServerKey: new Uint8Array(32),
				userVisibleOnly: true,
			});
			expect(mockCreatePushSubscription).toHaveBeenCalledWith({
				permission: "granted",
				ua_string: "test-agent",
				subscription: rawSubscription.toJSON(),
			});
			expect(status.value).toBe(PUSH_SUBSCRIPTION_STATUSES.SUBSCRIBED);
		});

		test("Converts a URL-safe VAPID key to bytes", async () => {
			vi.stubEnv("VITE_VAPID_PUBLIC_KEY", "-___");
			mockRequestPermission.mockResolvedValue("granted");
			mockSubscribe.mockResolvedValue(rawSubscription);
			mockCreatePushSubscription.mockResolvedValue({});

			const { enable } = useNotificationSubscription();

			await enable();

			expect(mockSubscribe).toHaveBeenCalledWith({
				applicationServerKey: new Uint8Array([251, 255, 255]),
				userVisibleOnly: true,
			});
		});

		test("Shows an error when no service worker is registered", async () => {
			mockRequestPermission.mockResolvedValue("granted");
			mockGetRegistration.mockResolvedValue(undefined);

			const { status, errorMessage, enable } = useNotificationSubscription();

			await expect(enable()).resolves.toBeUndefined();

			expect(status.value).toBe(PUSH_SUBSCRIPTION_STATUSES.ERROR);
			expect(errorMessage.value).toBe(
				"Push notifications could not be enabled: No service worker registration",
			);
			expect(mockSubscribe).not.toHaveBeenCalled();
		});

		test("Shows an error when finding the service worker fails", async () => {
			mockRequestPermission.mockResolvedValue("granted");
			mockGetRegistration.mockRejectedValue(new Error("Registration unavailable"));

			const { status, enable } = useNotificationSubscription();

			await expect(enable()).resolves.toBeUndefined();

			expect(status.value).toBe(PUSH_SUBSCRIPTION_STATUSES.ERROR);
			expect(mockSubscribe).not.toHaveBeenCalled();
		});

		test("Sets status to unsupported without prompting when the VAPID public key is empty", async () => {
			vi.stubEnv("VITE_VAPID_PUBLIC_KEY", "");

			const { status, enable } = useNotificationSubscription();

			await enable();

			expect(status.value).toBe(PUSH_SUBSCRIPTION_STATUSES.UNSUPPORTED);
			expect(mockRequestPermission).not.toHaveBeenCalled();
			expect(mockSubscribe).not.toHaveBeenCalled();
		});

		test("Shows an error when registering the subscription with the server fails", async () => {
			mockRequestPermission.mockResolvedValue("granted");
			mockSubscribe.mockResolvedValue(rawSubscription);
			mockCreatePushSubscription.mockRejectedValue(new Error("Request failed"));

			const { status, errorMessage, enable } = useNotificationSubscription();

			await enable();

			expect(status.value).toBe(PUSH_SUBSCRIPTION_STATUSES.ERROR);
			expect(errorMessage.value).toBe("Push notifications could not be enabled: Request failed");
		});

		test("Shows an error when subscribing fails", async () => {
			mockRequestPermission.mockResolvedValue("granted");
			mockSubscribe.mockRejectedValue(new Error("Subscription failed"));

			const { status, errorMessage, enable } = useNotificationSubscription();

			await enable();

			expect(status.value).toBe(PUSH_SUBSCRIPTION_STATUSES.ERROR);
			expect(errorMessage.value).toBe(
				"Push notifications could not be enabled: Subscription failed",
			);
		});

		test("Falls back to a general error when the failure has no message", async () => {
			mockRequestPermission.mockResolvedValue("granted");
			mockSubscribe.mockRejectedValue("failed");

			const { status, errorMessage, enable } = useNotificationSubscription();

			await enable();

			expect(status.value).toBe(PUSH_SUBSCRIPTION_STATUSES.ERROR);
			expect(errorMessage.value).toBe("Push notifications could not be enabled. Please try again.");
		});
	});
});

describe("useResendPushSubscription", () => {
	test("Sends an existing subscription with the same payload as Enable", async () => {
		mockGetSubscription.mockResolvedValue(rawSubscription);
		mockCreatePushSubscription.mockResolvedValue({});

		await useResendPushSubscription()();

		expect(mockCreatePushSubscription).toHaveBeenCalledWith({
			permission: "granted",
			ua_string: "test-agent",
			subscription: rawSubscription.toJSON(),
		});
		expect(mockRequestPermission).not.toHaveBeenCalled();
		expect(mockSubscribe).not.toHaveBeenCalled();
	});

	test("Does not send anything when the browser has no subscription", async () => {
		mockGetSubscription.mockResolvedValue(null);

		await useResendPushSubscription()();

		expect(mockCreatePushSubscription).not.toHaveBeenCalled();
	});

	test("Does not check the worker when push is unsupported", async () => {
		vi.stubGlobal("navigator", { userAgent: "test-agent" });

		await useResendPushSubscription()();

		expect(mockGetRegistration).not.toHaveBeenCalled();
		expect(mockCreatePushSubscription).not.toHaveBeenCalled();
	});

	test("Does not check the worker when the VAPID public key is empty", async () => {
		vi.stubEnv("VITE_VAPID_PUBLIC_KEY", "");

		await useResendPushSubscription()();

		expect(mockGetRegistration).not.toHaveBeenCalled();
		expect(mockCreatePushSubscription).not.toHaveBeenCalled();
	});

	test("Does not send anything when no worker is registered", async () => {
		mockGetRegistration.mockResolvedValue(undefined);

		await useResendPushSubscription()();

		expect(mockGetSubscription).not.toHaveBeenCalled();
		expect(mockCreatePushSubscription).not.toHaveBeenCalled();
	});

	test("Finishes quietly when the subscription request fails", async () => {
		mockGetSubscription.mockResolvedValue(rawSubscription);
		mockCreatePushSubscription.mockRejectedValue(new Error("Request failed"));

		await expect(useResendPushSubscription()()).resolves.toBeUndefined();

		expect(mockCreatePushSubscription).toHaveBeenCalledOnce();
	});

	test("Finishes quietly when reading the worker fails", async () => {
		mockGetRegistration.mockRejectedValue(new Error("Registration unavailable"));

		await expect(useResendPushSubscription()()).resolves.toBeUndefined();

		expect(mockCreatePushSubscription).not.toHaveBeenCalled();
	});
});
