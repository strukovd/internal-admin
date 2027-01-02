<template>
	<section class="sidebar-layout">
		<header class="sidebar-header" style="display:flex; align-items:center; gap:1em; padding:.5em 2em;">
			<NuxtLink to="/sections" class="logo" title="Все разделы" style="display: flex; align-items:center; gap:.6em; margin-right:2em;">
				<img height="32px" src="/favicon.svg" alt="Логотип" />
				<h2>Internal Admin</h2>
			</NuxtLink>
			<section class="search">
				<NavSearch ref="searchInput"/>
			</section>
			<section class="actions" style="flex:auto 1 0; display:flex; gap:.5em;">

			</section>
			<section style="display:flex; gap:1em;">
				<BaseIcon name="mdi-bell" size="20" style="color:#525252;"/>
				<BaseIcon name="mdi-help-circle-outline" size="20" style="color:#525252;"/>
				<NuxtLink to="/settings" title="Настройки" style="display:flex; color:#525252;">
					<BaseIcon name="mdi-cog" size="20"/>
				</NuxtLink>
			</section>
			<section class="user-box" style="display:flex; align-items:center; gap:.5em;">
				<!-- <img src="/img/user-avatar.png" alt="Аватар пользователя" /> -->
				<div class="user-info" style="text-align:right;">
					<div class="name" style="color:#171717; font-size:.9rem; font-weight:700;">{{ userStore.userData?.name || 'Admin' }}</div>
					<div class="role" style="color:#737373; font-size:.8rem;">{{ userStore.userData?.position || 'Должность не указана' }}</div>
				</div>
				<!-- Токен повышен через 2FA: золотое кольцо и сколько осталось -->
				<span v-if="elevatedLeft" class="user-mfa" :title="`Опасные действия без кода 2FA до ${new Date(userStore.elevatedUntil!).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}`">
					<BaseIcon name="mdi-shield-check" size="14"/>
					2FA {{ Math.floor(elevatedLeft / 60) }}:{{ String(elevatedLeft % 60).padStart(2, '0') }}
				</span>
				<div>
					<div :class="['user-avatar', { elevated: elevatedLeft }]" style="background: #2563ea; color:#feffff; padding:.3em; border-radius:50%; font-weight: 700; line-height:2em; width:2em; aspect-ratio:1/1; text-align:center;">{{ userInitial }}</div>
				</div>
				<BaseIcon @click="logout" name="mdi-logout" size="20" style="color:#a3a3a3;"/>
			</section>
		</header>
		<main class="sidebar-main">
			<Sidebar v-resizeble="`right`"/>
			<section class="page-content">
				<slot/>
			</section>
		</main>
	</section>
</template>

<script lang="ts" setup>
import BaseButton from '~/components/common/base/BaseButton.vue';
import BaseIcon from '~/components/common/base/BaseIcon.vue';
import NavSearch from '~/components/NavSearch.vue';
import Sidebar from '~/components/Sidebar.vue';

const userStore = useUserStore();
const searchInput = ref<any>(null);
const userInitial = computed(() => userStore.userData?.name?.[0]?.toUpperCase() || 'А');

// Часы для индикатора 2FA: тикают, только пока токен повышен
const now = ref(Date.now());
let clock: ReturnType<typeof setInterval> | undefined;
watch(() => userStore.elevatedUntil, (until) => {
	clearInterval(clock);
	now.value = Date.now();
	if(until) clock = setInterval(() => now.value = Date.now(), 1000);
}, { immediate: true });
onBeforeUnmount(() => clearInterval(clock));
/** Сколько секунд осталось повышения, 0 - не повышен */
const elevatedLeft = computed(() => Math.max(0, Math.ceil(((userStore.elevatedUntil ?? 0) - now.value) / 1000)));

onMounted(() => {
	enableAutofocus();
});

function logout() {
	userStore.reset();
	navigateTo('/login');
}

function enableAutofocus() {
	window.addEventListener('keydown', (e) => {
		if( !searchInput.value ) return;
		const input = searchInput.value.$el.querySelector('input') as HTMLInputElement;

		// 1. Проверяем, что фокус НЕ в другом текстовом поле
		const isInput = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName) || document.activeElement?.isContentEditable;

		// 2. Игнорируем системные сочетания (Ctrl+C, Alt+Tab, F5 и т.д.)
		const isModifier = e.ctrlKey || e.metaKey || e.altKey;

		// 3. Проверяем, что нажата печатаемая клавиша (буква, цифра или спецсимвол)
		// В современных браузерах e.key.length === 1 гарантирует, что это символ
		if (!isInput && !isModifier && e.key.length === 1) {
			input.focus();
			// Фокус перейдет, но символ напечатается автоматически благодаря событию
		}

		// Дополнительно: очистка поиска по Escape
		if (e.key === 'Escape' && document.activeElement === input) {
			input.setAttribute('value', '');
			input.blur(); // Убираем фокус
		}
	});
}

</script>

<style lang="scss">
.sidebar-layout {
	min-height: 100dvh;
	display: flex;
	flex-direction: column;

	.sidebar-header {
		// занимает свою естественную высоту
		flex: 0 0 auto;
		background-color: #f6f7fb;
		border-bottom: 1px solid #e5e5e5;

		.logo {
			color: inherit;
			text-decoration: none;
		}

		.user-box {
			.user-mfa {
				display: flex;
				align-items: center;
				gap: .3em;
				padding: .2em .6em;
				border-radius: 999px;
				background: #fdf3d7;
				color: #8a6100;
				font-size: .8rem;
				font-weight: 700;
				font-variant-numeric: tabular-nums;
			}

			.user-avatar {
				&.elevated {
					box-shadow: 0 0 0 2px #f6f7fb, 0 0 0 4px #e0a800;
				}
			}
		}
	}

	.sidebar-main {
		// забирает остаток экрана
		display: flex;
		flex: 1 1 auto;
		min-height: 0; // можно быть меньше высоты собственного контента, если layout требует, позволяет дочерним элементам корректно обрабатывать overflow

		.page-content {
			flex: auto 1 1;
			overflow-y: auto;
			padding: 2em;
		}
	}
}
</style>
