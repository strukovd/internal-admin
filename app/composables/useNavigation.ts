import { ENTITIES, NAV_FOOTER, NAV_ROOT, SECTIONS, type EntityKey, type NavDivider, type NavEntity, type NavSection, type SectionKey } from '~/config/navigation';

export type NavLink = {
	key: string;
	title: string;
	icon: string;
	/** У раздела - ссылка на его первую готовую страницу */
	link: string;
	disabled?: boolean;
	isSection?: boolean;
};

export type NavRow = NavLink | NavDivider;

export type NavSearchResult = NavLink & { section?: SectionKey; sectionTitle?: string };

const STORAGE_KEY = 'nav-section';
// Реестр в общем виде: у литералов из satisfies нет необязательных полей вроде permission
const entities: Record<EntityKey, NavEntity> = ENTITIES;
const sections: Record<SectionKey, NavSection> = SECTIONS;
const sectionKeys = Object.keys(sections) as SectionKey[];
// Без регистра и разницы е/ё: «учетки» находит «учётки»
const normalize = (text: string) => text.toLowerCase().replaceAll('ё', 'е');

/**
 * Текущий раздел меню и его пункты с учётом прав.
 * Раздел определяется по открытой странице. Если она есть в нескольких разделах, остаётся последний выбранный,
 * поэтому общая страница (например, тарифы) не перебрасывает в другой раздел.
 */
export function useNavigation() {
	const route = useRoute();
	const userStore = useUserStore();

	// Переживает перезагрузку вкладки, но не переходит в новые вкладки
	const chosen = useState<SectionKey | null>(STORAGE_KEY, () => {
		const stored = sessionStorage.getItem(STORAGE_KEY);
		return stored && stored in sections ? stored as SectionKey : null;
	});

	// Самая длинная подходящая ссылка: /access/groups/5 - это «Группы»
	const activeEntity = computed(() => (Object.keys(entities) as EntityKey[])
		.filter(key => route.path === entities[key].link || route.path.startsWith(`${entities[key].link}/`))
		.sort((a, b) => entities[b].link.length - entities[a].link.length)[0]);

	const sectionKey = computed(() => {
		const entity = activeEntity.value;
		if(!entity) return chosen.value;
		const owners = sectionKeys.filter(key => sections[key].items.includes(entity));
		return chosen.value && owners.includes(chosen.value) ? chosen.value : owners[0] ?? null;
	});

	watch(sectionKey, (key) => {
		chosen.value = key;
		if(key) sessionStorage.setItem(STORAGE_KEY, key);
		else sessionStorage.removeItem(STORAGE_KEY);
	}, { immediate: true });

	function entityLink(key: EntityKey): NavLink | undefined {
		const { title, icon, link, disabled, permission } = entities[key];
		if(permission && !userStore.can(permission)) return undefined;
		return { key, title, icon, link, disabled };
	}

	function sectionRows(key: SectionKey): NavRow[] {
		return sections[key].items.flatMap(item => typeof item === 'string' ? entityLink(item) ?? [] : item);
	}

	// Раздел без доступных страниц скрыт, без готовых - неактивен
	function sectionLink(key: SectionKey): NavLink | undefined {
		const links = sectionRows(key).filter(row => 'link' in row);
		const ready = links.find(link => !link.disabled) ?? links[0];
		if(!ready) return undefined;
		return { key, title: sections[key].title, icon: sections[key].icon, link: ready.link, disabled: ready.disabled, isSection: true };
	}

	const rows = computed(() => {
		const list = sectionKey.value
			? sectionRows(sectionKey.value)
			: NAV_ROOT.flatMap(item => typeof item !== 'string' ? item
				: (item in sections ? sectionLink(item as SectionKey) : entityLink(item as EntityKey)) ?? []);

		// Линия нужна только между пунктами: если соседей скрыли права, она лишняя
		return list.filter((row, index) => {
			if(!('divider' in row)) return true;
			const next = list[index + 1];
			return list.slice(0, index).some(prev => 'link' in prev) && next !== undefined && 'link' in next;
		});
	});

	const footerRows = computed(() => NAV_FOOTER.flatMap(key => entityLink(key) ?? []));

	/** Разделы для страницы выбора, с названиями их страниц */
	const sectionTiles = computed(() => sectionKeys.flatMap(key => {
		const link = sectionLink(key);
		return link ? { ...link, pages: sectionRows(key).flatMap(row => 'link' in row ? row.title : []) } : [];
	}));

	/** Путь к текущей странице: все разделы, раздел, страница */
	const breadcrumbs = computed(() => {
		const section = sectionKey.value && sectionLink(sectionKey.value);
		const entity = activeEntity.value && entities[activeEntity.value];
		return [
			{ title: 'Разделы', link: '/sections' },
			...section ? [{ title: section.title, link: section.link, disabled: section.disabled }] : [],
			...entity ? [{ title: entity.title, link: entity.link }] : [],
		];
	});

	/**
	 * Готовые страницы, где каждое слово запроса есть в названии, синонимах или в названии и синонимах раздела.
	 * Страница из нескольких разделов - строка на каждый раздел, чтобы открыть её в нужном.
	 */
	function search(query: string): NavSearchResult[] {
		const words = normalize(query).split(/\s+/).filter(Boolean);
		if(!words.length) return [];

		const results = (Object.keys(entities) as EntityKey[]).flatMap((key) => {
			const link = entityLink(key);
			if(!link || link.disabled) return [];
			const owners: (SectionKey | undefined)[] = sectionKeys.filter(section => sections[section].items.includes(key));
			return (owners.length ? owners : [undefined]).flatMap((section) => {
				const names = [link.title, ...entities[key].aliases ?? [], ...section ? [sections[section].title, ...sections[section].aliases ?? []] : []];
				const text = normalize(names.join(' '));
				return words.every(word => text.includes(word)) ? { ...link, key: `${key}:${section ?? ''}`, section, sectionTitle: section && sections[section].title } : [];
			});
		});

		// Сначала совпадения в начале названия, потом в середине, потом по синонимам и разделу
		const rank = (title: string) => [normalize(title).startsWith(words[0]!), normalize(title).includes(words[0]!), true].indexOf(true);
		return results.sort((a, b) => rank(a.title) - rank(b.title));
	}

	return {
		chosen,
		sectionKey,
		section: computed(() => sectionKey.value ? sections[sectionKey.value] : undefined),
		activeEntity,
		rows,
		footerRows,
		sectionTiles,
		breadcrumbs,
		search,
	};
}
