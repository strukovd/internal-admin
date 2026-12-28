<template>
	<div class="user-permissions-modal">
		<div v-if="error" class="upr-error">{{ error }}</div>

		<BaseTable v-else :columns="columns" :rows="permissions" :loading="loading" rowKey="key">
			<template #empty>Прав нет: пользователь не состоит ни в одной включённой группе с правами</template>

			<template #cell.name="{ row }">
				<div class="upr-name">{{ row.name }}</div>
				<code class="upr-key">{{ row.key }}</code>
			</template>

			<template #cell.level="{ row }">
				<div class="upr-level">{{ LEVEL_LABELS[(row as EffectivePermission).level] }}</div>
				<div v-if="(row as EffectivePermission).modifiers.length" class="upr-modifiers">
					<span v-for="key of (row as EffectivePermission).modifiers" :key="key" class="upr-modifier" :title="key">{{ modifierName(row.key as string, key) }}</span>
				</div>
			</template>

			<!-- Группа, давшая меньше итогового уровня, бледнее: уровень пришёл не от неё -->
			<template #cell.groups="{ row }">
				<div class="upr-groups">
					<NuxtLink
						v-for="group of (row as EffectivePermission).groups" :key="group.id"
						:to="`/access/groups/${group.id}`"
						:class="['upr-group', { weaker: group.level < (row as EffectivePermission).level }]"
						@click="close"
					>
						{{ group.name }} · {{ LEVEL_LABELS[group.level].toLowerCase() }}{{ group.modifiers.length ? ` + ${group.modifiers.map(key => modifierName(row.key as string, key)).join(', ')}` : '' }}
					</NuxtLink>
				</div>
			</template>
		</BaseTable>

		<footer class="upr-footer">
			<span class="upr-hint">Так права попадут в токен при следующем входе или обновлении токена. Отключённые группы не учитываются.</span>
			<BaseButton variant="secondary" prependIcon="mdi-close" @click="close">Закрыть</BaseButton>
		</footer>
	</div>
</template>

<script lang="ts" setup>
import BaseButton from '~/components/common/base/BaseButton.vue';
import BaseTable from '~/components/common/base/BaseTable.vue';
import { LEVEL_LABELS, useAccessStore, type AccessUser, type EffectivePermission } from '~/stores/AccessStore';

/** Итоговые права пользователя и группы, из которых они пришли: ответ на «откуда у него это право» */
const props = defineProps<{
	payload: { user: AccessUser };
}>();

const access = useAccessStore();
const permissions = ref<EffectivePermission[]>([]);
const loading = ref(true);
const error = ref('');
const columns = [
	{ key: 'name', label: 'Право' },
	{ key: 'level', label: 'Итог' },
	{ key: 'groups', label: 'Откуда' },
];

onMounted(async () => {
	try {
		// Справочник - только ради названий модификаторов; без права PERMISSIONS покажем ключи
		[permissions.value] = await Promise.all([
			access.getUserPermissions(props.payload.user.id),
			access.permissions.length ? null : access.loadPermissions().catch(() => null),
		]);
	}
	catch(e) {
		error.value = e instanceof Error ? e.message : 'Ошибка запроса';
	}
	finally {
		loading.value = false;
	}
});

function modifierName(permission: string, key: string) {
	return access.permissions.find(p => p.key === permission)?.modifiers.find(m => m.key === key)?.name ?? key;
}

function close() {
	useAppStore().modals.pop()?.resolve?.(null);
}
</script>

<style lang="scss">
.user-permissions-modal {
	display: flex;
	flex-direction: column;
	gap: 1em;

	.upr-error {
		padding: 10px 12px;
		border-radius: 8px;
		background: #f8e7e7;
		color: #d32f2f;
		font-size: 13px;
	}

	.upr-name,
	.upr-level {
		font-weight: 600;
	}

	.upr-key {
		color: #a3a3a3;
		font-size: .85em;
	}

	.upr-modifiers {
		display: flex;
		gap: .3em;
		flex-wrap: wrap;
		margin-top: .3em;

		.upr-modifier {
			padding: .1em .6em;
			border-radius: 999px;
			background: #fff7ed;
			color: #9a3412;
			font-size: .8em;
		}
	}

	.upr-groups {
		display: flex;
		gap: .3em;
		flex-wrap: wrap;
		white-space: normal;

		.upr-group {
			padding: .15em .7em;
			border-radius: 999px;
			background: #eef4ff;
			color: #114bc8;
			font-size: .85em;
			text-decoration: none;

			&:hover {
				background: #dbe7ff;
			}

			&.weaker {
				background: #f1f5f9;
				color: #737373;
			}
		}
	}

	.upr-footer {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1em;

		.upr-hint {
			color: #737373;
			font-size: .85em;
		}
	}
}
</style>
