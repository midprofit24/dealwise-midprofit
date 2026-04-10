import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { User, Role, ModulePermission } from '@shared/schema';

export interface AuthUser extends User {
  role: Role;
  permissions?: ModulePermission[];
}

interface AuthState {
  user: AuthUser | null;
  token: string | null;
  setAuth: (user: AuthUser, token: string) => void;
  logout: () => void;
}

export const useAuth = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      token: null,
      setAuth: (user, token) => set({ user, token }),
      logout: () => set({ user: null, token: null }),
    }),
    {
      name: 'auth-storage',
    }
  )
);

export type PermissionAction = 'viewOwn' | 'viewAll' | 'create' | 'editOwn' | 'editAll' | 'deleteOwn' | 'deleteAll';
export type PermissionModule = 'contracts' | 'clients' | 'templates' | 'users';

export const isAdmin = (user: AuthUser | null): boolean => {
  if (!user) return false;
  return user.role.name === 'Admin';
};

export const isManager = (user: AuthUser | null): boolean => {
  if (!user) return false;
  return user.role.name === 'Manager';
};

export const hasPermission = (
  user: AuthUser | null,
  module: PermissionModule,
  action: PermissionAction
): boolean => {
  if (!user) return false;
  
  if (isAdmin(user)) return true;
  
  const permissions = user.permissions;
  if (!permissions) return false;
  
  const permission = permissions.find(p => p.module === module);
  if (!permission) return false;
  
  switch (action) {
    case 'viewOwn': return permission.viewOwn;
    case 'viewAll': return permission.viewAll;
    case 'create': return permission.canCreate;
    case 'editOwn': return permission.editOwn;
    case 'editAll': return permission.editAll;
    case 'deleteOwn': return permission.deleteOwn;
    case 'deleteAll': return permission.deleteAll;
    default: return false;
  }
};

export const canViewAll = (user: AuthUser | null, module: PermissionModule): boolean => {
  return hasPermission(user, module, 'viewAll');
};

export const canCreate = (user: AuthUser | null, module: PermissionModule): boolean => {
  return hasPermission(user, module, 'create');
};

export const canEditAll = (user: AuthUser | null, module: PermissionModule): boolean => {
  return hasPermission(user, module, 'editAll');
};

export const canDeleteAll = (user: AuthUser | null, module: PermissionModule): boolean => {
  return hasPermission(user, module, 'deleteAll');
};

export const canManageUsers = (user: AuthUser | null): boolean => {
  return isAdmin(user) || isManager(user);
};

export const canManageSettings = (user: AuthUser | null): boolean => {
  return isAdmin(user);
};

export const canManageRoles = (user: AuthUser | null): boolean => {
  return isAdmin(user);
};

export const canManageTemplates = (user: AuthUser | null): boolean => {
  if (isAdmin(user)) return true;
  return hasPermission(user, 'templates', 'editAll');
};

export function usePermissions() {
  const { user } = useAuth();
  
  return {
    user,
    isAdmin: isAdmin(user),
    isManager: isManager(user),
    canManageUsers: canManageUsers(user),
    canManageSettings: canManageSettings(user),
    canManageRoles: canManageRoles(user),
    canManageTemplates: canManageTemplates(user),
    hasPermission: (module: PermissionModule, action: PermissionAction) => 
      hasPermission(user, module, action),
    canViewAll: (module: PermissionModule) => canViewAll(user, module),
    canCreate: (module: PermissionModule) => canCreate(user, module),
    canEditAll: (module: PermissionModule) => canEditAll(user, module),
    canDeleteAll: (module: PermissionModule) => canDeleteAll(user, module),
  };
}
