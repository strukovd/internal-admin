<template>
	<BaseBreadcrumbs :breadcrumbs="[...breadcrumbs, ...extra ?? []]"/>
</template>

<script lang="ts" setup>
import BaseBreadcrumbs, { type BreadcrumbPropModel } from './common/base/BaseBreadcrumbs.vue';

/** Хлебные крошки из реестра навигации, чтобы они не расходились с меню */
defineProps<{
	/** Уровни глубже страницы из реестра, например открытая группа */
	extra?: BreadcrumbPropModel[];
}>();

const { breadcrumbs } = useNavigation();
</script>
