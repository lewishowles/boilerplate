import { useRecordMutation } from "@/queries/use-record-mutation/use-record-mutation";
import { {{ NAME | camel }}Domain } from "./definition.js";
import { mock{{ SINGULAR_NAME | pascal }} } from "./mock.js";

/**
 * Save {{ SINGULAR_NAME | words }} records through their routes.
 *
 * @returns  {object}
 *     The create and update actions.
 */
export function use{{ SINGULAR_NAME | pascal }}Actions() {
	// The shared create and update mutations for this domain.
	const { create, update } = useRecordMutation({
		domain: {{ NAME | camel }}Domain,
		mockRecord: mock{{ SINGULAR_NAME | pascal }},
		recordName: "{{ SINGULAR_NAME | words }}",
	});

	return {
		create{{ SINGULAR_NAME | pascal }}: create.mutateAsync,
		update{{ SINGULAR_NAME | pascal }}: update.mutateAsync,
	};
}
