import { defineStore } from 'pinia';
import { AuthError, type PageableResponseDTO, type ResponseDTO } from '~/plugins/auth';

/*
 * Раздел «Доступ»: пользователи, группы и права из auth-handler (REST /api/v1, клиент $auth).
 * Страницы читают справочники из state (permissions, groups), загружая их load*-методами.
 */

export enum PermissionLevel {
	READ = 1,
	WRITE = 2,
	DELETE = 3,
}

export const LEVEL_LABELS: Record<PermissionLevel, string> = {
	[PermissionLevel.READ]: 'Чтение',
	[PermissionLevel.WRITE]: 'Запись',
	[PermissionLevel.DELETE]: 'Удаление',
};

export type AccessUser = {
	id: number;
	username: string;
	name: string;
	position: string | null;
	parentId: number | null;
	/** Путь или URL картинки (users.avatar) */
	avatar: string | null;
	isActive: boolean;
	/** Последний вход по логину и паролю */
	lastAuthAt: string | null;
	/** Последняя активность: вход или refresh (точность ~15 мин) */
	lastSeenAt: string | null;
	created: string;
	/** Привязан хотя бы один способ 2FA (только в списке) */
	mfaEnabled?: boolean;
	/** До какого времени заблокирован ввод кода 2FA, если сейчас заблокирован (только в списке) */
	mfaLockedUntil?: string | null;
};

export type AccessGroup = {
	id: number;
	name: string;
	description: string | null;
	icon: string | null;
	isActive: boolean;
	created: string;
};

export type AccessModifier = { key: string; name: string; description: string | null };

export type GroupPermission = { key: string; level: PermissionLevel; modifiers: string[] };

/** Группа, которой выдано право, и что именно она даёт */
export type PermissionGroup = Pick<AccessGroup, 'id' | 'name' | 'isActive'> & Omit<GroupPermission, 'key'>;

export type AccessPermission = {
	id: number;
	key: string;
	name: string;
	description: string | null;
	modifiers: AccessModifier[];
	/** Только при withGroups: группы, которым право выдано */
	groups?: PermissionGroup[];
};

/** Итоговое право пользователя: максимум уровня и все модификаторы его активных групп, как в токене */
export type EffectivePermission = GroupPermission & { name: string; groups: Omit<PermissionGroup, 'isActive'>[] };

export type GroupDetails = AccessGroup & { membersCount: number; permissions: (GroupPermission & { name: string })[] };

/** Приложение-клиент, из которого входят (portal, админка): key передаётся при входе и попадает в токен */
export type AccessApp = {
	id: number;
	key: string;
	name: string;
	description: string | null;
	/** Отключённое - вход и refresh из него не работают */
	isActive: boolean;
	created: string;
};

/** Пользователь в списке: с группами, в которых состоит */
export type AccessUserListItem = AccessUser & { groups: Pick<AccessGroup, 'id' | 'name'>[] };

export type Page<T> = { content: T[]; pagination: PageableResponseDTO<T>['pagination'] };

type ListQuery = { page?: number; size?: number; find?: string; isActive?: boolean };

/** Наибольший size, который принимает API (PageableQueryDto) */
const MAX_PAGE_SIZE = 500;

/** Пользователь в ответе API: связь parent приходит как id (или объект, если её подгрузили) */
type RawUser = Omit<AccessUser, 'parentId'> & { parent?: number | { id: number } | null };

function toUser(raw: RawUser): AccessUser {
	const { parent, ...user } = raw;
	return { ...user, parentId: (typeof parent === 'object' ? parent?.id : parent) ?? null };
}

function api() {
	return useNuxtApp().$auth;
}

export const useAccessStore = defineStore('access', {
	state: () => ({
		/** Справочник прав (loadPermissions) */
		permissions: [] as AccessPermission[],
		/** Все группы с правами и числом участников: фильтры, подписи, «кто имеет право» (loadGroups) */
		groups: [] as GroupDetails[],
	}),

	actions: {
		// ---------- справочники для страниц ----------

		/** withGroups - у каждого права ещё и группы, которым оно выдано */
		async loadPermissions(withGroups = false) {
			this.permissions = (await this.listPermissions({ size: MAX_PAGE_SIZE, withGroups })).content;
		},

		async loadGroups() {
			this.groups = (await this.listGroups({ size: MAX_PAGE_SIZE })).content;
		},

		// ---------- users ----------

		async listUsers(query: ListQuery & { ids?: number[]; groupId?: number }): Promise<Page<AccessUserListItem>> {
			const page = await api().fetch<PageableResponseDTO<RawUser & Pick<AccessUserListItem, 'groups'>>>('/users', { query: { ...query, ids: query.ids?.join(',') } });
			return { content: page.content.map(user => ({ ...toUser(user), groups: user.groups })), pagination: page.pagination };
		},

		/** Итоговые права и группы, из которых они пришли */
		async getUserPermissions(id: number): Promise<EffectivePermission[]> {
			return (await api().fetch<ResponseDTO<EffectivePermission[]>>(`/users/${id}/permissions`)).content;
		},

		async createUser(dto: { username: string; name: string; position?: string | null; parentId?: number | null; avatar?: string | null; password?: string }): Promise<AccessUser & { generatedPassword?: string }> {
			const body = await api().fetch<ResponseDTO<RawUser & { generatedPassword?: string }>>('/users', { method: 'POST', body: dto });
			return { ...toUser(body.content), generatedPassword: body.content.generatedPassword };
		},

		async updateUser(id: number, dto: Partial<Pick<AccessUser, 'username' | 'name' | 'position' | 'parentId' | 'avatar'>>): Promise<AccessUser> {
			const body = await api().fetch<ResponseDTO<RawUser>>(`/users/${id}`, { method: 'PATCH', body: dto });
			return toUser(body.content);
		},

		/**
		 * Загрузка аватара, возвращает ссылку для users.avatar.
		 * В API нет: хранилище не подключено (план - отдельная папка на сервере шлюза, как у файлов CMS) - пока отказ.
		 */
		async uploadAvatar(_file: File): Promise<string> {
			throw new AuthError(501, 'Загрузка фото пока не подключена');
		},

		async setUserActive(id: number, isActive: boolean): Promise<AccessUser> {
			const body = await api().fetch<ResponseDTO<RawUser>>(`/users/${id}/${isActive ? 'unblock' : 'block'}`, { method: 'POST' });
			return toUser(body.content);
		},

		async setUserPassword(id: number, password: string): Promise<void> {
			await api().fetch(`/users/${id}/password`, { method: 'PUT', body: { password } });
		},

		/** Отвязать все способы 2FA (потерян телефон) и снять блокировку ввода кода */
		async resetUserMfa(id: number): Promise<void> {
			await api().fetch(`/users/${id}/mfa`, { method: 'DELETE' });
		},

		/** Отозвать refresh-токены: на всех устройствах придётся войти заново */
		async revokeUserSessions(id: number): Promise<void> {
			await api().fetch(`/users/${id}/sessions`, { method: 'DELETE' });
		},

		async removeUser(id: number): Promise<void> {
			await api().fetch(`/users/${id}`, { method: 'DELETE' });
		},

		// ---------- groups ----------

		/** Группы сразу с правами и числом участников; permission - только те, кому выдано одно из прав */
		async listGroups(query: ListQuery & { permission?: string[] }): Promise<Page<GroupDetails>> {
			return api().fetch<PageableResponseDTO<GroupDetails>>('/groups', { query: { ...query, permission: query.permission?.join(',') } });
		},

		async getGroup(id: number): Promise<GroupDetails> {
			return (await api().fetch<ResponseDTO<GroupDetails>>(`/groups/${id}`)).content;
		},

		async createGroup(dto: { name: string; description?: string | null; icon?: string | null }): Promise<AccessGroup> {
			return (await api().fetch<ResponseDTO<AccessGroup>>('/groups', { method: 'POST', body: dto })).content;
		},

		async updateGroup(id: number, dto: Partial<Pick<AccessGroup, 'name' | 'description' | 'icon' | 'isActive'>>): Promise<AccessGroup> {
			return (await api().fetch<ResponseDTO<AccessGroup>>(`/groups/${id}`, { method: 'PATCH', body: dto })).content;
		},

		async removeGroup(id: number): Promise<void> {
			await api().fetch(`/groups/${id}`, { method: 'DELETE' });
		},

		/** Новый состав группы целиком: кого нет в списке - исключаются, пустой список очищает группу */
		async replaceMembers(id: number, userIds: number[]): Promise<void> {
			await api().fetch(`/groups/${id}/members`, { method: 'PUT', body: { userIds } });
		},

		async setGroupPermissions(id: number, permissions: GroupPermission[]): Promise<GroupDetails> {
			const group = (await api().fetch<ResponseDTO<GroupDetails>>(`/groups/${id}/permissions`, { method: 'PUT', body: { permissions } })).content;
			const cached = this.groups.find(g => g.id === id);
			if(cached) cached.permissions = group.permissions;
			return group;
		},

		// ---------- permissions ----------

		async listPermissions(query: ListQuery & { withGroups?: boolean }): Promise<Page<AccessPermission>> {
			return api().fetch<PageableResponseDTO<AccessPermission>>('/permissions', { query });
		},

		/** Ключ задаётся один раз: на него ссылается код (@HasPermission('KEY')) */
		async createPermission(dto: { key: string; name: string; description?: string | null }): Promise<AccessPermission> {
			const created = (await api().fetch<ResponseDTO<AccessPermission>>('/permissions', { method: 'POST', body: dto })).content;
			this.permissions.push({ ...created, groups: [] });
			return created;
		},

		async updatePermission(id: number, dto: { name?: string; description?: string | null }): Promise<AccessPermission> {
			const updated = (await api().fetch<ResponseDTO<AccessPermission>>(`/permissions/${id}`, { method: 'PATCH', body: dto })).content;
			// Группы в ответе не приходят - в справочнике меняем только подписи
			const permission = this.permissions.find(p => p.id === id);
			if(permission) Object.assign(permission, { name: updated.name, description: updated.description });
			return permission ?? updated;
		},

		async createModifier(id: number, dto: AccessModifier): Promise<AccessModifier> {
			const created = (await api().fetch<ResponseDTO<AccessModifier>>(`/permissions/${id}/modifiers`, { method: 'POST', body: dto })).content;
			this.permissions.find(p => p.id === id)?.modifiers.push(created);
			return created;
		},

		async updateModifier(id: number, key: string, dto: { name?: string; description?: string | null }): Promise<AccessModifier> {
			const updated = (await api().fetch<ResponseDTO<AccessModifier>>(`/permissions/${id}/modifiers/${key}`, { method: 'PATCH', body: dto })).content;
			const modifier = this.permissions.find(p => p.id === id)?.modifiers.find(m => m.key === key);
			if(modifier) Object.assign(modifier, updated);
			return updated;
		},

		// ---------- apps ----------

		async listApps(query: ListQuery): Promise<Page<AccessApp>> {
			return api().fetch<PageableResponseDTO<AccessApp>>('/apps', { query });
		},

		/** Ключ задаётся один раз: его передают клиенты при входе */
		async createApp(dto: { key: string; name: string; description?: string | null }): Promise<AccessApp> {
			return (await api().fetch<ResponseDTO<AccessApp>>('/apps', { method: 'POST', body: dto })).content;
		},

		async updateApp(id: number, dto: Partial<Pick<AccessApp, 'name' | 'description' | 'isActive'>>): Promise<AccessApp> {
			return (await api().fetch<ResponseDTO<AccessApp>>(`/apps/${id}`, { method: 'PATCH', body: dto })).content;
		},
	},
});
