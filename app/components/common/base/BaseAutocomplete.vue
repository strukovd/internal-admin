<template>
	<BaseField class="base-autocomplete" :label="label" :error="error" :prependIcon="selectedItem?.icon" :disabled="disabled">
		<!-- Список закрыт - показываем выбранное, открыт - строку поиска -->
		<input
			class="bf-input"
			type="text"
			autocomplete="off"
			:value="opened ? search : displayValue"
			:placeholder="displayValue || placeholder"
			:disabled="disabled"
			@focus="open"
			@click="open"
			@blur="opened = false"
			@beforeinput="onBeforeInput"
			@input="search = ($event.target as HTMLInputElement).value"
			@keydown="onKeydown"
		>

		<template #append>
			<BaseIcon v-if="loading" class="bf-icon loading" name="mdi-loading" size="1.4em"/>
			<BaseIcon v-else-if="clearable && !disabled && displayValue" class="bf-icon clearable" name="mdi-close" @mousedown.prevent @click.prevent.stop="clear"/>
			<BaseIcon :class="['bf-icon', 'ba-arrow', { opened }]" :name="appendIcon ?? 'mdi-menu-down'" size="1.4em"/>
		</template>

		<template #dropdown>
			<BaseDropdown
				v-if="opened"
				ref="dropdown"
				:items="filteredItems"
				:selectedKey="selectedItem?.[fieldKey]"
				:fieldKey="fieldKey"
				:fieldValue="fieldValue"
				:loading="loading"
				@select="select"
			>
				<template #item="{ item }">
					{{ item[fieldValue] }}
					<span v-if="showKey" class="ba-key">{{ item[fieldKey] }}</span>
				</template>
			</BaseDropdown>
		</template>
	</BaseField>
</template>

<script lang="ts" setup>
import BaseDropdown from './BaseDropdown.vue';
import BaseField from './BaseField.vue';
import BaseIcon from './BaseIcon.vue';

/**
 * Выбор одного значения из списка с поиском.
 * Выбранный пункт не хранится отдельно, а вычисляется из modelValue и items.
 */
const props = withDefaults(defineProps<{
	modelValue?: any;
	label?: string;
	placeholder?: string;
	appendIcon?: string;
	items?: any[];
	/** Пока значение пустое, выбирать первый пункт (в том числе после сброса формы) */
	autoselect?: boolean;
	/** Показывать крестик; при очистке приходит undefined */
	clearable?: boolean;
	disabled?: boolean;
	showKey?: boolean;
	loading?: boolean;
	error?: string;

	fieldKey?: string;
	fieldValue?: string;
	/** Возвращать значение (fieldValue) вместо ключа */
	emitValue?: boolean;
}>(), {
	items: () => [],
	fieldKey: 'key',
	fieldValue: 'value',
});

const emit = defineEmits<{
	'update:modelValue': [value: any];
	'change': [value: any]; // для обработки выбора без v-model
}>();

const dropdown = ref<InstanceType<typeof BaseDropdown> | null>(null);
const opened = ref(false);
const search = ref('');

const emitField = computed(() => props.emitValue ? props.fieldValue : props.fieldKey);
// Пустая строка и 0 могут быть ключами пунктов, напр. «Все», поэтому сначала ищем пункт
const selectedItem = computed(() => props.items.find(item => String(item[emitField.value]) === String(props.modelValue)));
// Значения нет в items - показываем его как есть
const displayValue = computed(() => String(selectedItem.value?.[props.fieldValue] ?? props.modelValue ?? ''));
const filteredItems = computed(() => {
	const query = search.value.trim().toLowerCase();
	return props.items.filter(item => [item[props.fieldKey], item[props.fieldValue]].some(text => String(text).toLowerCase().includes(query)));
});

watch(() => props.autoselect && !displayValue.value && props.items.length > 0, (needed) => {
	if(needed) update(props.items[0][emitField.value]);
}, { immediate: true });

function update(value: any) {
	emit('update:modelValue', value);
	emit('change', value);
}

function open() {
	if(props.disabled || opened.value) return;
	search.value = '';
	opened.value = true;
}

function select(item: any) {
	opened.value = false;
	if(item !== selectedItem.value) update(item[emitField.value]);
}

function clear() {
	opened.value = false;
	update(undefined);
}

function onBeforeInput(event: Event) {
	// После выбора фокус остаётся в поле: новый ввод начинает поиск, а не дописывает название.
	// Enter тоже вызывает beforeinput, но при закрытом списке он должен просто отправить форму
	if(opened.value || (event as InputEvent).inputType === 'insertLineBreak') return;
	(event.target as HTMLInputElement).value = '';
	open();
}

function onKeydown(event: KeyboardEvent) {
	if(opened.value) {
		if(event.key === 'Escape') {
			event.stopPropagation(); // Не даём закрыться модалке, пока открыт список
			opened.value = false;
		}
		else dropdown.value?.onKeydown(event);
	}
	else if(event.key === 'ArrowDown' || event.key === 'ArrowUp') {
		event.preventDefault();
		open();
	}
}
</script>

<style lang="scss">
.base-autocomplete {
	.clearable {
		cursor: pointer;
		transition:250ms ease 0s color;
		&:hover {
			color: red !important;
		}
	}

	.ba-arrow {
		transition: transform 150ms ease;

		&.opened {
			transform: rotate(180deg);
		}
	}

	.ba-key {
		margin-left: .3em;
		opacity: .4;
	}
}
</style>
