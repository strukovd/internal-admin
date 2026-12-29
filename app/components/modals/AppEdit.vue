<template>
	<form class="app-edit-modal" @submit.prevent="save">
		<div v-if="error" class="aem-error">{{ error }}</div>

		<div class="aem-grid">
			<BaseTextBox v-model="form.key" label="Ключ" placeholder="PORTAL" :readonly="Boolean(app)" :error="keyError" :autofocus="!app"/>
			<BaseTextBox v-model="form.name" label="Название" :error="nameError" :autofocus="Boolean(app)"/>
			<BaseTextBox v-model="form.description" class="aem-wide" label="Описание"/>
		</div>

		<footer class="aem-footer">
			<span class="aem-hint">Ключ потом не меняется: его передаёт приложение при входе</span>
			<BaseButton prependIcon="mdi-content-save" :disabled="loading" @click="save">{{ app ? 'Сохранить' : 'Создать' }}</BaseButton>
			<BaseButton variant="secondary" prependIcon="mdi-close" :disabled="loading" @click="close(null)">Отмена</BaseButton>
		</footer>
	</form>
</template>

<script lang="ts" setup>
import BaseButton from '~/components/common/base/BaseButton.vue';
import BaseTextBox from '~/components/common/base/BaseTextBox.vue';
import { useAccessStore, type AccessApp } from '~/stores/AccessStore';

/**
 * Создание (payload.app не передан) и редактирование приложения: ключ только при создании, дальше - подписи.
 * Включение и отключение - кнопкой в списке. Сохраняет сама и закрывается с приложением.
 */
const props = defineProps<{
	payload?: { app?: AccessApp };
}>();

// Как на бэке: INTERNAL_ADMIN, PORTAL
const KEY_PATTERN = /^[A-Z][A-Z0-9_]*$/;

const access = useAccessStore();
const app = props.payload?.app;

const form = reactive({
	key: app?.key ?? '',
	name: app?.name ?? '',
	description: app?.description ?? '',
});
const keyError = ref('');
const nameError = ref('');
const error = ref('');
const loading = ref(false);

async function save() {
	if(loading.value) return; // BaseButton disabled только красит кнопку, клик всё равно приходит
	// Ключ пишут как удобно, приводим к виду из кода
	form.key = form.key.trim().toUpperCase();
	keyError.value = KEY_PATTERN.test(form.key) ? '' : 'Латиница в верхнем регистре, цифры и _, начинается с буквы';
	nameError.value = form.name.trim() ? '' : 'Обязательное поле';
	if(keyError.value || nameError.value) return;

	loading.value = true;
	error.value = '';
	try {
		const dto = { name: form.name.trim(), description: form.description.trim() || null };
		close(app ? await access.updateApp(app.id, dto) : await access.createApp({ key: form.key, ...dto }));
	}
	catch(e) {
		error.value = e instanceof Error ? e.message : 'Ошибка запроса';
	}
	finally {
		loading.value = false;
	}
}

function close(result: AccessApp | null) {
	useAppStore().modals.pop()?.resolve?.(result);
}
</script>

<style lang="scss">
.app-edit-modal {
	display: flex;
	flex-direction: column;
	gap: 1em;

	.aem-error {
		padding: 10px 12px;
		border-radius: 8px;
		background: #f8e7e7;
		color: #d32f2f;
		font-size: 13px;
	}

	.aem-grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(200px, 1fr));
		gap: 1em;

		.aem-wide {
			grid-column: 1 / -1;
		}
	}

	.aem-footer {
		display: flex;
		align-items: center;
		justify-content: flex-end;
		gap: .7em;

		.aem-hint {
			flex: 1 1 auto;
			color: #a3a3a3;
			font-size: .8em;
		}
	}
}
</style>
