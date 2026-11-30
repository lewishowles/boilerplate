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
			<data-table name="{{ NAME | kebab }}" v-bind="{ columns, data: {{ NAME | camel }} }">
				<template #search-label>Search {{ NAME | words }}</template>
				<template #no-data-message>No {{ NAME | words }} to display</template>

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

		<content-card-footer class="justify-end text-sm">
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
 * Displays the {{ NAME | words }} list with client-side table controls.
 */
import { use{{ NAME | pascal }} } from "@/queries/{{ NAME | kebab }}";
import { definePage } from "vue-router/experimental";

// Load the list and the state the page shows.
const { error, isInitialLoading, isReady, lastFetched, refetch, {{ NAME | camel }} } = use{{ NAME | pascal }}();

// Show the record name as the only starter table column.
const columns = {
	name: {
		label: "Name",
	},
};

definePage({
	name: "{{ NAME | kebab }}",
	meta: { page_title: "{{ NAME | sentence }}" },
});
</script>
