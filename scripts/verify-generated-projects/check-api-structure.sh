#!/usr/bin/env bash
# Checks that generated projects use the selected API files at their public paths.
# Usage: check-api-structure.sh <fetch|xano|xano-grouped> <project-path>

set -euo pipefail

# Checks the selected adapters, shared helpers and excluded template files.
#
# @param  {string}  mode
#     The API choice used to generate the project.
# @param  {string}  project_path
#     The generated project's root directory.
main() {
	if (( $# != 2 )); then
		printf 'Usage: %s <mode> <project-path>\n' "$0" >&2
		exit 2
	fi

	# API choice being verified.
	local mode="$1"
	# Generated project root, resolved for dependency checks.
	local project_path
	project_path="$(cd "$2" && pwd)"
	# Assertion groups that failed.
	local failed_groups=0
	# Command required by the assertions.
	local tool

	for tool in node rg cmp find; do
		if ! command -v "$tool" >/dev/null 2>&1; then
			printf 'Required command not found: %s\n' "$tool" >&2
			exit 1
		fi
	done

	case "$mode" in
		fetch)
			run_group 'fetch API files' check_fetch_files
			run_group 'fetch Xano exclusions' check_fetch_exclusions
			;;
		xano|xano-grouped)
			run_group "$mode API files" check_xano_files
			run_group "$mode shared Xano helpers" check_xano_shared
			;;
		*)
			printf 'Unsupported API mode: %s\n' "$mode" >&2
			exit 2
			;;
	esac

	run_group 'template choice exclusions' check_template_exclusions
	(( failed_groups == 0 ))
}

# Prints the result of an assertion group and counts failures.
#
# @param  {string}  group_name
#     The name printed with the result.
# @param  {string}  ...
#     The assertion command and its arguments.
run_group() {
	# Name shown beside the result.
	local group_name="$1"
	shift

	if "$@"; then
		report_result PASS "$group_name"
	else
		report_result FAIL "$group_name"
		failed_groups=$((failed_groups + 1))
	fi
}

# Checks the fetch adapters against the boilerplate's fetch files.
check_fetch_files() {
	# Public fetch adapter or colocated test being compared.
	local file

	for file in index.js index.test.js use-auth-api/index.js use-core-api/index.js use-core-api/index.test.js; do
		compare_api_file "src/composables/api/$file" "$file" || return 1
	done
}

# Checks that fetch projects contain neither Xano files nor the SDK.
check_fetch_exclusions() {
	assert_file_absent "$project_path" 'src/composables/api/xano' &&
		assert_file_absent "$project_path" 'src/composables/api/xano-client.js' &&
		assert_file_absent "$project_path" 'src/composables/api/use-group-api' &&
		assert_dependency_absent "$project_path" '@xano/js-sdk' || return 1

	# Exit code distinguishes no Xano imports from a failed search.
	local search_result=0
	rg -l '@xano/js-sdk|composables/api/xano|createXanoApi|useGroupApi' "$project_path/src" || search_result=$?
	(( search_result == 1 ))
}

# Checks that Xano adapters and tests match the selected source folder.
check_xano_files() {
	compare_api_folder "src/composables/api-choices/$mode" '' || return 1

	assert_file_present "$project_path" 'src/composables/api/index.js' &&
		assert_file_present "$project_path" 'src/composables/api/xano-client.js' || return 1

	if [[ "$mode" == xano ]]; then
		# Adapter or test path being compared.
		local file

		for file in use-auth-api/index.js use-core-api/index.js use-core-api/index.test.js; do
			compare_api_file "src/composables/api/$file" "$file" || return 1
		done

		assert_file_absent "$project_path" 'src/composables/api/use-group-api'
	else
		assert_file_present "$project_path" 'src/composables/api/use-group-api/index.js' &&
			assert_file_absent "$project_path" 'src/composables/api/index.test.js'
	fi
}

# Checks the shared Xano helpers, their tests and the SDK dependency.
check_xano_shared() {
	compare_api_folder 'src/composables/api/xano' 'xano' || return 1

	assert_file_present "$project_path" 'src/composables/api/xano/xano-api.js' &&
		assert_file_present "$project_path" 'src/composables/api/xano/translate-sort-parameters.js' &&
		assert_file_present "$project_path" 'src/composables/api/xano/get-xano-query-parameters.js' &&
		assert_file_absent "$project_path" 'src/composables/api/xano/use-api' &&
		assert_file_absent "$project_path" 'src/composables/api/xano/grouped' &&
		assert_dependency_present "$project_path" '@xano/js-sdk'
}

# Checks that project creation removes choice files and old adapter paths.
check_template_exclusions() {
	# Moving a choice can leave its empty source folder behind, so check for files only. Git ignores the empty folder.
	assert_no_match "$project_path" 'src/composables/api-choices/**' &&
		assert_file_absent "$project_path" 'src/composables/api/use-api'
}

# Compares every source file with its generated API path.
#
# @param  {string}  source_folder
#     The source folder relative to the boilerplate root.
# @param  {string}  api_folder
#     The destination folder relative to src/composables/api/, or empty for its root.
compare_api_folder() {
	# Boilerplate folder containing the expected files.
	local source_folder="$1"
	# Destination folder within the generated API folder.
	local api_folder="$2"
	# Source file being compared.
	local file
	# File path within the source folder.
	local relative_path

	find "$template_path/$source_folder" -type f -print0 |
		while IFS= read -r -d '' file; do
			relative_path="${file#"$template_path/$source_folder/"}"
			compare_api_file "$source_folder/$relative_path" "${api_folder:+$api_folder/}$relative_path" || return 1
		done
}

# Checks that a public API file is the selected source variant.
#
# @param  {string}  source_path
#     The source file relative to the boilerplate root.
# @param  {string}  api_path
#     The destination relative to src/composables/api/.
compare_api_file() {
	# Boilerplate file holding the expected implementation.
	local source_path="$1"
	# Generated public adapter or helper path.
	local api_path="$2"

	if ! cmp -s "$template_path/$source_path" "$project_path/src/composables/api/$api_path"; then
		printf 'Missing or incorrect API variant: src/composables/api/%s\n' "$api_path" >&2
		return 1
	fi
}

# Directory containing this check and the assertion library.
script_directory="$(cd "$(dirname "$0")" && pwd)"
# Boilerplate root containing the expected API implementations.
template_path="$(cd "$script_directory/../.." && pwd)"
source "$script_directory/lib.sh"

main "$@"
