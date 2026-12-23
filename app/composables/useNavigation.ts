import { CONTEXTS, ENTITIES, NAV_FOOTER, NAV_ROOT, type ContextKey, type EntityKey, type NavContext, type NavEntity, type NavSection } from '~/config/navigation';

export type NavLink = {
	key: string;
	title: string;
	icon: string;
	/** У контекста - ссылка на его первую готовую страницу */
	link: string;
	disabled?: boolean;
	isContext?: boolean;
};

export type NavRow = NavLink | NavSection;

const STORAGE_KEY = 'nav-context';
// Реестр в общем виде: у литералов из satisfies нет необязательных полей вроде permission
const entities: Record<EntityKey, NavEntity> = ENTITIES;
const contexts: Record<ContextKey, NavContext> = CONTEXTS;
const contextKeys = Object.keys(contexts) as ContextKey[];

/**
 * Текущий контекст меню и его пункты с учётом прав.
 * Контекст определяется по открытой странице. Если она есть в нескольких контекстах, остаётся последний выбранный,
 * поэтому общая страница (например, тарифы) не перебрасывает в другой контекст.
 */
export function useNavigation() {
	const route = useRoute();
	const userStore = useUserStore();

	// Переживает перезагрузку вкладки, но не переходит в новые вкладки
	const chosen = useState<ContextKey | null>(STORAGE_KEY, () => {
		const stored = sessionStorage.getItem(STORAGE_KEY);
		return stored && stored in contexts ? stored as ContextKey : null;
	});

	// Самая длинная подходящая ссылка: /access/groups/5 - это «Группы»
	const activeEntity = computed(() => (Object.keys(entities) as EntityKey[])
		.filter(key => route.path === entities[key].link || route.path.startsWith(`${entities[key].link}/`))
		.sort((a, b) => entities[b].link.length - entities[a].link.length)[0]);

	const contextKey = computed(() => {
		const entity = activeEntity.value;
		if(!entity) return chosen.value;
		const owners = contextKeys.filter(key => contexts[key].items.includes(entity));
		return chosen.value && owners.includes(chosen.value) ? chosen.value : owners[0] ?? null;
	});

	watch(contextKey, (key) => {
		chosen.value = key;
		if(key) sessionStorage.setItem(STORAGE_KEY, key);
		else sessionStorage.removeItem(STORAGE_KEY);
	}, { immediate: true });

	function entityLink(key: EntityKey): NavLink | undefined {
		const { title, icon, link, disabled, permission } = entities[key];
		if(permission && !userStore.can(permission)) return undefined;
		return { key, title, icon, link, disabled };
	}

	function contextRows(key: ContextKey): NavRow[] {
		return contexts[key].items.flatMap(item => typeof item === 'string' ? entityLink(item) ?? [] : item);
	}

	// Контекст без доступных страниц скрыт, без готовых - неактивен
	function contextLink(key: ContextKey): NavLink | undefined {
		const links = contextRows(key).filter(row => 'link' in row);
		const ready = links.find(link => !link.disabled) ?? links[0];
		if(!ready) return undefined;
		return { key, title: contexts[key].title, icon: contexts[key].icon, link: ready.link, disabled: ready.disabled, isContext: true };
	}

	const rows = computed(() => {
		const list = contextKey.value
			? contextRows(contextKey.value)
			: NAV_ROOT.flatMap(item => typeof item !== 'string' ? item
				: (item in contexts ? contextLink(item as ContextKey) : entityLink(item as EntityKey)) ?? []);

		// Линия нужна только между пунктами: если соседей скрыли права, она лишняя
		return list.filter((row, index) => {
			if(!('section' in row)) return true;
			const next = list[index + 1];
			return list.slice(0, index).some(prev => 'link' in prev) && next !== undefined && 'link' in next;
		});
	});

	const footerRows = computed(() => NAV_FOOTER.flatMap(key => entityLink(key) ?? []));

	/** Контексты для страницы выбора, с названиями их страниц */
	const contextTiles = computed(() => contextKeys.flatMap(key => {
		const link = contextLink(key);
		return link ? { ...link, pages: contextRows(key).flatMap(row => 'link' in row ? row.title : []) } : [];
	}));

	return {
		chosen,
		contextKey,
		context: computed(() => contextKey.value ? contexts[contextKey.value] : undefined),
		activeEntity,
		rows,
		footerRows,
		contextTiles,
	};
}
