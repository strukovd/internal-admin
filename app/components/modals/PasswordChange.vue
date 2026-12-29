<template>
	<form class="password-change-modal" @submit.prevent="save">
		<div v-if="error" class="pcm-error">{{ error }}</div>

		<BaseTextBox v-model="form.current" type="password" label="Текущий пароль" :error="errors.current" autofocus autocomplete="current-password"/>
		<BaseTextBox v-model="form.next" type="password" label="Новый пароль" :error="errors.next" autocomplete="new-password"/>
		<BaseTextBox v-model="form.repeat" type="password" label="Новый пароль ещё раз" :error="errors.repeat" autocomplete="new-password"/>

		<div class="pcm-hint">На других устройствах после смены придётся войти заново, здесь сессия сохранится</div>

		<footer class="pcm-footer">
			<BaseButton prependIcon="mdi-lock-reset" :disabled="loading" @click="save">Сменить пароль</BaseButton>
			<BaseButton variant="secondary" prependIcon="mdi-close" :disabled="loading" @click="close(false)">Отмена</BaseButton>
		</footer>
	</form>
</template>

<script lang="ts" setup>
import BaseButton from '~/components/common/base/BaseButton.vue';
import BaseTextBox from '~/components/common/base/BaseTextBox.vue';

/** Смена своего пароля (чужой сбрасывает UserPassword). Закрывается с true после успешной смены */
const userStore = useUserStore();
const form = reactive({ current: '', next: '', repeat: '' });
const errors = reactive({ current: '', next: '', repeat: '' });
const error = ref('');
const loading = ref(false);

async function save() {
	if(loading.value) return; // BaseButton disabled только красит кнопку, клик всё равно приходит
	errors.current = form.current ? '' : 'Введите текущий пароль';
	errors.next = !form.next ? 'Введите новый пароль' : form.next === form.current ? 'Совпадает с текущим' : '';
	errors.repeat = form.repeat === form.next ? '' : 'Пароли не совпадают';
	if(errors.current || errors.next || errors.repeat) return;

	loading.value = true;
	error.value = '';
	try {
		await userStore.changePassword(form.current, form.next);
		close(true);
	}
	catch(e) {
		error.value = e instanceof Error ? e.message : 'Ошибка запроса';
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
.password-change-modal {
	display: flex;
	flex-direction: column;
	gap: 1em;
	min-width: 360px;

	.pcm-error {
		padding: 10px 12px;
		border-radius: 8px;
		background: #f8e7e7;
		color: #d32f2f;
		font-size: 13px;
	}

	.pcm-hint {
		color: #737373;
		font-size: 13px;
	}

	.pcm-footer {
		display: flex;
		justify-content: flex-end;
		gap: .7em;
	}
}
</style>
