import { withAppContext } from "@lewishowles/testing/vue";
import { beforeEach, describe, expect, test, vi } from "vite-plus/test";

// API POST method used to inspect the request.
const mockPost = vi.hoisted(() => vi.fn());

vi.mock("@/composables/api/use-core-api", () => ({
	default: () => ({ post: mockPost }),
}));

import { usePushSubscriptionActions } from ".";

describe("push subscription actions", () => {
	beforeEach(() => {
		mockPost.mockReset();
	});

	test("Posts the browser subscription fields to the subscription endpoint", async () => {
		// Browser subscription details sent to the server.
		const parameters = {
			permission: "granted",
			ua_string: "Test browser",
			subscription: {
				endpoint: "https://push.example/subscription",
				expirationTime: null,
				keys: { auth: "auth-key", p256dh: "p256dh-key" },
			},
		};

		// Response returned to the caller after saving.
		const response = { id: "subscription-123" };

		mockPost.mockResolvedValue(response);

		// Subscription action under test.
		const { createPushSubscription } = withAppContext(() => usePushSubscriptionActions());

		await expect(createPushSubscription(parameters)).resolves.toEqual(response);

		expect(mockPost).toHaveBeenCalledWith("user_push_subscription", parameters);
	});
});
