<template>
	<section class="contexts-page">
		<h1 class="cp-title">Разделы</h1>

		<div class="cp-tiles">
			<component :is="tile.disabled ? 'div' : NuxtLink" v-for="tile of contextTiles" :key="tile.key" :to="tile.disabled ? undefined : tile.link" :class="['cp-tile', { disabled: tile.disabled }]" @click="chosen = tile.key as ContextKey">
				<div class="cp-header">
					<BaseIcon class="cp-icon" :name="tile.icon" size="28"/>
					<span class="cp-name">{{ tile.title }}</span>
				</div>
				<!-- Список страниц, чтобы было видно, где что лежит -->
				<div class="cp-pages">{{ tile.pages.join(' · ') }}</div>
			</component>
		</div>
	</section>
</template>

<script lang="ts" setup>
import { NuxtLink } from '#components';
import BaseIcon from '~/components/common/base/BaseIcon.vue';
import type { ContextKey } from '~/config/navigation';

definePageMeta({
	layout: 'sidebar'
});

/** Выбор контекста (раздела): после него в меню остаются только страницы этого раздела */
const { chosen, contextTiles } = useNavigation();
chosen.value = null;
</script>

<style lang="scss">
.contexts-page {
	display: flex;
	flex-direction: column;
	gap: 1em;
	color: #172b4d;

	.cp-title {
		margin: 0;
		font-size: 28px;
		line-height: 1.2em;
	}

	.cp-tiles {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
		gap: 1em;

		.cp-tile {
			display: flex;
			flex-direction: column;
			gap: .8em;
			padding: 1.4em;
			border: 1px solid #e5e5e5;
			border-radius: 12px;
			background: #fff;
			color: inherit;
			text-decoration: none;
			transition: border-color 200ms ease, box-shadow 200ms ease;

			.cp-header {
				display: flex;
				align-items: center;
				gap: .6em;

				.cp-icon {
					color: #2563ea;
				}

				.cp-name {
					font-size: 1.2rem;
					font-weight: 700;
				}
			}

			.cp-pages {
				color: #737373;
				font-size: .9rem;
				line-height: 1.5em;
			}

			&:hover,
			&:focus-visible {
				border-color: #2563ea80;
				box-shadow: 0 2px 12px #2563ea1f;
			}

			&.disabled {
				opacity: .5;
				border-color: #e5e5e5;
				box-shadow: none;
			}
		}
	}
}
</style>
