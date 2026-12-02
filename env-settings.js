import { isNonEmptyString } from "@lewishowles/helpers/string";

/**
 * Lists the settings a project needs from single-line KEY=value declarations in
 * its .env.example file. Lines that start with "export" are skipped, and quoted
 * values that run over several lines are not supported. The key directly below
 * a line holding only "# Optional" is optional. A marker with other text on it,
 * or with any line between it and the key, has no effect.
 *
 * @param  {string}  exampleText
 *     The contents of the project's .env.example file.
 *
 * @returns  {string[]}
 *     Each needed key once in first-seen order.
 */
function getRequiredEnvKeys(exampleText) {
	// The file's lines, split on LF or CRLF line endings.
	const lines = exampleText.split(/\r?\n/);
	// The keys found so far that need a value.
	const requiredKeys = [];

	// The previous line, so an Optional marker only applies to the next line.
	let previousLine = "";

	for (const exampleLine of lines) {
		// The current line without surrounding spaces.
		const line = exampleLine.trim();
		// The key name when the line is an uncommented KEY=value assignment.
		const key = /^([A-Za-z_][A-Za-z0-9_]*)\s*=/.exec(line)?.[1];

		if (key && previousLine !== "# Optional" && !requiredKeys.includes(key)) {
			requiredKeys.push(key);
		}

		previousLine = line;
	}

	return requiredKeys;
}

/**
 * Lists the needed settings that have no value, or only whitespace, in the
 * loaded values.
 *
 * @param  {string[]}  requiredKeys
 *     The keys returned by getRequiredEnvKeys.
 * @param  {object}  values
 *     The setting values from the .env files and the shell, keyed by name.
 *
 * @returns  {string[]}
 *     The needed keys that are absent, empty or only whitespace, in their
 *     original order.
 */
function getMissingEnvKeys(requiredKeys, values) {
	return requiredKeys.filter((key) => !isNonEmptyString(values[key], { trim: true }));
}

export { getMissingEnvKeys, getRequiredEnvKeys };
