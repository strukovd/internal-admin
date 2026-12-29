<template>
	<section class="access-apps-page">
		<NavBreadcrumbs/>

		<div class="aap-header">
			<h1 class="aap-title">Приложения</h1>
			<div class="aap-header-actions">
				<BaseTextBox v-model="find" placeholder="Ключ или название" prependIcon="mdi-magnify" autocomplete="off"/>
				<BaseButton prependIcon="mdi-plus" @click="openEdit()">Добавить приложение</BaseButton>
			</div>
		</div>

		<div class="aap-hint">
			Приложения, из которых входят пользователи. Ключ приложение передаёт при входе, он попадает в токен - по нему видно, откуда вход.
			Права к приложениям не привязаны. Отключённое приложение не может войти и обновить токен; удаления нет - ключ зашит в само приложение.
		</div>

		<div v-if="message" :class="['aap-message', message.type]">
			<BaseIcon :name="message.type === 'error' ? 'mdi-alert-circle' : 'mdi-check-circle'" size="1.2em"/>
			<span>{{ message.text }}</span>
		</div>

		<BaseIsland>
			<BaseTable :columns="columns" :rows="filtered" :loading="isLoading">
				<template #cell.name="{ row }">
					<div class="aap-name">
						{{ row.name }}
						<span v-if="row.key === currentApp" class="aap-current">вы здесь</span>
					</div>
					<div class="aap-sub">{{ row.description || 'без описания' }}</div>
				</template>

				<template #cell.key="{ value }">
					<code class="aap-key">{{ value }}</code>
				</template>

				<template #cell.isActive="{ value }">
					<span :class="['aap-status', { inactive: !value }]">{{ value ? 'Вход открыт' : 'Отключено' }}</span>
				</template>

				<template #cell.created="{ value }">
					<span class="aap-sub">{{ new Date(String(value)).toLocaleDateString('ru-RU') }}</span>
				</template>

				<!-- Своё приложение не отключить: бэк откажет, иначе админ выкинул бы сам себя -->
				<template #cell.actions="{ row }">
					<div class="aap-actions">
						<BaseButton variant="secondary" prependIcon="mdi-pencil" title="Изменить" @click="openEdit(row as AccessApp)"/>
						<BaseButton
							v-if="row.key !== currentApp"
							variant="secondary"
							:color="row.isActive ? '#d32f2f' : undefined"
							:prependIcon="row.isActive ? 'mdi-pause-circle-outline' : 'mdi-play-circle-outline'"
							:title="row.isActive ? 'Отключить вход' : 'Включить вход'"
							@click="toggleActive(row as AccessApp)"
						/>
					</div>
				</template>
			</BaseTable>
		</BaseIsland>
	</section>
</template>

<script lang="ts" setup>
import NavBreadcrumbs from '~/components/NavBreadcrumbs.vue';
import BaseButton from '~/components/common/base/BaseButton.vue';
import BaseIcon from '~/components/common/base/BaseIcon.vue';
import BaseIsland from '~/components/common/base/BaseIsland.vue';
import BaseTable from '~/components/common/base/BaseTable.vue';
import BaseTextBox from '~/components/common/base/BaseTextBox.vue';
import { useAccessStore, type AccessApp } from '~/stores/AccessStore';

definePageMeta({
	layout: 'sidebar'
});

const access = useAccessStore();
const { $modal } = useNuxtApp();
/** Через это приложение вошёл текущий админ */
const currentApp = String(useRuntimeConfig().public.AUTH_HANDLER_APP);

const columns = [
	{ key: 'name', label: 'Приложение' },
	{ key: 'key', label: 'Ключ' },
	{ key: 'isActive', label: 'Статус' },
	{ key: 'created', label: 'Добавлено' },
	{ key: 'actions', label: '', width: '1%' },
];

const apps = ref<AccessApp[]>([]);
const isLoading = ref(false);
const find = ref('');
const message = ref<{ type: 'success' | 'error'; text: string } | null>(null);

// Справочник небольшой - фильтруем на месте, без запроса на каждый символ
const filtered = computed(() => apps.value.filter(app =>
	!find.value || [app.key, app.name].some(value => value.toLowerCase().includes(find.value.toLowerCase())),
));

onMounted(fetchApps);

async function fetchApps() {
	isLoading.value = true;
	try {
		apps.value = (await access.listApps({ size: 500 })).content;
	}
	catch(error) {
		showError(error);
	}
	finally {
		isLoading.value = false;
	}
}

async function openEdit(app?: AccessApp) {
	const saved: AccessApp | null = await $modal.show('AppEdit', { title: app ? `Приложение: ${app.key}` : 'Новое приложение', payload: { app }, nonCloseable: true });
	if(!saved) return;
	showSuccess(app ? 'Изменения сохранены' : `Приложение ${saved.key} добавлено`);
	await fetchApps();
}

async function toggleActive(app: AccessApp) {
	if(app.isActive) {
		const confirmed = await $modal.show('ConfirmModal', { payload: { title: 'Отключить вход?', description: `${app.name} (${app.key}): войти и обновить токен из него станет нельзя` } });
		if(!confirmed) return;
	}
	try {
		await access.updateApp(app.id, { isActive: !app.isActive });
		showSuccess(app.isActive ? `Вход из ${app.key} отключён` : `Вход из ${app.key} включён`);
		await fetchApps();
	}
	catch(error) {
		showError(error);
	}
}

function showSuccess(text: string) {
	message.value = { type: 'success', text };
}

function showError(error: unknown) {
	message.value = { type: 'error', text: error instanceof Error ? error.message : 'Ошибка запроса' };
}
</script>

<style lang="scss">
.access-apps-page {
	display: flex;
	flex-direction: column;
	gap: 1em;
	color: #172b4d;

	.aap-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1em;

		.aap-title {
			margin: 0;
			font-size: 28px;
			line-height: 1.2em;
		}

		.aap-header-actions {
			display: flex;
			align-items: center;
			gap: .7em;
		}
	}

	.aap-hint {
		padding: .7em 1em;
		border-radius: 8px;
		background: #f8fafc;
		color: #525252;
		font-size: .85em;
	}

	.aap-message {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 10px 12px;
		border-radius: 8px;
		font-size: 13px;

		&.success {
			background: #e7f8ef;
			color: #058039;
		}

		&.error {
			background: #f8e7e7;
			color: #d32f2f;
		}
	}

	.aap-name {
		font-weight: 600;

		.aap-current {
			margin-left: .5em;
			padding: .1em .6em;
			border-radius: 999px;
			background: #eef4ff;
			color: #114bc8;
			font-size: .75em;
			font-weight: 400;
		}
	}

	.aap-sub {
		color: #737373;
		font-size: .9em;
		white-space: normal;
	}

	.aap-key {
		padding: .1em .5em;
		border-radius: 4px;
		background: #f1f5f9;
		color: #64748b;
		font-size: .85em;
	}

	.aap-status {
		padding: .2em .8em;
		border-radius: 999px;
		background: #e7f8ef;
		color: #058039;
		font-size: .85em;
		font-weight: 600;

		&.inactive {
			background: #f1f5f9;
			color: #737373;
		}
	}

	.aap-actions {
		display: flex;
		gap: .4em;
	}
}
</style>
