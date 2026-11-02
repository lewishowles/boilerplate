// oxlint-disable-next-line import/no-relative-parent-imports -- The template has no `@/composables/api/use-group-api` until a grouped project is generated, so the tests need this relative path.
import useGroupApi from "../use-group-api";

// The Xano API group that holds the Core endpoints, such as push subscriptions.
const coreGroupId = import.meta.env.VITE_API_CORE_GROUP;

/**
 * Get the API adapter for the Xano Core group.
 *
 * @returns  {object}
 *     The API adapter for the configured Core group.
 */
export default function useCoreApi() {
	return useGroupApi(coreGroupId);
}
