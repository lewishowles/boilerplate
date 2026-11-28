import { ref, toValue } from "vue";

/**
 * Track saves and feedback for the record shown by a form.
 *
 * @param  {object}  options
 *     The record ID, save action, and messages for this form.
 * @param  {string | object | Function}  options.recordId
 *     The current record ID, a ref, or a getter that returns it.
 * @param  {Function}  options.save
 *     Sends one save and returns its promise. It receives the record ID, a copy
 *     of the loaded values and the submitted values.
 * @param  {string}  options.successMessage
 *     Feedback shown after the current record saves.
 * @param  {string}  options.errorMessage
 *     Feedback shown when the current record cannot be saved.
 *
 * @returns  {object}
 *     The loaded values, feedback, and save handler for the form.
 */
export function useRecordSave({ recordId, save, successMessage, errorMessage }) {
	// The record as first loaded or last saved for the current ID.
	const loadedRecord = ref({});
	// Feedback shown beside the form's save button.
	const saveStatus = ref(null);

	// The ID and promise shared by repeated submits for one record.
	let pendingSave;

	/**
	 * Save the submitted values for the current record. Repeated submits for
	 * one record wait for its running save.
	 *
	 * @param  {object}  submittedValues
	 *     Values from the form controls.
	 *
	 * @returns  {Promise<void>}
	 *     Resolves after the save. Rejects with the failure, so the form keeps
	 *     its unsaved changes.
	 */
	function saveRecord(submittedValues) {
		// The record this save is for, kept in case another record opens
		// before it finishes.
		const id = toValue(recordId);

		if (pendingSave && pendingSave.id === id) {
			return pendingSave.promise;
		}

		// The loaded values this save compares against and builds on.
		const baseline = { ...loadedRecord.value };

		saveStatus.value = null;

		// The running save for this record.
		const promise = (async () => {
			try {
				await save(id, baseline, submittedValues);

				// Leave the form alone if another record opened while this save
				// ran.
				if (toValue(recordId) === id) {
					loadedRecord.value = { ...baseline, ...submittedValues };
					saveStatus.value = { type: "success", message: successMessage };
				}
			} catch (error) {
				if (toValue(recordId) === id) {
					saveStatus.value = { type: "error", message: errorMessage };
				}

				throw error;
			}
		})().finally(() => {
			if (pendingSave?.promise === promise) {
				pendingSave = undefined;
			}
		});

		pendingSave = { id, promise };

		return promise;
	}

	return { loadedRecord, saveRecord, saveStatus };
}
