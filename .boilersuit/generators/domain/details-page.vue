<template>
	<page-title>{{ SINGULAR_NAME | sentence }}</page-title>

	<loading-indicator v-if="isInitialLoading" v-bind="{ large: true }">
		Loading {{ SINGULAR_NAME | words }}…
	</loading-indicator>

	<div v-else-if="status === 'error'" class="space-y-4">
		<p role="alert">Unable to load this {{ SINGULAR_NAME | words }}.</p>

		<ui-button class="button--muted" reactive @click="refetch">Try again</ui-button>
	</div>

	<{{ SINGULAR_NAME | kebab }}-form
		v-else-if="have{{ SINGULAR_NAME | pascal }}"
		v-model="record"
		v-bind="{ key: {{ ID_NAME }}, status: saveStatus }"
		editing
		@submit="saveRecord"
	/>

	<none-found v-else-if="status === 'success'">
		<template #title>{{ SINGULAR_NAME | sentence }} not found</template>

		This {{ SINGULAR_NAME | words }} couldn't be found. Please try again.
	</none-found>
</template>

<script setup>
/**
 * Displays and updates a {{ SINGULAR_NAME | words }} record.
 */
import { useRecordSave } from "@/composables/forms/use-record-save.js";
import { useBreadcrumb } from "@/composables/router/use-breadcrumbs";
import { usePageTitle } from "@/composables/router/use-page-title";
import { buildUpdatePayload } from "@/helpers/forms/build-update-payload.js";
import { use{{ SINGULAR_NAME | pascal }}, use{{ SINGULAR_NAME | pascal }}Actions } from "@/queries/{{ NAME | kebab }}";
import { computed, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { definePage } from "vue-router/experimental";

// Read the record ID from the URL.
const route = useRoute();
// The ID of the record being edited.
const {{ ID_NAME }} = computed(() => route.params.{{ ID_NAME }});
// Load the current record.
const { have{{ SINGULAR_NAME | pascal }}, isInitialLoading, refetch, status, {{ SINGULAR_NAME | camel }} } = use{{ SINGULAR_NAME | pascal }}({{ ID_NAME }});
// Save changes to the record.
const { update{{ SINGULAR_NAME | pascal }} } = use{{ SINGULAR_NAME | pascal }}Actions();
// Hold an editable copy so form changes do not mutate cached query data.
const record = ref({});
// The form inputs sent on save, extended when the form gains new controls.
const updateFields = [{ key: "name", required: true }];

// Track the loaded values, save and feedback for the current record.
const { loadedRecord, saveRecord, saveStatus } = useRecordSave({
	recordId: {{ ID_NAME }},
	save: updateRecord,
	successMessage: "{{ SINGULAR_NAME | sentence }} saved.",
	errorMessage: "Unable to save this {{ SINGULAR_NAME | words }}. Try again.",
});

// The route ID last shown by the page.
let lastRouteId;
// The route ID whose record filled the form.
let loadedId;

useBreadcrumb(() => "{{ SINGULAR_NAME | sentence }}");

// Fill the form when a matching record first loads or the route ID changes.
watch(
	[{{ ID_NAME }}, {{ SINGULAR_NAME | camel }}],
	([id, currentRecord]) => {
		if (id !== lastRouteId) {
			lastRouteId = id;
			loadedId = undefined;
			saveStatus.value = null;
		}

		if (!currentRecord || loadedId === id || String(currentRecord["{{ ID_NAME }}"]) !== String(id)) {
			return;
		}

		record.value = { ...currentRecord };
		loadedRecord.value = { ...currentRecord };
		loadedId = id;
	},
	{ immediate: true },
);

/**
 * Update the record with required inputs and optional inputs that changed.
 *
 * @param  {string}  id
 *     The route ID captured when saving begins.
 * @param  {object}  baseline
 *     The values last loaded or successfully saved.
 * @param  {object}  parameters
 *     The values submitted by the form.
 *
 * @returns  {Promise<object>}
 *     Resolves with the update response, or rejects when the update fails.
 */
function updateRecord(id, baseline, parameters) {
	// Send the required inputs and only the optional inputs that changed.
	const payload = buildUpdatePayload(updateFields, baseline, parameters);

	return update{{ SINGULAR_NAME | pascal }}({ {{ ID_NAME }}: id, ...payload });
}

definePage({
	name: "{{ NAME | kebab }}-edit",
	meta: { page_title: "{{ SINGULAR_NAME | sentence }}" },
});

usePageTitle(computed(() => {{ SINGULAR_NAME | camel }}.value?.name));
</script>
