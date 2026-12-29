<template>
	<section class="settings-page">
		<NavBreadcrumbs/>
		<h1 class="stp-title">Настройки</h1>

		<div v-if="saved" class="stp-message">
			<BaseIcon name="mdi-check-circle" size="1.2em"/>
			<span>Пароль изменён. На других устройствах нужно войти заново</span>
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
	</section>
</template>

<script lang="ts" setup>
import NavBreadcrumbs from '~/components/NavBreadcrumbs.vue';
import BaseButton from '~/components/common/base/BaseButton.vue';
import BaseIcon from '~/components/common/base/BaseIcon.vue';
import BaseIsland from '~/components/common/base/BaseIsland.vue';

definePageMeta({
	layout: 'sidebar'
});

const { $modal } = useNuxtApp();
const userStore = useUserStore();
const user = computed(() => userStore.userData);
const saved = ref(false);

async function openPassword() {
	saved.value = await $modal.show('PasswordChange', { title: 'Смена пароля', nonCloseable: true }) === true;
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
		background: #e7f8ef;
		color: #058039;
		font-size: 13px;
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

	.stp-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1em;
		margin-top: 1.2em;
		padding-top: 1.2em;
		border-top: 1px solid #e5e5e5;

		.stp-name {
			font-weight: 600;
		}

		.stp-hint {
			color: #737373;
			font-size: .9em;
		}
	}
}
</style>
