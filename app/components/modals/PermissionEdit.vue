<template>
	<form class="permission-edit-modal" @submit.prevent="save">
		<div v-if="error" class="pem-error">{{ error }}</div>

		<div class="pem-grid">
			<BaseTextBox v-model="form.key" label="Ключ" placeholder="JIRA_TASKS" :readonly="Boolean(permissionId)" :error="keyError" :autofocus="!permissionId"/>
			<BaseTextBox v-model="form.name" label="Название" :error="nameError" :autofocus="Boolean(permissionId)"/>
			<BaseTextBox v-model="form.description" class="pem-wide" label="Описание"/>
		</div>

		<!-- Существующие: меняются только подписи. Новые - ещё не созданные, ключ задаётся один раз -->
		<section class="pem-modifiers">
			<div class="pem-label">Модификаторы</div>
			<div v-for="modifier of modifiers" :key="modifier.key" class="pem-modifier">
				<BaseTextBox :modelValue="modifier.key" label="Ключ" readonly/>
				<BaseTextBox v-model="modifier.name" label="Название"/>
				<BaseTextBox v-model="modifier.description" label="Описание"/>
			</div>
			<div v-for="(modifier, index) of added" :key="index" class="pem-modifier added">
				<BaseTextBox v-model="modifier.key" label="Ключ" placeholder="CORRECT_DOWN"/>
				<BaseTextBox v-model="modifier.name" label="Название"/>
				<div class="pem-row">
					<BaseTextBox v-model="modifier.description" class="pem-grow" label="Описание"/>
					<BaseButton variant="secondary" color="#d32f2f" prependIcon="mdi-close" title="Не добавлять" @click="added.splice(index, 1)"/>
				</div>
			</div>
			<div>
				<BaseButton variant="secondary" prependIcon="mdi-plus" @click="added.push({ key: '', name: '', description: '' })">Добавить модификатор</BaseButton>
			</div>
		</section>

		<footer class="pem-footer">
			<span class="pem-hint">Ключи потом не меняются: на них ссылается код (@HasPermission('KEY'))</span>
			<BaseButton prependIcon="mdi-content-save" :disabled="loading" @click="save">{{ permissionId ? 'Сохранить' : 'Создать' }}</BaseButton>
			<BaseButton variant="secondary" prependIcon="mdi-close" :disabled="loading" @click="close">Отмена</BaseButton>
		</footer>
	</form>
</template>

<script lang="ts" setup>
import BaseButton from '~/components/common/base/BaseButton.vue';
import BaseTextBox from '~/components/common/base/BaseTextBox.vue';
import { useAccessStore, type AccessModifier, type AccessPermission } from '~/stores/AccessStore';

/**
 * Создание (payload.permission не передан) и редактирование права вместе с модификаторами.
 * Сохраняет сама (справочник в сторе обновляется) и закрывается с правом.
 * Отправляется только изменённое. Если часть уже сохранилась, а дальше ошибка - окно остаётся открытым
 * в режиме правки: повторное «Сохранить» не создаст то же самое ещё раз.
 */
const props = defineProps<{
	payload?: { permission?: AccessPermission };
}>();

// Как на бэке: READINGS, JIRA_TASKS, CORRECT_DOWN
const KEY_PATTERN = /^[A-Z][A-Z0-9_]*$/;
const KEY_ERROR = 'Латиница в верхнем регистре, цифры и _, начинается с буквы';

/** Модификатор в форме: описание - строка поля, пустая уходит как null */
type ModifierDraft = AccessModifier & { description: string };

const access = useAccessStore();
const source = props.payload?.permission;
/** Есть после создания: дальше окно работает как правка */
const permissionId = ref(source?.id ?? null);

const form = reactive({
	key: source?.key ?? '',
	name: source?.name ?? '',
	description: source?.description ?? '',
});
const modifiers = ref<ModifierDraft[]>((source?.modifiers ?? []).map(modifier => ({ ...modifier, description: modifier.description ?? '' })));
const added = ref<ModifierDraft[]>([]);
const keyError = ref('');
const nameError = ref('');
const error = ref('');
const loading = ref(false);

async function save() {
	if(loading.value) return; // BaseButton disabled только красит кнопку, клик всё равно приходит
	// Ключи пишут как удобно, приводим к виду из кода
	form.key = form.key.trim().toUpperCase();
	added.value.forEach(modifier => modifier.key = modifier.key.trim().toUpperCase());
	keyError.value = KEY_PATTERN.test(form.key) ? '' : KEY_ERROR;
	nameError.value = form.name.trim() ? '' : 'Обязательное поле';
	const invalid = added.value.find(modifier => !KEY_PATTERN.test(modifier.key) || !modifier.name.trim());
	error.value = invalid ? `Новый модификатор «${invalid.key || 'без ключа'}»: нужен ключ (${KEY_ERROR.toLowerCase()}) и название` : '';
	if(keyError.value || nameError.value || error.value) return;

	loading.value = true;
	try {
		const description = form.description.trim() || null;
		if(!permissionId.value) {
			permissionId.value = (await access.createPermission({ key: form.key, name: form.name.trim(), description })).id;
		}
		const permission = access.permissions.find(p => p.id === permissionId.value)!;
		if(form.name.trim() !== permission.name || description !== permission.description) {
			await access.updatePermission(permission.id, { name: form.name.trim(), description });
		}
		for(const modifier of modifiers.value) {
			const saved = permission.modifiers.find(m => m.key === modifier.key)!;
			const changes = { name: modifier.name.trim() || saved.name, description: modifier.description.trim() || null };
			if(changes.name !== saved.name || changes.description !== saved.description) await access.updateModifier(permission.id, modifier.key, changes);
		}
		// Созданный уходит из новых в существующие: при ошибке на следующем он не создастся повторно
		while(added.value.length) {
			const modifier = added.value[0]!;
			const created = await access.createModifier(permission.id, { key: modifier.key, name: modifier.name.trim(), description: modifier.description.trim() || null });
			modifiers.value.push({ ...created, description: created.description ?? '' });
			added.value.shift();
		}
		useAppStore().modals.pop()?.resolve?.(permission);
	}
	catch(e) {
		error.value = e instanceof Error ? e.message : 'Ошибка запроса';
	}
	finally {
		loading.value = false;
	}
}

function close() {
	useAppStore().modals.pop()?.resolve?.(null);
}
</script>

<style lang="scss">
.permission-edit-modal {
	display: flex;
	flex-direction: column;
	gap: 1em;

	.pem-error {
		padding: 10px 12px;
		border-radius: 8px;
		background: #f8e7e7;
		color: #d32f2f;
		font-size: 13px;
	}

	.pem-grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(200px, 1fr));
		gap: 1em;

		.pem-wide {
			grid-column: 1 / -1;
		}
	}

	.pem-modifiers {
		display: flex;
		flex-direction: column;
		gap: .7em;

		.pem-label {
			color: #737373;
			font-size: .9em;
		}

		.pem-modifier {
			display: grid;
			grid-template-columns: 1fr 1fr 1.5fr;
			gap: .7em;

			&.added {
				padding: .5em;
				border-radius: 8px;
				background: #f0fdf4;
			}

			.pem-row {
				display: flex;
				align-items: flex-end;
				gap: .5em;

				.pem-grow {
					flex: 1 1 auto;
				}
			}
		}
	}

	.pem-footer {
		display: flex;
		align-items: center;
		justify-content: flex-end;
		gap: .7em;

		.pem-hint {
			flex: 1 1 auto;
			color: #a3a3a3;
			font-size: .8em;
		}
	}
}
</style>
