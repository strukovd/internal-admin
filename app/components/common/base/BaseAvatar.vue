<template>
	<div :class="['base-avatar', { ringed: ring }]">
		<img v-if="src" class="ba-image" :src="src" :alt="name ?? ''"/>
		<div v-else class="ba-initials">{{ initials }}</div>
		<!-- Плашка на нижнем краю: статус, таймер и т.п. -->
		<span v-if="$slots.badge" class="ba-badge"><slot name="badge"/></span>
	</div>
</template>

<script lang="ts" setup>
/** Аватар (по образцу Avatar из portal-gazprom): картинка или инициалы на цвете от имени. ring - цвет кольца (состояние), слот badge - плашка снизу */
const props = withDefaults(defineProps<{
	src?: string | null;
	name?: string | null;
	size?: string;
	ring?: string;
}>(), {
	name: '',
	size: '2em',
});

const initials = computed(() => {
	if(typeof props.name === 'string' && props.name.trim() !== '') {
		return props.name.split(' ').filter(Boolean).map(part => part[0]).join('').slice(0, 2).toUpperCase();
	}
	return '';
});

const backgroundColor = computed(() => {
	const name = String(props.name).trim();
	if(typeof props.name !== 'string' || !name) return '#2563ea';

	const colors = ['#2563ea', '#17a34a', '#ee4444', '#d87706', '#06b1d8', '#f1569e', '#8a2be2'];
	const charCode = name.charCodeAt(0);
	return colors[charCode % colors.length];
});
</script>

<style lang="scss">
.base-avatar {
	position: relative;
	width: v-bind(size);
	min-width: v-bind(size);
	aspect-ratio: 1/1;
	display: flex;
	align-items: center;
	justify-content: center;
	background: v-bind(backgroundColor);
	border-radius: 50%;

	&.ringed {
		outline: 2px solid v-bind(ring);
		outline-offset: 2px;
	}

	.ba-image {
		width: 100%;
		height: 100%;
		border-radius: 50%;
		object-fit: cover;
	}

	.ba-initials {
		color: #feffff;
		font-weight: 700;
		font-size: calc(v-bind(size) / 2.4);
		user-select: none;
	}

	.ba-badge {
		position: absolute;
		bottom: -.7em;
		left: 50%;
		transform: translateX(-50%);
		white-space: nowrap;
	}
}
</style>
