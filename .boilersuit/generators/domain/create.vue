<template>
	<page-title>
		Add {{ SINGULAR_NAME | words }}

		<template #introduction>Add a new {{ SINGULAR_NAME | words }} record</template>
	</page-title>

	<{{ SINGULAR_NAME | kebab }}-form v-model="record" v-bind="{ status: saveStatus }" @submit="saveRecord" />
</template>

<script setup>
/**
 * Creates a {{ SINGULAR_NAME | words }} record and opens its details page.
 */
import { useRecordSave } from "@/composables/forms/use-record-save.js";
import { use{{ SINGULAR_NAME | pascal }}Actions } from "@/queries/{{ NAME | kebab }}";
import { useFlashMessages } from "@lewishowles/components/composables";
import { ref } from "vue";
import { useRouter } from "vue-router";
import { definePage } from "vue-router/experimental";

// Show a success message once the record is saved.
const { sendMessage } = useFlashMessages();
// Open the new record once it has been created.
const router = useRouter();
// Save the new record.
const { create{{ SINGULAR_NAME | pascal }} } = use{{ SINGULAR_NAME | pascal }}Actions();
// Hold the values entered into the form.
const record = ref({});

// Track the save and show its result beside the form.
const { saveRecord, saveStatus } = useRecordSave({
	recordId: undefined,
	save: createRecord,
	successMessage: "{{ SINGULAR_NAME | sentence }} added.",
	errorMessage: "Unable to add this {{ SINGULAR_NAME | words }}. Try again.",
});

/**
 * Create the record and open its details page.
 *
 * @param  {undefined}  _id
 *     A new record has no ID before saving.
 * @param  {object}  _baseline
 *     A new record has no loaded values to compare.
 * @param  {object}  parameters
 *     The values submitted by the form.
 *
 * @returns  {Promise<void>}
 *     Resolves after navigation or rejects when creation fails.
 */
async function createRecord(_id, _baseline, parameters) {
	// Record returned by the create action.
	const response = await create{{ SINGULAR_NAME | pascal }}(parameters);

	sendMessage({
		message: "{{ SINGULAR_NAME | sentence }} added successfully",
		type: "success",
	});

	await router.push({
		name: "{{ NAME | kebab }}-edit",
		params: { {{ ID_NAME }}: response["{{ ID_NAME }}"] },
	});
}

definePage({
	name: "{{ NAME | kebab }}-create",
	meta: { page_title: "Add {{ SINGULAR_NAME | words }}" },
});
</script>
