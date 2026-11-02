import { useMutationWrapper } from "@/queries/use-mutation-wrapper/use-mutation-wrapper";

import useCoreApi from "@/composables/api/use-core-api";

/**
 * Get the action that saves this device's push subscription on the server.
 *
 * @returns  {object}
 *     An action that posts the browser subscription details.
 */
export function usePushSubscriptionActions() {
	// Mutation used to save the browser subscription.
	const { mutateAsync: createPushSubscription } = useMutationWrapper({
		/**
		 * Post the browser subscription details to the server.
		 *
		 * @param  {object}  parameters
		 *     The permission, the browser's user agent string, and the
		 *     subscription.
		 *
		 * @returns  {Promise<object>}
		 *     The saved subscription response.
		 */
		mutation: (parameters) => useCoreApi().post("user_push_subscription", parameters),
	});

	return { createPushSubscription };
}
