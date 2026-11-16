import { usePushSubscriptionActions } from "@/queries/push-subscriptions";
import { ref } from "vue";

// The states this device can be in for push notifications. The values are
// readable labels a page can show.
export const PUSH_SUBSCRIPTION_STATUSES = {
	UNSUPPORTED: "Unsupported",
	PERMISSION_REQUIRED: "Permission required",
	UNSUBSCRIBED: "Unsubscribed",
	SUBSCRIBED: "Subscribed",
	ERROR: "Error",
};

/**
 * Track whether this device receives push notifications and let the user turn
 * them on. Turning them on also saves the device to the user's account.
 *
 * @returns  {object}
 *     The current state and actions for this device.
 */
export function useNotificationSubscription() {
	// Action that sends a browser subscription to the server.
	const { createPushSubscription } = usePushSubscriptionActions();

	// Where this device stands with push notifications.
	// It starts as unsupported or unsubscribed until
	// check() reads the real state.
	const status = ref(
		isPushSupported()
			? PUSH_SUBSCRIPTION_STATUSES.UNSUBSCRIBED
			: PUSH_SUBSCRIPTION_STATUSES.UNSUPPORTED,
	);

	// Whether the first status check has finished, so a page can stop showing
	// its loading state.
	const hasChecked = ref(false);
	// The message explaining the last failure, shown with the error state.
	const errorMessage = ref(null);

	/**
	 * Read this device's existing push subscription and set the status from it.
	 * It never rejects; a failed check sets the error state instead. A browser
	 * subscription counts as subscribed even if saving it to the server failed.
	 *
	 * @returns  {Promise<PushSubscription|null>}
	 *     The existing subscription, or null if there is none or the check
	 *     fails.
	 */
	async function check() {
		if (!isPushSupported()) {
			status.value = PUSH_SUBSCRIPTION_STATUSES.UNSUPPORTED;

			hasChecked.value = true;

			return null;
		}

		try {
			// Worker registration for this app.
			const registration = await navigator.serviceWorker.getRegistration();

			if (!registration) {
				status.value = PUSH_SUBSCRIPTION_STATUSES.ERROR;
				errorMessage.value = "This device's notification status could not be checked.";

				return null;
			}

			// Subscription already stored by this browser, if any.
			const subscription = await registration.pushManager.getSubscription();

			errorMessage.value = null;

			status.value = subscription
				? PUSH_SUBSCRIPTION_STATUSES.SUBSCRIBED
				: getStatusWithoutSubscription(Notification.permission);

			return subscription;
		} catch {
			status.value = PUSH_SUBSCRIPTION_STATUSES.ERROR;
			errorMessage.value = "This device's notification status could not be checked.";

			return null;
		} finally {
			hasChecked.value = true;
		}
	}

	/**
	 * Ask for notification permission, subscribe this device and save the
	 * subscription to the user's account. Call it from a button press, because
	 * browsers only show the permission prompt in response to a user action.
	 */
	async function enable() {
		if (!isPushSupported()) {
			status.value = PUSH_SUBSCRIPTION_STATUSES.UNSUPPORTED;

			return;
		}

		// The user's answer to the browser's permission prompt.
		let permission;

		try {
			permission = await Notification.requestPermission();
		} catch {
			status.value = PUSH_SUBSCRIPTION_STATUSES.ERROR;
			errorMessage.value = "Notification permission could not be requested.";

			return;
		}

		if (permission !== "granted") {
			errorMessage.value = null;

			status.value = getStatusWithoutSubscription(permission);

			return;
		}

		// The public key of the server that is allowed to send pushes.
		const vapidPublicKey = import.meta.env.VITE_VAPID_PUBLIC_KEY;

		try {
			// Active worker registration used to create the subscription.
			const registration = await getServiceWorkerRegistration();

			// Browser subscription to save on the user's account.
			const subscription = await registration.pushManager.subscribe({
				applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
				userVisibleOnly: true,
			});

			await postSubscription(subscription);
		} catch (error) {
			status.value = PUSH_SUBSCRIPTION_STATUSES.ERROR;

			// Show the browser's or server's own reason when there is one, so a
			// failure on an installed app can be diagnosed without dev tools.
			errorMessage.value =
				error instanceof Error && error.message
					? `Push notifications could not be enabled: ${error.message}`
					: "Push notifications could not be enabled. Please try again.";
		}
	}

	/**
	 * Save the browser's push subscription to the user's account, then mark
	 * this device as subscribed.
	 *
	 * @param  {PushSubscription}  subscription
	 *     The browser's push subscription.
	 */
	async function postSubscription(subscription) {
		await createPushSubscription(getSubscriptionRecord(subscription));

		errorMessage.value = null;
		status.value = PUSH_SUBSCRIPTION_STATUSES.SUBSCRIBED;
	}

	return { check, enable, errorMessage, hasChecked, status };
}

/**
 * Re-send this browser's existing push subscription to the server, so the
 * user's account has a current copy. The returned action never rejects, so a
 * caller can start it without waiting or handling errors.
 *
 * @returns  {Function}
 *     An action that resolves once the re-send has been tried.
 */
export function useResendPushSubscription() {
	// Saves a subscription through the Core API.
	const { createPushSubscription } = usePushSubscriptionActions();

	/**
	 * Send this browser's push subscription, if it has one.
	 */
	return async function resendPushSubscription() {
		if (!isPushSupported()) {
			return;
		}

		try {
			// Worker registration that holds this browser's subscription.
			const registration = await navigator.serviceWorker.getRegistration();

			if (!registration) {
				return;
			}

			// The browser's subscription, or null if never enabled.
			const subscription = await registration.pushManager.getSubscription();

			if (subscription) {
				await createPushSubscription(getSubscriptionRecord(subscription));
			}
		} catch {
			// Ignore a failed re-send; the user has nothing to act on.
		}
	};
}

/**
 * Choose the status for a browser with no push subscription: permission
 * required when notifications are blocked, otherwise unsubscribed.
 *
 * @param  {string}  permission
 *     The browser's current notification permission.
 *
 * @returns  {string}
 *     The status to show until this browser has a subscription.
 */
function getStatusWithoutSubscription(permission) {
	return permission === "denied"
		? PUSH_SUBSCRIPTION_STATUSES.PERMISSION_REQUIRED
		: PUSH_SUBSCRIPTION_STATUSES.UNSUBSCRIBED;
}

/**
 * Build the record the server stores for a push subscription: the subscription
 * itself, the notification permission, and the browser's user agent.
 *
 * @param  {PushSubscription}  subscription
 *     The browser's push subscription.
 *
 * @returns  {object}
 *     The permission, user agent and browser subscription sent to the server.
 */
function getSubscriptionRecord(subscription) {
	return {
		permission: Notification.permission,
		ua_string: navigator.userAgent,
		subscription: subscription.toJSON(),
	};
}

/**
 * Whether the app has a VAPID public key and browser push support.
 *
 * @returns  {boolean}
 *     Whether the key is set and service workers, push and notifications are
 *     available.
 */
function isPushSupported() {
	return (
		Boolean(import.meta.env.VITE_VAPID_PUBLIC_KEY) &&
		"serviceWorker" in navigator &&
		"PushManager" in window &&
		"Notification" in window
	);
}

/**
 * Return the app's service worker registration once its worker is active.
 * Throws when main.js has not registered a worker, because waiting for it to
 * become active would otherwise never finish.
 *
 * @throws  {Error}
 *     When no worker is registered for the app.
 *
 * @returns  {Promise<ServiceWorkerRegistration>}
 *     The active worker registration.
 */
async function getServiceWorkerRegistration() {
	// Worker registration created during app start, if available.
	const registration = await navigator.serviceWorker.getRegistration();

	if (!registration) {
		throw new Error("No service worker registration");
	}

	return navigator.serviceWorker.ready;
}

/**
 * Convert a URL-safe Base64 VAPID public key into the bytes that
 * PushManager.subscribe expects.
 *
 * @param  {string}  value
 *     The Base64 key string.
 *
 * @returns  {Uint8Array}
 *     The bytes passed to the browser's subscribe method.
 */
function urlBase64ToUint8Array(value) {
	// The padding that standard Base64 needs to reach a multiple of four
	// characters, which URL-safe keys leave out.
	const padding = "=".repeat((4 - (value.length % 4)) % 4);
	// Base64 text with URL-safe characters converted for atob.
	const base64 = `${value}${padding}`.replace(/-/g, "+").replace(/_/g, "/");
	// Decoded binary characters from the public key.
	const rawData = window.atob(base64);
	// Typed array required by the browser's push subscription API.
	const output = new Uint8Array(rawData.length);

	for (let index = 0; index < rawData.length; index += 1) {
		output[index] = rawData.charCodeAt(index);
	}

	return output;
}
