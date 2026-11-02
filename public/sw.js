// Show each push as a notification. The payload is JSON with optional title,
// body, icon and url; plain text is shown as the body.
self.addEventListener("push", (event) => {
	// Incoming push content, or an empty message when there is no payload.
	const text = event.data?.text() ?? "";

	// Notification fields decoded from the incoming payload.
	let data;

	try {
		// Parsed JSON payload when the sender provided JSON.
		const parsed = text ? JSON.parse(text) : {};

		data = parsed && typeof parsed === "object" ? parsed : { body: String(parsed) };
	} catch {
		data = {
			body: text,
		};
	}

	event.waitUntil(
		(async () => {
			// The sender's title, or the app's name when there isn't one.
			const title = data.title ?? (await getAppName());

			await self.registration.showNotification(title, {
				body: data.body ?? "You have a new notification.",
				icon: data.icon,
				data: {
					url: data.url ?? "/",
				},
			});
		})(),
	);
});

/**
 * Read the app's name from its manifest, for pushes that arrive without a
 * title. Uses "Notification" when the manifest cannot be read.
 *
 * @returns  {Promise<string>}
 *     The app name or a generic notification title.
 */
async function getAppName() {
	try {
		// The generated app manifest, which contains its display name.
		const response = await fetch("/manifest.json");

		if (!response.ok) {
			return "Notification";
		}

		// Display metadata from the generated app manifest.
		const manifest = await response.json();

		return manifest.name || "Notification";
	} catch {
		return "Notification";
	}
}

// Open or focus the relevant tab when a notification is clicked.
self.addEventListener("notificationclick", (event) => {
	// The page to open: the notification's link when it is on this site,
	// otherwise the home page.
	let url = self.location.origin;

	try {
		// Requested destination resolved against this app's origin.
		const requestedUrl = new URL(event.notification.data?.url ?? "/", self.location.origin);

		if (requestedUrl.origin === self.location.origin) {
			url = requestedUrl.href;
		}
	} catch {
		// An invalid link opens the app home page.
	}

	event.notification.close();

	event.waitUntil(
		self.clients
			.matchAll({
				type: "window",
			})
			.then(async (clients) => {
				// An open tab of this app, reused instead of opening a new one.
				const appClient = clients.find(
					(client) => new URL(client.url).origin === self.location.origin,
				);

				if (appClient) {
					await appClient.focus();

					return appClient.navigate(url);
				}

				return self.clients.openWindow(url);
			})
			.catch((error) => {
				console.error("Failed to handle notification click:", error);
			}),
	);
});

// Take over as soon as a new version installs, so fixes reach open tabs without
// waiting for them all to close.
self.addEventListener("install", () => {
	self.skipWaiting();
});

// Control tabs that are already open, so a notification click can move them to
// its link.
self.addEventListener("activate", (event) => {
	event.waitUntil(self.clients.claim());
});
