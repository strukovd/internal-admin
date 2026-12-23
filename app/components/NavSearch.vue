<template>
	<BaseField class="nav-search" prependIcon="mdi-magnify">
		<input
			ref="inputEl"
			class="bf-input"
			type="text"
			autocomplete="off"
			placeholder="Поиск страниц"
			:value="query"
			@input="query = ($event.target as HTMLInputElement).value"
			@focus="focused = true"
			@blur="focused = false"
			@keydown="onKeydown"
		>

		<template #append>
			<BaseIcon v-if="query" class="bf-icon clearable" name="mdi-close" @mousedown.prevent @click.prevent="query = ''"/>
		</template>

		<template #dropdown>
			<BaseDropdown v-if="focused && query.trim()" ref="dropdown" :items="results" fieldValue="title" emptyText="Страница не найдена" @select="open">
				<template #item="{ item }">
					<span class="ns-title">{{ item.title }}</span>
					<span v-if="item.sectionTitle" class="ns-section">{{ item.sectionTitle }}</span>
				</template>
			</BaseDropdown>
		</template>
	</BaseField>
</template>

<script lang="ts" setup>
import BaseDropdown from './common/base/BaseDropdown.vue';
import BaseField from './common/base/BaseField.vue';
import BaseIcon from './common/base/BaseIcon.vue';
import type { NavSearchResult } from '~/composables/useNavigation';

/**
 * Поиск страниц админки по названию, синонимам и разделу (config/navigation.ts).
 * Выбранная страница открывается в своём разделе.
 */
const { chosen, search } = useNavigation();

const inputEl = ref<HTMLInputElement | null>(null);
const dropdown = ref<InstanceType<typeof BaseDropdown> | null>(null);
const query = ref('');
const focused = ref(false);

const results = computed(() => search(query.value));

function open(item: NavSearchResult) {
	if(item.section) chosen.value = item.section;
	query.value = '';
	inputEl.value?.blur();
	navigateTo(item.link);
}

function onKeydown(event: KeyboardEvent) {
	if(event.key === 'Escape') {
		query.value = '';
		inputEl.value?.blur();
	}
	else dropdown.value?.onKeydown(event);
}
</script>

<style lang="scss">
.nav-search {
	// Список шире поля: иначе длинные названия с разделом переносятся
	.base-dropdown {
		right: auto;
		width: max(100%, 380px);

		.bd-item {
			.bd-content {
				display: flex;
				align-items: baseline;
				justify-content: space-between;
				gap: 1em;

				.ns-section {
					flex: 0 0 auto;
					color: #95a3b8;
					font-size: .85em;
				}
			}
		}
	}
}
</style>
