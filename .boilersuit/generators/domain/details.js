import { {{ NAME | camel }}Domain } from "./definition.js";
import { mock{{ SINGULAR_NAME | pascal }} } from "./mock.js";
import { useRecordQuery } from "@/queries/use-record-query/use-record-query";

/**
 * Load one {{ SINGULAR_NAME | words }} record through its read route.
 *
 * @param  {string|number|Ref<string|number>}  {{ ID_NAME }}
 *     The {{ SINGULAR_NAME | words }} ID. No request is sent while it is invalid.
 *
 * @returns  {object}
 *     The query state, the {{ SINGULAR_NAME | words }} record, and whether one was found.
 */
export function use{{ SINGULAR_NAME | pascal }}({{ ID_NAME }}) {
	// The record query, which returns this domain's sample record in sample mode.
	const currentRecord = useRecordQuery({
		domain: {{ NAME | camel }}Domain,
		id: {{ ID_NAME }},
		mockRecord: mock{{ SINGULAR_NAME | pascal }},
	});

	return {
		...currentRecord,
		have{{ SINGULAR_NAME | pascal }}: currentRecord.haveRecord,
		{{ SINGULAR_NAME | camel }}: currentRecord.record,
	};
}
