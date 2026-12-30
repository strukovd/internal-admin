<template>
	<form class="mfa-method-add-modal" @submit.prevent="save">
		<div v-if="error" class="mmam-error">{{ error }}</div>

		<div class="mmam-hint">Пока доступна только тестовая заглушка: её код всегда 000000</div>
		<BaseTextBox v-model="form.label" label="Название" placeholder="Например, рабочий телефон" autofocus autocomplete="off"/>
		<BaseTextBox v-model="form.code" label="Код" :error="errors.code" autocomplete="one-time-code"/>
		<BaseTextBox v-model="form.currentPassword" type="password" label="Текущий пароль" :error="errors.currentPassword" autocomplete="current-password"/>

		<footer class="mmam-footer">
			<BaseButton prependIcon="mdi-link-variant" :disabled="loading" @click="save">Привязать</BaseButton>
			<BaseButton variant="secondary" prependIcon="mdi-close" :disabled="loading" @click="close(null)">Отмена</BaseButton>
		</footer>
	</form>
</template>

<script lang="ts" setup>
import BaseButton from '~/components/common/base/BaseButton.vue';
import BaseTextBox from '~/components/common/base/BaseTextBox.vue';
import type { MfaMethod } from '~/plugins/auth';

/**
 * Привязка своего способа 2FA. Пароль - против чужой открытой вкладки, код - что способ рабочий.
 * Если способы уже есть, сервер попросит повышение - $auth сам откроет ввод кода поверх. Закрывается со способом
 */
const { $auth } = useNuxtApp();
const form = reactive({ label: '', code: '', currentPassword: '' });
const errors = reactive({ code: '', currentPassword: '' });
const error = ref('');
const loading = ref(false);

async function save() {
	if(loading.value) return; // BaseButton disabled только красит кнопку, клик всё равно приходит
	errors.code = form.code.trim() ? '' : 'Введите код';
	errors.currentPassword = form.currentPassword ? '' : 'Введите пароль';
	if(errors.code || errors.currentPassword) return;

	loading.value = true;
	error.value = '';
	try {
		const method = await $auth.addMfaMethod({ type: 'STUB', code: form.code.trim(), currentPassword: form.currentPassword, label: form.label.trim() || undefined });
		close(method);
	}
	catch(e) {
		error.value = e instanceof Error ? e.message : 'Ошибка запроса';
	}
	finally {
		loading.value = false;
	}
}

function close(result: MfaMethod | null) {
	useAppStore().modals.pop()?.resolve?.(result);
}
</script>

<style lang="scss">
.mfa-method-add-modal {
	display: flex;
	flex-direction: column;
	gap: 1em;

	.mmam-error {
		padding: 10px 12px;
		border-radius: 8px;
		background: #f8e7e7;
		color: #d32f2f;
		font-size: 13px;
	}

	.mmam-hint {
		color: #737373;
		font-size: 13px;
	}

	.mmam-footer {
		display: flex;
		justify-content: flex-end;
		gap: .7em;
	}
}
</style>
