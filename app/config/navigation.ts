/**
 * Навигация админки: общий реестр сущностей (страниц) и контексты, которые включают их по ключу.
 * Одна сущность может входить в несколько контекстов, а может не входить ни в один и лежать в корне меню.
 */

export type NavEntity = {
	title: string;
	icon: string;
	link: string;
	/** Ключ права (уровень READ), без него пункт скрыт */
	permission?: string;
	/** Страница ещё не готова: пункт виден, но неактивен */
	disabled?: boolean;
};

/** Подзаголовок внутри списка, пустой - просто линия */
export type NavSection = { section: string };

export type NavContext = {
	title: string;
	icon: string;
	items: (EntityKey | NavSection)[];
};

export const ENTITIES = {
	DASHBOARD: { title: 'Панель управления', link: '/dashboard', icon: 'mdi-view-dashboard' },
	TARIFFS: { title: 'Тарифы', link: '/tariffs', icon: 'mdi-currency-usd' },
	BILLS_UPLOAD: { title: 'Онлайн квитанции', link: '/bills/upload', icon: 'mdi-invoice-text-multiple' },
	SETTINGS: { title: 'Настройки', link: '/settings', icon: 'mdi-cog', disabled: true },
	LOGOUT: { title: 'Выход', link: '/logout', icon: 'mdi-logout', disabled: true },

	CLIENTS: { title: 'Поиск абонентов', link: '/clients', icon: 'mdi-account-search', disabled: true },
	CHAT: { title: 'Чат', link: '/chat', icon: 'mdi-chat', disabled: true }, // Возможность переотправки сообщений
	BALANCE: { title: 'Баланс', link: '/balance', icon: 'mdi-wallet', disabled: true },

	COUNTERPARTY: { title: 'Поиск абонентов', link: '/counterparty', icon: 'mdi-account-search', disabled: true },
	COUNTERPARTY_CREATE: { title: 'Создание', link: '/counterparty/create', icon: 'mdi-account-plus' },
	COUNTERPARTY_UPLOAD: { title: 'Загрузка', link: '/counterparty/upload', icon: 'mdi-account-multiple-plus' },
	COUNTERPARTY_BALANCES: { title: 'Загрузка балансов', link: '/counterparty/upload-balances', icon: 'mdi-wallet' },
	COUNTERPARTY_READINGS: { title: 'Загрузка показаний', link: '/counterparty/upload-readings', icon: 'mdi-counter' },

	METER_CREATE_USER: { title: 'Создание пользователя', link: '/meter-app/create-user', icon: 'mdi-file-document-plus-outline' },
	METER_UPLOAD: { title: 'Загрузка файла', link: '/meter-app/upload', icon: 'mdi-upload' },

	PORTAL: { title: 'Портал', link: '/portal', icon: 'mdi-web', disabled: true },

	// Маршруты: возможность менять даты
	TRIPS_REPLACE_USER: { title: 'Переназначение', link: '/trips/replace-user', icon: 'mdi-account-switch-outline' },
	TRIPS_CANCEL_OLD: { title: 'Отмена старого маршрута', link: '/trips/cancel-old', icon: 'mdi-map-marker-remove-outline' },
	TRIPS_CALENDAR: { title: 'Изменить дату', link: '/trips/calendar', icon: 'mdi-calendar', disabled: true },
	TRIPS_ASSIGN: { title: 'Назначить задачу', link: '/trips/assign', icon: 'mdi-account-check', disabled: true },

	USERS: { title: 'Пользователи', link: '/access/users', icon: 'mdi-account', permission: 'USERS' },
	GROUPS: { title: 'Группы', link: '/access/groups', icon: 'mdi-account-group', permission: 'GROUPS' },
	PERMISSIONS: { title: 'Права', link: '/access/permissions', icon: 'mdi-shield-key', permission: 'PERMISSIONS' },
} satisfies Record<string, NavEntity>;

export type EntityKey = keyof typeof ENTITIES;

// Ключи контекстов строчные, чтобы не путать их с ключами сущностей в NAV_ROOT
export const CONTEXTS = {
	clients: { title: 'Абоненты', icon: 'mdi-account-group', items: ['CLIENTS', 'CHAT', 'BALANCE'] },
	counterparty: { title: 'Юрики', icon: 'mdi-scale-balance', items: ['COUNTERPARTY', { section: '' }, 'COUNTERPARTY_CREATE', 'COUNTERPARTY_UPLOAD', 'COUNTERPARTY_BALANCES', 'COUNTERPARTY_READINGS'] },
	meter: { title: 'Массовая замена', icon: 'mdi-account-multiple', items: ['METER_CREATE_USER', 'METER_UPLOAD'] },
	portal: { title: 'Портал', icon: 'mdi-web', items: ['PORTAL'] },
	trips: { title: 'Маршруты', icon: 'mdi-map-marker', items: ['TRIPS_REPLACE_USER', 'TRIPS_CANCEL_OLD', 'TRIPS_CALENDAR', 'TRIPS_ASSIGN'] },
	access: { title: 'Доступ', icon: 'mdi-shield-account', items: ['USERS', 'GROUPS', 'PERMISSIONS'] },
} satisfies Record<string, NavContext>;

export type ContextKey = keyof typeof CONTEXTS;

/** Корень меню (контекст не выбран): контексты вперемешку с сущностями без контекста */
export const NAV_ROOT: (ContextKey | EntityKey | NavSection)[] = [
	'DASHBOARD',
	{ section: '' },
	'clients', 'counterparty', 'meter', 'portal', 'trips', 'access',
	{ section: '' },
	'TARIFFS', 'BILLS_UPLOAD',
];

/** Внизу меню всегда, в любом контексте */
export const NAV_FOOTER: EntityKey[] = ['SETTINGS', 'LOGOUT'];
