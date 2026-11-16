<template>
	<page-title>
		Push notifications

		<template #introduction>Manage push notifications for this device.</template>
	</page-title>

	<div
		v-if="isAppleTouchDevice && !isStandalone"
		class="flex flex-col gap-4"
		data-test="push-notifications.home-screen-guidance"
	>
		<h2 class="text-content-strong text-2xl font-bold">Install the app</h2>

		<p>
			To enable notifications on iOS, click on "Share"
			<icon-share class="inline align-text-top" aria-hidden="true" />
			then "Add to Home Screen".
		</p>

		<p>Open the new app on your home screen, log in, and come back to this screen.</p>

		<div class="flex w-full flex-col gap-1 max-md:items-center">
			<img
				src="/apple-touch-icon.png"
				data-test="push-notifications.app-icon"
				class="size-16"
				v-bind="{ alt: appIconAlt }"
			/>

			<p v-if="appName" class="text-xs">{{ appName }}</p>
		</div>
	</div>

	<div v-else class="flex flex-col items-start gap-4" aria-live="polite">
		<alert-message
			v-if="status === PUSH_SUBSCRIPTION_STATUSES.SUBSCRIBED"
			data-test="push-notifications.subscribed"
			type="success"
			title-tag="h2"
			:live="false"
		>
			<template #title>Subscribed</template>

			Notifications are enabled for this device.
		</alert-message>

		<alert-message
			v-else-if="status === PUSH_SUBSCRIPTION_STATUSES.ERROR"
			data-test="push-notifications.error"
			type="error"
			title-tag="h2"
			:live="false"
		>
			<template #title>Error</template>

			{{ errorMessage }}
		</alert-message>

		<alert-message
			v-else-if="status === PUSH_SUBSCRIPTION_STATUSES.PERMISSION_REQUIRED"
			data-test="push-notifications.permission-required"
			type="error"
			title-tag="h2"
			:live="false"
		>
			<template #title>Blocked</template>

			Allow notifications for this site in your browser settings, then reload this page.
		</alert-message>

		<alert-message
			v-else-if="status === PUSH_SUBSCRIPTION_STATUSES.UNSUPPORTED"
			data-test="push-notifications.unsupported"
			type="muted"
			title-tag="h2"
			:live="false"
		>
			<template #title>Unsupported</template>

			Notifications are not supported on this device.
		</alert-message>

		<loading-indicator v-else-if="!hasChecked" data-test="push-notifications.checking">
			Checking device…
		</loading-indicator>

		<ui-button
			v-if="
				hasChecked &&
				(status === PUSH_SUBSCRIPTION_STATUSES.UNSUBSCRIBED ||
					status === PUSH_SUBSCRIPTION_STATUSES.ERROR)
			"
			data-test="push-notifications.enable"
			class="button--primary"
			icon-start="icon-bell"
			reactive
			v-bind="{ disabled: isEnabling }"
			@click="handleEnable"
		>
			Enable notifications

			<template #loading-label>Enabling notifications…</template>
		</ui-button>
	</div>
</template>

<script setup>
/**
 * Shows the device's push notification status and the next available step.
 */
import {
	PUSH_SUBSCRIPTION_STATUSES,
	useNotificationSubscription,
} from "@/composables/push-notifications";
import { computed, onMounted, ref } from "vue";
import { definePage } from "vue-router/experimental";

// The browser subscription state and actions for this device.
const { check, enable, errorMessage, hasChecked, status } = useNotificationSubscription();
// The app's name beneath the iOS home screen icon.
const appName = ref("");
// Whether the Enable request is still running.
const isEnabling = ref(false);

// The home screen icon's alt text, which names the app once its name loads.
const appIconAlt = computed(() => {
	if (!appName.value) {
		return "App home screen icon";
	}

	return `${appName.value} home screen icon`;
});

// Whether this is an iPhone or iPad. iPadOS can report itself as a Mac, so
// touch support tells an iPad apart from a Mac.
const isAppleTouchDevice =
	/iPad|iPhone|iPod/.test(navigator.userAgent) ||
	(navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

// Whether the app is already open from the device's home screen.
const isStandalone =
	window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;

// Check this device when the page opens and load the app's name on iPhone and
// iPad.
onMounted(() => {
	check();

	if (isAppleTouchDevice) {
		loadAppName();
	}
});

/**
 * Enables notifications for this device, ignoring further taps until the
 * request finishes so the subscription is only sent once.
 */
async function handleEnable() {
	if (isEnabling.value) {
		return;
	}

	isEnabling.value = true;

	try {
		await enable();
	} finally {
		isEnabling.value = false;
	}
}

/**
 * Loads the app's home screen name from the web app manifest. A failed request
 * leaves the name empty, so the iOS guidance still shows.
 */
async function loadAppName() {
	try {
		// The web app manifest, which holds the home screen name.
		const manifest = await fetch("/manifest.json").then((response) => response.json());

		appName.value = manifest.short_name ?? manifest.name ?? "";
	} catch {
		// The home screen guidance still shows without the app name.
	}
}

definePage({
	name: "push-notifications",
	meta: { page_title: "Push notifications" },
});
</script>
