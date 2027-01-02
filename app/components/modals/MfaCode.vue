<template>
	<form class="mfa-code-modal" @submit.prevent="submit">
		<div class="mcm-hint">Опасные действия требуют подтверждения вторым фактором (2FA). Введите код</div>
		<div v-if="error" class="mcm-error">{{ error }}</div>

		<BaseTextBox v-model="code" label="Код" :error="codeError" :disabled="blocked" autofocus autocomplete="one-time-code"/>

		<footer class="mcm-footer">
			<BaseButton prependIcon="mdi-shield-check" :disabled="loading || blocked" @click="submit">Подтвердить</BaseButton>
			<BaseButton variant="secondary" prependIcon="mdi-close" :disabled="loading" @click="close(false)">Отмена</BaseButton>
		</footer>
	</form>
</template>

<script lang="ts" setup>
import BaseButton from '~/components/common/base/BaseButton.vue';
import BaseTextBox from '~/components/common/base/BaseTextBox.vue';
import { AuthError } from '~/plugins/auth';

/**
 * Ввод кода 2FA: повышает токен через $auth.elevate. Обычно открывает её $auth (onMfaRequired), когда методу нужен
 * повышенный токен, - после повышения он сам повторит запрос. Можно открыть и заранее (настройки). Закрывается с true, если токен повышен
 */
const { $auth } = useNuxtApp();
const code = ref('');
const codeError = ref('');
const error = ref('');
/** Пройти нельзя: нет способов или повышение заблокировано */
const blocked = ref(false);
const loading = ref(false);

async function submit() {
	if(loading.value || blocked.value) return; // BaseButton disabled только красит кнопку, клик всё равно приходит
	codeError.value = code.value.trim() ? '' : 'Введите код';
	if(codeError.value) return;

	loading.value = true;
	error.value = '';
	try {
		await $auth.elevate(code.value.trim());
		close(true);
	}
	catch(e) {
		// Попытки и время блокировки сервер пишет в текст. Нет способов и блокировку guard обычно отдаёт сразу, до модалки
		const reason = e instanceof AuthError ? e.reason : undefined;
		const text = e instanceof Error ? e.message : 'Ошибка запроса';
		if(reason === 'MFA_INVALID_CODE') codeError.value = text;
		else error.value = text;
		blocked.value = reason === 'MFA_LOCKED' || reason === 'MFA_NOT_ENROLLED';
	}
	finally {
		loading.value = false;
	}
}

function close(result: boolean) {
	useAppStore().modals.pop()?.resolve?.(result);
}
</script>

<style lang="scss">
.mfa-code-modal {
	display: flex;
	flex-direction: column;
	gap: 1em;

	.mcm-hint {
		color: #525252;
		font-size: 14px;
	}

	.mcm-error {
		padding: 10px 12px;
		border-radius: 8px;
		background: #f8e7e7;
		color: #d32f2f;
		font-size: 13px;
	}

	.mcm-footer {
		display: flex;
		justify-content: flex-end;
		gap: .7em;
	}
}
</style>
