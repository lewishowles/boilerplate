/**
 * Build an update body from required inputs and changed optional inputs. Send a
 * password only when the form submits a non-empty value.
 *
 * @param  {object[]}  fields
 *     The update endpoint inputs shown by the form.
 * @param  {object}  loadedRecord
 *     Values last loaded or successfully saved.
 * @param  {object}  submittedValues
 *     Values from the registered edit controls.
 *
 * @returns  {object}
 *     The values to send to the update action.
 */
export function buildUpdatePayload(fields, loadedRecord, submittedValues) {
	// Inputs accepted by the update endpoint for this save.
	const payload = {};

	for (const field of fields) {
		// Whether the form submitted this field.
		const submitted = Object.hasOwn(submittedValues, field.key);
		// Required non-password inputs use their loaded value if omitted.
		const value = submitted ? submittedValues[field.key] : loadedRecord[field.key];

		if (field.fieldType === "password") {
			if (submitted && value !== "" && value != null) {
				payload[field.key] = value;
			}

			continue;
		}

		if (field.required || (submitted && !Object.is(value, loadedRecord[field.key]))) {
			payload[field.key] = value;
		}
	}

	return payload;
}
