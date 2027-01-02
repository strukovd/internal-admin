import { FetchError, ofetch } from 'ofetch';
import type { FetchOptions } from 'ofetch';
/** Право в токене: уровень (1 - чтение, 2 - запись, 3 - удаление) или [уровень, ...модификаторы] */
export type Permission = number | [number, ...string[]];
export type UserData = {
	id: number;
	username: string;
	name: string;
	position: string | null;
	parentId: number | null;
	avatar: string | null;
	defaultLang: string;
	permissions: Record<string, Permission>;
};
export type ResponseDTO<T> = { success: true; content: T };
export type PageableResponseDTO<T> = ResponseDTO<T[]> & { pagination: { page: number; size: number; totalElements: number; totalPages: number } };
type TokenDTO = { userData: UserData; accessToken: string; refreshToken: string; expiresIn: number };
export type MfaMethodType = 'STUB' | 'TOTP' | 'TELEGRAM' | 'SMS';
export type MfaMethod = { id: number; type: MfaMethodType; label: string | null; created: string; lastUsedAt: string | null };
/** Причины отказа 2FA (error.reason в ответе) */
export type MfaReason = 'MFA_REQUIRED' | 'MFA_NOT_ENROLLED' | 'MFA_INVALID_CODE' | 'MFA_LOCKED';
/** Ответ с ошибкой: { success: false, message, error?: { reason } }. message - для человека, reason - для кода */
export class AuthError extends Error {
	constructor(readonly status: number, message: string, readonly reason?: string) {
		super(message);
	}
}
export type InstanceOptions = {
	/** URL к сервису авторизации */
	baseURL: string;
	/** Ключ приложения (для аудита) */
	app: string;
	/** Действия, когда продлить сессию (через refresh) не получилось */
	onKick?: () => void;
	/**
	 * Методу нужен токен, повышенный через 2FA: спросить код и вызвать elevate(code).
	 * true - повышено, исходный запрос повторяется; false - отказ, запрос падает с MFA_REQUIRED.
	 * Без хука ошибка просто уходит вызывающему.
	 */
	onMfaRequired?: () => Promise<boolean>;
	/** Токены в localStorage сменились (вход, refresh, повышение): localStorage не реактивен, UI перечитывает их здесь */
	onTokensChange?: () => void;
};

/*
 * Плагин работает с сервисом auth-handler. Реализует вход, хранение токенов, их обновление, запросы с токеном.
 * Не зависит от Nuxt/pinia - переносится в другой фронт копированием файла (нужен только ofetch).
 *
 * localStorage (приложения живут на своих поддоменах, поэтому ключи без префикса):
 *   token     - access JWT, уходит в Authorization
 *   refresh   - refresh JWT, только для /security/refresh
 *   expiresAt - когда истекает access (мс, как Date.now())
 *   user      - профиль и права из ответа входа (JSON)
 *
 * Запрос:
 *   - access истекает в ближайшие 30 сек - обновляем заранее, чтобы не ловить лишний 401;
 *   - на 401 - одно обновление и повтор запроса;
 *   - обновление не прошло (refresh истёк/отозван) - токены удаляются, вызывается onSessionEnd (обычно переход на вход);
 *   - параллельные запросы ждут одно общее обновление, а не шлют refresh каждый;
 *   - 403 - не выход: прав не хватает, ошибку показывает вызывающий;
 *   - 403 с error.reason MFA_REQUIRED - методу нужен повышенный токен: onMfaRequired спрашивает код (один раз на все
 *     параллельные запросы), elevate() подменяет access, запрос повторяется. Повышенный access живёт недолго,
 *     своего refresh у него нет: следующий refresh выдаст обычный.
 *
 * Пример:
 *   const auth = createAuthInstance({ baseURL: 'http://auth-handler:5555/api/v1', app: 'INTERNAL_ADMIN', onSessionEnd: () => router.push('/login') });
 *   await auth.login('ivanov', 'secret');
 *   const page = await auth.fetch<ApiPage<User>>('/users', { query: { find: 'ив' } });
 */

function createAuthInstance(options: InstanceOptions) {
	const fetcher = ofetch.create({ baseURL: options.baseURL });
	let refreshing: Promise<void> | null = null;
	let elevating: Promise<boolean> | null = null;

	/** Сохранить токены. Повышение через 2FA приносит только access и срок: refresh и профиль остаются прежними */
	function saveTokens(result: Pick<TokenDTO, 'accessToken' | 'expiresIn'> & Partial<TokenDTO>) {
		localStorage.setItem('token', result.accessToken);
		localStorage.setItem('expiresAt', String(Date.now() + result.expiresIn * 1000));
		if(result.refreshToken) localStorage.setItem('refresh', result.refreshToken);
		if(result.userData) localStorage.setItem('user', JSON.stringify(result.userData));
		options.onTokensChange?.();
	}

	/** Выход. (Чистка localStorage) */
	function logout() {
		for(const key of ['token', 'refresh', 'expiresAt', 'user']) localStorage.removeItem(key);
	}

	/**
	 * Метод описывает поведение, когда продлить access-токен не удалось
	 * Обычно редиректит на /login
	 */
	function kick() {
		logout();
		options.onKick?.();
	}

	/** Внутренняя обёртка над ofetch. Приводит ошибки к кастомному AuthError с текстом из ответа */
	async function _fetch<T>(url: string, init: FetchOptions<'json'>): Promise<T> {
		try {
			return await fetcher<T>(url, init);
		}
		catch(e) {
			if(!(e instanceof FetchError)) throw e;
			const status = e.status ?? 0;
			const message = e.data?.message ?? (status ? `Ошибка запроса (${status})` : 'Сервер авторизации недоступен');
			throw new AuthError(status, message, e.data?.error?.reason);
		}
	}

	/** Стучит на сервер с попыткой авторизоватся. Примерно, отправляет $fetch('/login') */
	async function login(username: string, password: string): Promise<UserData> {
		const body = await _fetch<ResponseDTO<TokenDTO>>('/security/login', { method: 'POST', body: { username, password, app: options.app } });
		saveTokens(body.content);
		return body.content.userData;
	}

	/** Стучит на сервер, и пытается обновить токен */
	function refresh(): Promise<void> {
		refreshing ??= (async () => {
			try {
				const refreshToken = localStorage.getItem('refresh');
				if(!refreshToken) throw new AuthError(401, 'Требуется авторизация');
				const body = await _fetch<ResponseDTO<TokenDTO>>('/security/refresh', { method: 'POST', body: { refreshToken } });
				saveTokens(body.content);
			}
			catch(e) {
				// Выкидывает только при отказе сервера (4xx);
				// сеть или 500 - не повод выкидывать пользователя
				if(e instanceof AuthError && e.status >= 400 && e.status < 500) kick();
				throw e;
			}
			finally {
				refreshing = null;
			}
		})();
		return refreshing;
	}

	/** Запрос к API с access-токеном; возвращает тело ответа ({ success, content, pagination? }) */
	async function fetch<T>(url: string, init: FetchOptions<'json'> = {}): Promise<T> {
		try {
			return await fetchWithRefresh<T>(url, init);
		}
		catch(e) {
			if(!(e instanceof AuthError) || e.reason !== 'MFA_REQUIRED' || !options.onMfaRequired) throw e;
			elevating ??= options.onMfaRequired().finally(() => elevating = null);
			if(!(await elevating)) throw e;
			return fetchWithRefresh<T>(url, init);
		}
	}

	async function fetchWithRefresh<T>(url: string, init: FetchOptions<'json'>): Promise<T> {
		if(!localStorage.getItem('refresh')) {
			kick();
			throw new AuthError(401, 'Требуется авторизация');
		}
		if(Number(localStorage.getItem('expiresAt')) - Date.now() < 30_000) await refresh();

		const withToken = () => ({ ...init, headers: { ...(init.headers as Record<string, string>), Authorization: `Bearer ${localStorage.getItem('token')}` } });
		try {
			return await _fetch<T>(url, withToken());
		}
		catch(e) {
			if(!(e instanceof AuthError) || e.status !== 401) throw e;
			await refresh();
			return _fetch<T>(url, withToken());
		}
	}

	/** Смена своего пароля. Сервер отзывает прочие сессии, а текущей выдаёт новую пару токенов - сохраняем её, иначе вылетим сами */
	async function changePassword(currentPassword: string, newPassword: string) {
		const body = await fetch<ResponseDTO<TokenDTO>>('/security/password', { method: 'PUT', body: { currentPassword, newPassword } });
		saveTokens(body.content);
	}

	/** Повышение через 2FA: короткоживущий access подменяет текущий, refresh остаётся прежним */
	async function elevate(code: string) {
		const body = await fetch<ResponseDTO<{ accessToken: string; expiresIn: number }>>('/security/mfa/elevate', { method: 'POST', body: { code } });
		saveTokens(body.content);
	}

	/** Свои способы 2FA */
	async function mfaMethods() {
		return (await fetch<ResponseDTO<MfaMethod[]>>('/security/mfa/methods')).content;
	}

	/** Привязать способ: пароль - против чужой открытой вкладки, код - что способ рабочий. Второй и следующие - с повышением */
	async function addMfaMethod(dto: { type: MfaMethodType; code: string; currentPassword: string; label?: string }) {
		return (await fetch<ResponseDTO<MfaMethod>>('/security/mfa/methods', { method: 'POST', body: dto })).content;
	}

	/** Отвязать свой способ (с повышением) */
	async function removeMfaMethod(id: number) {
		await fetch(`/security/mfa/methods/${id}`, { method: 'DELETE' });
	}

	return {
		login,
		logout,
		fetch,
		changePassword,
		elevate,
		mfaMethods,
		addMfaMethod,
		removeMfaMethod,
		/** Access JWT (может быть просрочен - fetch() обновит его сам) */
		get token() {
			return localStorage.getItem('token');
		},
		/** Профиль и права из последнего ответа входа/обновления */
		get user(): UserData | null {
			try {
				return JSON.parse(localStorage.getItem('user') ?? 'null');
			}
			catch {
				return null;
			}
		},
		/** До какого времени (мс) access повышен через 2FA (amr содержит otp), иначе null */
		get elevatedUntil() {
			try {
				const payload = localStorage.getItem('token')?.split('.')[1]?.replace(/-/g, '+').replace(/_/g, '/');
				const amr: string[] = payload ? JSON.parse(atob(payload)).amr ?? [] : [];
				return amr.includes('otp') ? Number(localStorage.getItem('expiresAt')) : null;
			}
			catch {
				return null;
			}
		},
		/** Вошёл ли пользователь: есть refresh, которым можно продлить access */
		get isAuthenticated() {
			return Boolean(localStorage.getItem('refresh'));
		},
	};
}

/** $auth - клиент auth-handler: вход, токены, 2FA, запросы к /users, /groups, /permissions */
export default defineNuxtPlugin(() => {
	const config = useRuntimeConfig();

	const auth = createAuthInstance({
		baseURL: String(config.public.AUTH_HANDLER_API_BASE),
		app: String(config.public.AUTH_HANDLER_APP),
		onKick: () => { // действия, когда сессия протухла, и даже refresh не помог
			useUserStore().reset();
			navigateTo('/login');
		},
		// Модалка ввода кода сама вызывает elevate; $modal к этому моменту уже подключён
		onMfaRequired: async () => await useNuxtApp().$modal.show('MfaCode', { title: 'Подтверждение действия', nonCloseable: true }) === true,
		onTokensChange: () => useUserStore().loadFromStorage(),
	});

	// Другая вкладка вошла, вышла или повысила токен - localStorage общий, перечитываем
	window.addEventListener('storage', (e) => {
		if(['token', 'refresh', 'user'].includes(e.key ?? '')) useUserStore().loadFromStorage();
	});

	return {
		provide: { auth },
	};
});

// export type AuthClient = ReturnType<typeof createAuthInstance>;
