<template>
	<BaseField class="base-text-box" :label="label" :error="error" :prependIcon="prependIcon" :disabled="disabled" @keydown.enter="onSubmit">
		<!-- FEATURES
		- [+] label
		- [+] placeholder
		- [+] autofocus
		- [+] error
		- [+] disabled
		- [+] readonly
		- [+] button - отправка по кнопке
		- [+] appendIcon
		- [+] prependIcon
		- [+] type - прокидывает в input
		- [+] value - передача значения снаружи (v-model)
		- [+] name
		- [+] mask - #-цифра, A-буква, *-любой символ +996(###)###-###
		- [+] password - маскирование пароля
		- [+] autocomplete - автозаполнение браузера: off, username, current-password, new-password
		- [+] clearable - очистка поля

		❌ При удалении с середины, удаляет один символ правильно (из середины), но потом курсор скачет в конец
			лечится блоком с selectionStart / setSelectionRange
		⚠️ Нет обработки маски с внешнего значения (initial value)

		⚠️ в safari - не проверял
		⚠️ Composition API
		-->
		<input class="bf-input" :name="name" :type="type === 'password' ? (isSecret ? 'password' : 'text') : type" :placeholder="placeholder" :autofocus="autofocus" :autocomplete="autocomplete" :disabled="disabled" :readonly="readonly" :value="valueProxy" @input="onInput"/>

		<template #append>
			<BaseIcon v-if="clearable && !disabled && !readonly && (valueProxy ?? '') !== ''" class="bf-icon clearable" name="mdi-close" @mousedown.prevent @click.prevent.stop="valueProxy = ''"/>
			<BaseIcon v-if="type === 'password'" class="bf-icon action" size="1.4em" :name="isSecret ? 'mdi-eye-off' : 'mdi-eye'" @click="isSecret = !isSecret"/>
			<BaseIcon v-else-if="appendIcon" class="bf-icon" size="1.4em" :name="appendIcon"/>
			<BaseButton v-if="button" @click="onSubmit" variant="secondary">{{ button }}</BaseButton>
		</template>
	</BaseField>
</template>

<script lang="ts">
import { defineComponent, type PropType } from 'vue';
import BaseButton from '~/components/common/base/BaseButton.vue';
import BaseField from '~/components/common/base/BaseField.vue';
import BaseIcon from '~/components/common/base/BaseIcon.vue';
const MASK_TOKENS: Record<string, RegExp> = {
	'#': /\d/,
	'A': /[a-zA-Z]/,
	'*': /./
};

export default defineComponent({
	// TODO: добавить .lazy директиву
	name: 'BaseTextBox',
	components: { BaseButton, BaseField, BaseIcon },
	emits: ['update:modelValue', 'submit'],
	props: {
		modelValue: {
			type: [String, Number] as PropType<string | number | undefined>,
		},
		name: String,
		label: String,
		prependIcon: String,
		appendIcon: String,
		autofocus: Boolean,
		autocomplete: String,
		disabled: Boolean,
		readonly: Boolean,
		clearable: Boolean,
		placeholder: String,
		type: {
			type: String as () => 'text' | 'password' | 'color'
				| 'date' | 'datetime'
				| 'datetime-local' | 'month' | 'tel'
				| 'time' | 'url' | 'week' | 'email' | 'number',
			default: 'text'
		},
		button: String,
		error: String as () => string | null | undefined,
		mask: String // пример: "+996 (###) ## ## ##" (# — цифра, A — буква, * — любой символ)
	},
	data() {
		return {
			innerValue: (this.modelValue ?? '') as string | number,
			isSecret: false,
		};
	},
	computed: {
		// Универсальный прокси: если передан v-model — читаем/пишем через проп/эмит,
		// иначе — работаем с внутренним состоянием.
		valueProxy: {
			get(): string | number {
				return this.modelValue !== undefined ? this.modelValue : this.innerValue;
			},
			set(v: string | number) {
				this.innerValue = v;
				// Всегда эмитим обновление, чтобы родитель получил значение даже при стартовом undefined.
				this.$emit('update:modelValue', v);
			}
		}
	},
	methods: {
		applyMask(value: string) {
			if (!this.mask) return value;

			const mask = this.mask;
			const input = value ?? '';
			let maskedValue = '';
			let maskIndex = 0;
			let inputIndex = 0;

			while (maskIndex < mask.length && inputIndex < input.length) {
				const maskChar = mask[maskIndex]!;
				const inputChar = input[inputIndex]!;
				const tokenRegex = MASK_TOKENS[maskChar];

				if(tokenRegex) {
					if (tokenRegex.test(inputChar)) {
						maskedValue += inputChar;
						maskIndex++;
					}
					inputIndex++;
				} else {
					maskedValue += maskChar; // Статический символ маски (скобки, пробелы и т.п.)
					if (inputChar === maskChar) {
						inputIndex++;
					}
					maskIndex++;
				}
			}

			return maskedValue;
		},
		onSubmit(event: KeyboardEvent) {
			const valueCopy = this.modelValue !== undefined ? this.modelValue : this.innerValue;
			this.$emit('submit', valueCopy, event);
		},
		onInput(event: Event) {
			const val = (event.target as HTMLInputElement)?.value ?? '';
			const masked = this.mask ? this.applyMask(val) : val;
			if (this.mask && event.target) {
				(event.target as HTMLInputElement).value = masked;
			}

			this.valueProxy = this.type === 'number' && !this.mask && masked !== '' ? Number(masked) : masked;
		}
	},
	created() {
		this.isSecret = this.type === 'password';
	},
	watch: {
		// Если родитель всё же начал менять modelValue — синхронизируем стартовое внутреннее значение
		modelValue(newVal) {
			if (newVal !== undefined) {
				const raw = typeof newVal === 'number' ? String(newVal) : (newVal as string);
				this.innerValue = this.mask ? this.applyMask(raw) : (newVal as string | number);
			}
		}
	}
	});
</script>
