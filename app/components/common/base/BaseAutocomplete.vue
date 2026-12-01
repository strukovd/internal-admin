<template>
	<BaseAutocompleteMultiple v-if="multiple" v-bind="commonProps"/>
	<BaseAutocompleteSingle v-else v-bind="commonProps" :autoselect="autoselect"/>
</template>

<script lang="ts" setup>
import BaseAutocompleteMultiple from './BaseAutocompleteMultiple.vue';
import BaseAutocompleteSingle, { type AutocompleteProps } from './BaseAutocompleteSingle.vue';

/**
 * Обёртка без своей логики: выбирает Single или Multiple.
 * modelValue здесь не объявлять: v-model проходит через $attrs, а для объявленного
 * пропа Vue не передаст дальше onUpdate:modelValue.
 */
const props = defineProps<AutocompleteProps & {
	multiple?: boolean;
	/** Только для одиночного выбора */
	autoselect?: boolean;
}>();

const commonProps = computed(() => {
	const { multiple, autoselect, ...common } = props;
	return common;
});
</script>
