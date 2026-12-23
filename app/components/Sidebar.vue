<template>
	<section class="sidebar">
		<ul class="links">
			<!-- Текущий раздел: клик возвращает к выбору раздела -->
			<li v-if="section" class="link">
				<NuxtLink to="/sections" class="link-row section" title="Все разделы">
					<BaseIcon class="link-icon" :name="section.icon" size="20"/>
					<span class="link-title">{{ section.title }}</span>
					<BaseIcon class="link-arrow" name="mdi-apps" size="18"/>
				</NuxtLink>
			</li>

			<li v-for="(row, index) of rows" :key="'divider' in row ? `divider-${index}` : row.key" class="link">
				<div v-if="'divider' in row" class="divider">{{ row.divider }}</div>
				<!-- Неготовая страница - не ссылка: её маршрута ещё нет -->
				<component v-else :is="row.disabled ? 'span' : NuxtLink" :to="row.disabled ? undefined : row.link" :class="['link-row', { active: row.key === activeEntity, disabled: row.disabled }]" @click="row.isSection && !row.disabled && (chosen = row.key as SectionKey)">
					<BaseIcon class="link-icon" :name="row.icon" size="20"/>
					<span class="link-title">{{ row.title }}</span>
					<BaseIcon v-if="row.isSection" class="link-arrow" name="mdi-chevron-right" size="18"/>
				</component>
			</li>

			<li class="link spacer"></li>

			<li v-for="row of footerRows" :key="row.key" class="link">
				<component :is="row.disabled ? 'span' : NuxtLink" :to="row.disabled ? undefined : row.link" :class="['link-row', { active: row.key === activeEntity, disabled: row.disabled }]">
					<BaseIcon class="link-icon" :name="row.icon" size="20"/>
					<span class="link-title">{{ row.title }}</span>
				</component>
			</li>
		</ul>
		<footer class="sidebar-footer">
			<span>Version: {{ version }}</span>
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
		padding:1rem;
		font-size: .9rem;
		color:#ffffff22;
		text-align: center;
	}
}
</style>
