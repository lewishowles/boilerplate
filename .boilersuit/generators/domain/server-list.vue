<template>
	<page-title>
		{{ NAME | pascal }}

		<template #introduction>Browse {{ NAME | words }}</template>

		<template #actions>
			<router-link-tag
				v-bind="{ to: { name: '{{ NAME | kebab }}-create' } }"
				class="button--muted animate-fade-in-left stagger"
				icon-start="icon-plus"
			>
				Add {{ SINGULAR_NAME | words }}
			</router-link-tag>
		</template>
	</page-title>

	<loading-indicator v-if="isInitialLoading" v-bind="{ large: true }">
		Loading {{ NAME | words }}…
	</loading-indicator>

	<content-card v-else-if="isReady">
		<content-card-section>
			<data-table
				v-model:state="tableState"
{{#if SEARCH_DISABLED}}				:enable-search="false"
{{/if}}				mode="server"
				name="{{ NAME | kebab }}"
				v-bind="{ columns, data: {{ NAME | camel }}, error, loading: isRefreshing, totalRows }"
			>
{{#if SEARCH_ENABLED}}				<template #search-label>Search {{ NAME | words }}</template>
{{/if}}				<template #no-data-message>No {{ NAME | words }} to display</template>

				<template #actions="{ row }">
					<router-link-tag
						v-bind="{
							to: {
								name: '{{ NAME | kebab }}-edit',
								params: { {{ ID_NAME }}: row['{{ ID_NAME }}'] },
							},
						}"
					>
						View
						<span class="sr-only" v-text="row['{{ LABEL_FIELD }}'] || row['{{ ID_NAME }}']" />
					</router-link-tag>
				</template>
			</data-table>
		</content-card-section>

		<content-card-footer class="justify-end">
			<p class="flex shrink-0 gap-2">
				<span>Last updated</span>
				<relative-date v-bind="{ date: lastFetched }" />
			</p>

			<ui-button class="button--muted" icon-start="icon-reload" reactive @click="refetch">
				Refresh
			</ui-button>
		</content-card-footer>
	</content-card>

	<div v-else-if="error" class="space-y-4">
		<p role="alert">Unable to load {{ NAME | words }}.</p>

		<ui-button class="button--muted" reactive @click="refetch">Try again</ui-button>
	</div>
</template>

<script setup>
/**
 * Displays the {{ NAME | words }} list with server-side table controls.
 */
import { use{{ NAME | pascal }}Table } from "@/composables/{{ NAME | kebab }}";
import { definePage } from "vue-router/experimental";

// Load the table state and the list the page shows.
const {
	error,
	{{ NAME | camel }},
	isInitialLoading,
	isReady,
	isRefreshing,
	lastFetched,
	refetch,
	tableState,
	totalRows,
} = use{{ NAME | pascal }}Table();

// Show the record name as the only starter table column.
const columns = {
	name: {
		label: "Name",
		sortable: false,
	},
};

definePage({
	name: "{{ NAME | kebab }}",
	meta: { page_title: "{{ NAME | sentence }}" },
});
</script>
