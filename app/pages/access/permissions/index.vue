<template>
	<section class="access-permissions-page">
		<NavBreadcrumbs/>

		<div class="app-header">
			<h1 class="app-title">Права</h1>
			<div class="app-header-actions">
				<BaseTextBox v-model="find" placeholder="Ключ или название" prependIcon="mdi-magnify" autocomplete="off"/>
				<BaseButton :prependIcon="isCreating ? 'mdi-close' : 'mdi-plus'" @click="toggleCreate">{{ isCreating ? 'Закрыть' : 'Создать право' }}</BaseButton>
			</div>
		</div>

		<div class="app-hint">
			Ключи прав и модификаторов задаются при создании и потом не меняются: на них ссылается код (<code>@HasPermission('KEY')</code>).
			Право можно завести заранее, до кода. Удаления нет: удалённый ключ молча сломал бы проверки. Выдаются права группам - в карточке группы.
		</div>

		<div v-if="error" class="app-error">{{ error }}</div>

		<BaseIsland v-if="isCreating" title="Новое право" prependIcon="mdi-shield-plus">
			<form class="app-edit" @submit.prevent="createPermission">
				<div class="app-edit-grid wide">
					<BaseTextBox v-model="form.key" label="Ключ" placeholder="JIRA_TASKS" :error="form.keyError"/>
					<BaseTextBox v-model="form.name" label="Название" :error="form.nameError"/>
					<BaseTextBox v-model="form.description" label="Описание"/>
				</div>
				<div class="app-edit-actions">
					<BaseButton prependIcon="mdi-content-save" :disabled="isSaving" @click="createPermission">Создать</BaseButton>
				</div>
			</form>
		</BaseIsland>

		<div class="app-list">
			<BaseIsland v-for="permission of filtered" :key="permission.id">
				<div v-if="editingId !== permission.id" class="app-item">
					<div class="app-item-main">
						<div class="app-item-name">
							{{ permission.name }}
							<code class="app-key">{{ permission.key }}</code>
						</div>
						<div class="app-sub">{{ permission.description || 'без описания' }}</div>

						<div v-if="permission.modifiers.length" class="app-modifiers">
							<span class="app-label">Модификаторы:</span>
							<span v-for="modifier of permission.modifiers" :key="modifier.key" class="app-modifier" :title="modifier.description ?? ''">
								{{ modifier.name }} <code class="app-key">{{ modifier.key }}</code>
							</span>
						</div>

						<div class="app-groups">
							<span class="app-label">Выдано группам:</span>
							<NuxtLink
								v-for="group of permission.groups" :key="group.id"
								:to="`/access/groups/${group.id}`"
								:class="['app-group', { inactive: !group.isActive }]"
								:title="group.isActive ? undefined : 'Группа отключена: право через неё не выдаётся'"
							>
								{{ group.name }} · {{ LEVEL_LABELS[group.level].toLowerCase() }}{{ group.modifiers.length ? ` + ${group.modifiers.join(', ')}` : '' }}
							</NuxtLink>
							<span v-if="!permission.groups?.length" class="app-sub">никому</span>
						</div>
					</div>
					<BaseButton variant="secondary" prependIcon="mdi-pencil" title="Изменить" @click="startEdit(permission)"/>
				</div>

				<!-- Подписи права и модификаторов, новые модификаторы; всё сохраняется одной кнопкой -->
				<form v-else class="app-edit" @submit.prevent="saveEdit">
					<div class="app-edit-grid">
						<BaseTextBox v-model="edit.name" label="Название" :error="edit.nameError"/>
						<BaseTextBox v-model="edit.description" label="Описание"/>
					</div>

					<div class="app-edit-modifiers">
						<span class="app-label">Модификаторы</span>
						<div v-for="modifier of edit.modifiers" :key="modifier.key" class="app-edit-grid wide">
							<BaseTextBox :modelValue="modifier.key" label="Ключ" readonly/>
							<BaseTextBox v-model="modifier.name" label="Название"/>
							<BaseTextBox v-model="modifier.description" label="Описание"/>
						</div>
						<div v-for="(modifier, index) of edit.added" :key="index" class="app-edit-grid wide added">
							<BaseTextBox v-model="modifier.key" label="Ключ" placeholder="CORRECT_DOWN"/>
							<BaseTextBox v-model="modifier.name" label="Название"/>
							<div class="app-edit-row">
								<BaseTextBox v-model="modifier.description" class="app-edit-grow" label="Описание"/>
								<BaseButton variant="secondary" color="#d32f2f" prependIcon="mdi-close" title="Не добавлять" @click="edit.added.splice(index, 1)"/>
							</div>
						</div>
						<div>
							<BaseButton variant="secondary" prependIcon="mdi-plus" @click="edit.added.push({ key: '', name: '', description: '' })">Добавить модификатор</BaseButton>
						</div>
					</div>

					<div v-if="edit.error" class="app-error">{{ edit.error }}</div>
					<div class="app-edit-actions">
						<BaseButton prependIcon="mdi-content-save" :disabled="isSaving" @click="saveEdit">Сохранить</BaseButton>
						<BaseButton variant="secondary" @click="editingId = null">Отмена</BaseButton>
					</div>
				</form>
			</BaseIsland>
		</div>
	</section>
</template>

<script lang="ts" setup>
import NavBreadcrumbs from '~/components/NavBreadcrumbs.vue';
import BaseButton from '~/components/common/base/BaseButton.vue';
import BaseIsland from '~/components/common/base/BaseIsland.vue';
import BaseTextBox from '~/components/common/base/BaseTextBox.vue';
import { LEVEL_LABELS, useAccessStore, type AccessModifier, type AccessPermission } from '~/stores/AccessStore';

definePageMeta({
	layout: 'sidebar'
});

// Как на бэке: READINGS, JIRA_TASKS, CORRECT_DOWN
const KEY_PATTERN = /^[A-Z][A-Z0-9_]*$/;
const KEY_ERROR = 'Латиница в верхнем регистре, цифры и _, начинается с буквы';

/** Модификатор в форме: описание - строка поля, пустая уходит как null */
type ModifierDraft = AccessModifier & { description: string };

const access = useAccessStore();
const find = ref('');
const error = ref('');
const isSaving = ref(false);

onMounted(async () => {
	try {
		await access.loadPermissions(true);
	}
	catch(e) {
		error.value = e instanceof Error ? e.message : 'Ошибка запроса';
	}
});

// Справочник небольшой - фильтруем на месте, без запроса на каждый символ
const filtered = computed(() => access.permissions.filter(p =>
	!find.value || [p.key, p.name].some(value => value.toLowerCase().includes(find.value.toLowerCase())),
));

// ---------- создание ----------

const isCreating = ref(false);
const form = reactive({ key: '', name: '', description: '', keyError: '', nameError: '' });

function toggleCreate() {
	isCreating.value = !isCreating.value;
	Object.assign(form, { key: '', name: '', description: '', keyError: '', nameError: '' });
}

async function createPermission() {
	// Ключ пишут как удобно, приводим к виду из кода
	form.key = form.key.trim().toUpperCase();
	form.keyError = KEY_PATTERN.test(form.key) ? '' : KEY_ERROR;
	form.nameError = form.name.trim() ? '' : 'Обязательное поле';
	if(form.keyError || form.nameError || isSaving.value) return;

	isSaving.value = true;
	try {
		await access.createPermission({ key: form.key, name: form.name.trim(), description: form.description.trim() || null });
		toggleCreate();
	}
	catch(e) {
		form.keyError = e instanceof Error ? e.message : 'Ошибка запроса';
	}
	finally {
		isSaving.value = false;
	}
}

// ---------- редактирование ----------

const editingId = ref<number | null>(null);
const edit = reactive({
	name: '',
	description: '',
	nameError: '',
	error: '',
	/** Существующие модификаторы: меняются только подписи */
	modifiers: [] as ModifierDraft[],
	/** Новые, ещё не созданные */
	added: [] as ModifierDraft[],
});

function startEdit(permission: AccessPermission) {
	Object.assign(edit, {
		name: permission.name,
		description: permission.description ?? '',
		nameError: '',
		error: '',
		modifiers: permission.modifiers.map(modifier => ({ ...modifier, description: modifier.description ?? '' })),
		added: [],
	});
	editingId.value = permission.id;
}

/** Отправляем только изменённое. При ошибке созданное уже не теряется: оно уходит из черновика в справочник */
async function saveEdit() {
	const permission = access.permissions.find(p => p.id === editingId.value)!;
	edit.added.forEach(modifier => modifier.key = modifier.key.trim().toUpperCase());
	edit.nameError = edit.name.trim() ? '' : 'Обязательное поле';
	const invalid = edit.added.find(modifier => !KEY_PATTERN.test(modifier.key) || !modifier.name.trim());
	edit.error = invalid ? `Новый модификатор «${invalid.key || 'без ключа'}»: нужен ключ (${KEY_ERROR.toLowerCase()}) и название` : '';
	if(edit.nameError || edit.error || isSaving.value) return;

	isSaving.value = true;
	try {
		const description = edit.description.trim() || null;
		if(edit.name.trim() !== permission.name || description !== permission.description) {
			await access.updatePermission(permission.id, { name: edit.name.trim(), description });
		}
		for(const modifier of edit.modifiers) {
			const saved = permission.modifiers.find(m => m.key === modifier.key)!;
			const changes = { name: modifier.name.trim() || saved.name, description: modifier.description.trim() || null };
			if(changes.name !== saved.name || changes.description !== saved.description) await access.updateModifier(permission.id, modifier.key, changes);
		}
		while(edit.added.length) {
			const modifier = edit.added[0]!;
			await access.createModifier(permission.id, { key: modifier.key, name: modifier.name.trim(), description: modifier.description.trim() || null });
			edit.added.shift();
		}
		editingId.value = null;
	}
	catch(e) {
		edit.error = e instanceof Error ? e.message : 'Ошибка запроса';
	}
	finally {
		isSaving.value = false;
	}
}
</script>

<style lang="scss">
.access-permissions-page {
	display: flex;
	flex-direction: column;
	gap: 1em;
	color: #172b4d;

	.app-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1em;

		.app-title {
			margin: 0;
			font-size: 28px;
			line-height: 1.2em;
		}

		.app-header-actions {
			display: flex;
			align-items: center;
			gap: .7em;
		}
	}

	.app-hint {
		padding: .7em 1em;
		border-radius: 8px;
		background: #f8fafc;
		color: #525252;
		font-size: .85em;
	}

	.app-error {
		padding: 10px 12px;
		border-radius: 8px;
		background: #f8e7e7;
		color: #d32f2f;
		font-size: 13px;
	}

	.app-key {
		margin-left: .4em;
		padding: .1em .5em;
		border-radius: 4px;
		background: #f1f5f9;
		color: #64748b;
		font-size: .75em;
		font-weight: 400;
	}

	.app-sub {
		color: #737373;
		font-size: .9em;
	}

	.app-label {
		color: #a3a3a3;
		font-size: .85em;
	}

	.app-list {
		display: flex;
		flex-direction: column;
		gap: .8em;

		.app-item {
			display: flex;
			align-items: flex-start;
			gap: 1em;

			.app-item-main {
				display: flex;
				flex-direction: column;
				gap: .4em;
				flex: auto 1 1;

				.app-item-name {
					font-size: 1.1rem;
					font-weight: 700;
				}

				.app-modifiers,
				.app-groups {
					display: flex;
					align-items: center;
					gap: .5em;
					flex-wrap: wrap;
				}

				.app-modifier {
					padding: .15em .6em;
					border-radius: 999px;
					background: #fff7ed;
					color: #9a3412;
					font-size: .85em;
				}

				.app-group {
					padding: .15em .7em;
					border-radius: 999px;
					background: #eef4ff;
					color: #114bc8;
					font-size: .85em;
					text-decoration: none;

					&:hover {
						background: #dbe7ff;
					}

					&.inactive {
						background: #f1f5f9;
						color: #a3a3a3;
						text-decoration: line-through;
					}
				}
			}
		}
	}

	// И в карточке права, и в форме создания
	.app-edit {
		display: flex;
		flex-direction: column;
		gap: 1em;

		.app-edit-grid {
			display: grid;
			grid-template-columns: 1fr 2fr;
			gap: 1em;

			&.wide {
				grid-template-columns: 1fr 1fr 2fr;
			}
		}

		.app-edit-modifiers {
			display: flex;
			flex-direction: column;
			gap: .7em;

			.app-edit-grid {
				&.added {
					padding: .5em;
					border-radius: 8px;
					background: #f0fdf4;
				}

				.app-edit-row {
					display: flex;
					align-items: flex-end;
					gap: .5em;

					.app-edit-grow {
						flex: 1 1 auto;
					}
				}
			}
		}

		.app-edit-actions {
			display: flex;
			gap: .7em;
		}
	}
}
</style>
