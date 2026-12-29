<template>
	<form class="group-edit-modal" @submit.prevent="save">
		<div v-if="error" class="gem-error">{{ error }}</div>

		<div class="gem-grid">
			<BaseTextBox v-model="form.name" label="Название" :error="nameError" autofocus/>
			<BaseTextBox v-model="form.icon" label="Иконка" placeholder="mdi-account-group" :prependIcon="form.icon || undefined"/>
			<BaseTextBox v-model="form.description" class="gem-wide" label="Описание"/>
		</div>

		<footer class="gem-footer">
			<BaseButton prependIcon="mdi-content-save" :disabled="loading" @click="save">{{ group ? 'Сохранить' : 'Создать' }}</BaseButton>
			<BaseButton variant="secondary" prependIcon="mdi-close" :disabled="loading" @click="close(null)">Отмена</BaseButton>
		</footer>
	</form>
</template>

<script lang="ts" setup>
import BaseButton from '~/components/common/base/BaseButton.vue';
import BaseTextBox from '~/components/common/base/BaseTextBox.vue';
import { useAccessStore, type AccessGroup } from '~/stores/AccessStore';

/**
 * Создание (payload.group не передан) и редактирование группы: название, иконка, описание.
 * Сохраняет сама и закрывается с группой; при ошибке остаётся открытой и показывает её.
 */
const props = defineProps<{
	payload?: { group?: AccessGroup };
}>();

const access = useAccessStore();
const group = props.payload?.group;

const form = reactive({
	name: group?.name ?? '',
	icon: group?.icon ?? '',
	description: group?.description ?? '',
});
const nameError = ref('');
const error = ref('');
const loading = ref(false);

async function save() {
	if(loading.value) return; // BaseButton disabled только красит кнопку, клик всё равно приходит
	nameError.value = form.name.trim() ? '' : 'Обязательное поле';
	if(nameError.value) return;

	loading.value = true;
	error.value = '';
	try {
		const dto = { name: form.name.trim(), icon: form.icon.trim() || null, description: form.description.trim() || null };
		close(group ? await access.updateGroup(group.id, dto) : await access.createGroup(dto));
	}
	catch(e) {
		error.value = e instanceof Error ? e.message : 'Ошибка запроса';
	}
	finally {
		loading.value = false;
	}
}

function close(result: AccessGroup | null) {
	useAppStore().modals.pop()?.resolve?.(result);
}
</script>

<style lang="scss">
.group-edit-modal {
	display: flex;
	flex-direction: column;
	gap: 1em;

	.gem-error {
		padding: 10px 12px;
		border-radius: 8px;
		background: #f8e7e7;
		color: #d32f2f;
		font-size: 13px;
	}

	.gem-grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(200px, 1fr));
		gap: 1em;

		.gem-wide {
			grid-column: 1 / -1;
		}
	}

	.gem-footer {
		display: flex;
		justify-content: flex-end;
		gap: .7em;
	}
}
</style>
