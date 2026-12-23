<template>
	<section :class="['sidebar', { collapsed }]">
		<ul class="links">
			<!-- Текущий раздел: клик возвращает к выбору раздела -->
			<li v-if="section" class="link">
				<NuxtLink to="/sections" class="link-row section" :title="collapsed ? `${section.title}: все разделы` : 'Все разделы'">
					<BaseIcon class="link-icon" :name="section.icon" size="20"/>
					<span class="link-title">{{ section.title }}</span>
					<BaseIcon class="link-arrow" name="mdi-apps" size="18"/>
				</NuxtLink>
			</li>

			<li v-for="(row, index) of rows" :key="'divider' in row ? `divider-${index}` : row.key" class="link">
				<div v-if="'divider' in row" class="divider">{{ row.divider }}</div>
				<!-- Неготовая страница - не ссылка: её маршрута ещё нет -->
				<component v-else :is="row.disabled ? 'span' : NuxtLink" :to="row.disabled ? undefined : row.link" :class="['link-row', { active: row.key === activeEntity, disabled: row.disabled }]" :title="collapsed ? row.title : undefined" @click="row.isSection && !row.disabled && (chosen = row.key as SectionKey)">
					<BaseIcon class="link-icon" :name="row.icon" size="20"/>
					<span class="link-title">{{ row.title }}</span>
					<BaseIcon v-if="row.isSection" class="link-arrow" name="mdi-chevron-right" size="18"/>
				</component>
			</li>

			<li class="link spacer"></li>

			<li v-for="row of footerRows" :key="row.key" class="link">
				<component :is="row.disabled ? 'span' : NuxtLink" :to="row.disabled ? undefined : row.link" :class="['link-row', { active: row.key === activeEntity, disabled: row.disabled }]" :title="collapsed ? row.title : undefined">
					<BaseIcon class="link-icon" :name="row.icon" size="20"/>
					<span class="link-title">{{ row.title }}</span>
				</component>
			</li>
		</ul>
		<footer class="sidebar-footer">
			<button type="button" class="sidebar-toggle" :title="collapsed ? 'Развернуть меню' : 'Свернуть меню'" @click="manual = !collapsed">
				<BaseIcon :name="collapsed ? 'mdi-chevron-double-right' : 'mdi-chevron-double-left'" size="20"/>
			</button>
			<span class="sidebar-version">Version: {{ version }}</span>
		</footer>
	</section>
</template>

<script lang="ts" setup>
import { NuxtLink } from '#components';
import { version } from '../../package.json';
import type { SectionKey } from '~/config/navigation';
import BaseIcon from './common/base/BaseIcon.vue';

/**
 * Меню текущего раздела. Без раздела - корень: разделы и страницы, которые ни в один не входят.
 * Пункты задаются в config/navigation.ts. Раздел при клике запоминаем явно: его первая страница может входить и в другие.
 */
const { chosen, section, activeEntity, rows, footerRows } = useNavigation();

// Свёрнутое меню - только иконки. Узкое окно сворачивает его само, кнопка - вручную.
// Ручной выбор помним, пока окно не перейдёт порог ширины: тогда снова решает ширина.
const COLLAPSED_KEY = 'sidebar-collapsed';
const narrowQuery = window.matchMedia('(max-width: 1100px)');
const isNarrow = ref(narrowQuery.matches);
const stored = localStorage.getItem(COLLAPSED_KEY);
const manual = ref<boolean | null>(stored === null ? null : stored === 'true');
const collapsed = computed(() => manual.value ?? isNarrow.value);

watch(manual, value => value === null ? localStorage.removeItem(COLLAPSED_KEY) : localStorage.setItem(COLLAPSED_KEY, String(value)));

function onWidthChange(event: MediaQueryListEvent) {
	isNarrow.value = event.matches;
	manual.value = null;
}
onMounted(() => narrowQuery.addEventListener('change', onWidthChange));
onUnmounted(() => narrowQuery.removeEventListener('change', onWidthChange));
</script>

<style lang="scss">
.sidebar {
	display: flex;
	flex-direction: column;
	background:#0e3896;
	color: #a9c0f6;
	max-width:50vw;

	.links {
		display: flex;
		flex-direction: column;
		flex: 1 1 auto;
		min-height: 0;
		box-sizing: border-box;
		list-style-type: none;
		margin:0;
		padding:1rem;

		.link {
			line-height: 3em;
			border-radius:7px;

			&.spacer {
				flex:auto 1 1;
			}

			.divider {
				margin:.2em 0;
				border-bottom:1px dashed #5082ee66;
				font-size:.8rem;
				line-height:2em;
				text-transform:uppercase;
				opacity:.7;
			}

			.link-row {
				display: flex;
				align-items: center;
				gap:.6em;
				color: inherit;
				text-decoration: none;
				font-size:1.1rem;
				padding:0 1em;

				.link-title {
					flex:1 1 auto;
				}

				.link-arrow {
					opacity:.6;
				}

				&:hover,
				&.active {
					background:#124bc6;
					color:#ffffff;
					border-radius:7px;
				}

				&.disabled {
					color:#ffffff55;
					background:none;
				}

				&.section {
					margin-bottom:.4em;
					background:#ffd54f1a;
					color:#ffd54f;
					border-radius:7px;

					&:hover {
						background:#ffd54f33;
					}
				}
			}
		}
	}

	.sidebar-footer {
		display: flex;
		align-items: center;
		gap:.6em;
		padding:1rem;
		font-size: .9rem;
		color:#ffffff22;

		.sidebar-toggle {
			display: flex;
			padding:.3em;
			border:none;
			border-radius:7px;
			background:none;
			color:#a9c0f6;
			cursor: pointer;

			&:hover {
				background:#124bc6;
				color:#ffffff;
			}
		}

		.sidebar-version {
			flex:1 1 auto;
			text-align: center;
		}
	}

	&.collapsed {
		// Ширина после ручного растягивания стоит в style, свёрнутому меню она не нужна
		width:auto !important;

		.links {
			padding:1rem .5rem;

			.link {
				.divider {
					font-size:0;
					line-height:0;
					margin:.6em .5em;
				}

				// Высоту строки задавал текст, без него - явно
				.link-row {
					justify-content: center;
					height:3rem;
					padding:0 .7em;

					.link-title,
					.link-arrow {
						display: none;
					}
				}
			}
		}

		.sidebar-footer {
			justify-content: center;
			padding:1rem .5rem;

			.sidebar-version {
				display: none;
			}
		}

		.v-resizeble-handle {
			display: none;
		}
	}
}
</style>
