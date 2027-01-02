<template>
	<section class="settings-page">
		<NavBreadcrumbs/>
		<h1 class="stp-title">Настройки</h1>

		<div v-if="message" :class="['stp-message', message.type]">
			<BaseIcon :name="message.type === 'error' ? 'mdi-alert-circle' : 'mdi-check-circle'" size="1.2em"/>
			<span>{{ message.text }}</span>
		</div>

		<BaseIsland>
			<h2 class="stp-caption">Учётная запись</h2>
			<dl class="stp-fields">
				<dt class="stp-label">Логин</dt>
				<dd class="stp-value">{{ user?.username }}</dd>
				<dt class="stp-label">Имя</dt>
				<dd class="stp-value">{{ user?.name }}</dd>
				<dt class="stp-label">Должность</dt>
				<dd class="stp-value">{{ user?.position || 'не указана' }}</dd>
			</dl>

			<div class="stp-row">
				<div>
					<div class="stp-name">Пароль</div>
					<div class="stp-hint">Сменить может только сам владелец: нужен текущий пароль</div>
				</div>
				<BaseButton variant="secondary" prependIcon="mdi-lock-reset" @click="openPassword">Сменить пароль</BaseButton>
			</div>
		</BaseIsland>

		<BaseIsland>
			<div class="stp-row header">
				<div>
					<h2 class="stp-caption">Двухфакторная защита (2FA)</h2>
					<div class="stp-hint">Код спрашивается перед опасными действиями: смена чужого пароля, блокировка, права групп и т.п.</div>
				</div>
				<div class="stp-actions">
					<BaseButton v-if="methods.length" variant="secondary" prependIcon="mdi-shield-check" @click="elevate">Подтвердить сейчас</BaseButton>
					<BaseButton variant="secondary" prependIcon="mdi-plus" @click="addMethod">Привязать способ</BaseButton>
				</div>
			</div>

			<div v-if="methodsLoading" class="stp-hint">Загрузка...</div>
			<div v-else-if="!methods.length" class="stp-empty">Способов нет: опасные действия будут недоступны</div>
			<div v-for="method of methods" :key="method.id" class="stp-row">
				<div>
					<div class="stp-name">
						{{ method.label || 'Без названия' }}
						<code class="stp-type">{{ method.type }}</code>
					</div>
					<div class="stp-hint">
						Привязан {{ new Date(method.created).toLocaleDateString('ru-RU') }},
						{{ method.lastUsedAt ? `использован ${new Date(method.lastUsedAt).toLocaleString('ru-RU')}` : 'ещё не использовался' }}
					</div>
				</div>
				<BaseButton variant="secondary" color="#d32f2f" prependIcon="mdi-link-variant-off" @click="removeMethod(method)">Отвязать</BaseButton>
			</div>
		</BaseIsland>
	</section>
</template>

<script lang="ts" setup>
import NavBreadcrumbs from '~/components/NavBreadcrumbs.vue';
import BaseButton from '~/components/common/base/BaseButton.vue';
import BaseIcon from '~/components/common/base/BaseIcon.vue';
import BaseIsland from '~/components/common/base/BaseIsland.vue';
import type { MfaMethod } from '~/plugins/auth';

definePageMeta({
	layout: 'sidebar'
});

const { $modal, $auth } = useNuxtApp();
const userStore = useUserStore();
const user = computed(() => userStore.userData);
const message = ref<{ type: 'success' | 'error'; text: string } | null>(null);
const methods = ref<MfaMethod[]>([]);
const methodsLoading = ref(false);

onMounted(fetchMethods);

async function fetchMethods() {
	methodsLoading.value = true;
	try {
		methods.value = await $auth.mfaMethods();
	}
	catch(error) {
		message.value = { type: 'error', text: error instanceof Error ? error.message : 'Ошибка запроса' };
	}
	finally {
		methodsLoading.value = false;
	}
}

async function openPassword() {
	if(await $modal.show('PasswordChange', { title: 'Смена пароля', nonCloseable: true }) !== true) return;
	message.value = { type: 'success', text: 'Пароль изменён. На других устройствах нужно войти заново' };
}

/** Повышение заранее, без опасного действия: дальше действия пройдут без кода, пока не истечёт срок */
async function elevate() {
	if(await $modal.show('MfaCode', { title: 'Подтверждение 2FA', nonCloseable: true }) !== true) return;
	const until = new Date(userStore.elevatedUntil!).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
	message.value = { type: 'success', text: `2FA подтверждена: опасные действия без кода до ${until}` };
}

async function addMethod() {
	const added: MfaMethod | null = await $modal.show('MfaMethodAdd', { title: 'Привязка способа 2FA', nonCloseable: true });
	if(!added) return;
	message.value = { type: 'success', text: `Способ «${added.label || added.type}» привязан` };
	await fetchMethods();
}

async function removeMethod(method: MfaMethod) {
	const last = methods.value.length === 1;
	const confirmed = await $modal.show('ConfirmModal', { payload: {
		title: 'Отвязать способ?',
		description: `«${method.label || method.type}»${last ? ': это последний способ, опасные действия станут недоступны' : ''}`,
	} });
	if(!confirmed) return;
	try {
		await $auth.removeMfaMethod(method.id);
		message.value = { type: 'success', text: `Способ «${method.label || method.type}» отвязан` };
		await fetchMethods();
	}
	catch(error) {
		message.value = { type: 'error', text: error instanceof Error ? error.message : 'Ошибка запроса' };
	}
}
</script>

<style lang="scss">
.settings-page {
	display: flex;
	flex-direction: column;
	gap: 1em;
	color: #172b4d;

	.stp-title {
		margin: 0;
		font-size: 28px;
		line-height: 1.2em;
	}

	.stp-message {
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

	.stp-caption {
		margin: 0 0 .8em;
		font-size: 18px;
	}

	.stp-fields {
		display: grid;
		grid-template-columns: max-content 1fr;
		gap: .5em 2em;
		margin: 0;

		.stp-label {
			color: #737373;
		}

		.stp-value {
			margin: 0;
		}
	}

	.stp-hint {
		color: #737373;
		font-size: .9em;
	}

	.stp-empty {
		color: #737373;
	}

	.stp-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1em;
		margin-top: 1.2em;
		padding-top: 1.2em;
		border-top: 1px solid #e5e5e5;

		&.header {
			margin: 0 0 1em;
			padding: 0;
			border: none;

			.stp-caption {
				margin-bottom: .2em;
			}

			.stp-actions {
				display: flex;
				gap: .7em;
			}
		}

		.stp-name {
			font-weight: 600;

			.stp-type {
				margin-left: .5em;
				padding: .1em .5em;
				border-radius: 4px;
				background: #f1f5f9;
				color: #64748b;
				font-size: .8em;
				font-weight: 400;
			}
		}
	}
}
</style>
