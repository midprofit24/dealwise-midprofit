import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { storage } from '../storage';
import type { User, Role, ModulePermission } from '@shared/schema';

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';

export interface AuthUser extends User {
  role: Role;
  permissions: ModulePermission[];
}

export interface AuthRequest extends Request {
  userId?: number;
  user?: AuthUser;
}

export const authMiddleware = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'Brak tokenu autoryzacji' });
    }

    const token = authHeader.substring(7);
    
    const decoded = jwt.verify(token, JWT_SECRET) as { userId: number };
    
    const user = await storage.getUser(decoded.userId);
    
    if (!user || !user.isActive) {
      return res.status(401).json({ message: 'Nieważny token lub użytkownik nieaktywny' });
    }

    const role = await storage.getRole(user.roleId);
    const permissions = await storage.getPermissionsForRole(user.roleId);
    
    req.userId = user.id;
    req.user = {
      ...user,
      role: role!,
      permissions,
    };
    
    next();
  } catch (error) {
    return res.status(401).json({ message: 'Nieważny token' });
  }
};

export const hasPermission = (user: AuthUser, module: string, action: string): boolean => {
  const permission = user.permissions.find(p => p.module === module);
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

export const canViewAll = (user: AuthUser, module: string): boolean => {
  return hasPermission(user, module, 'viewAll');
};

export const canCreate = (user: AuthUser, module: string): boolean => {
  return hasPermission(user, module, 'create');
};

export const canEditAll = (user: AuthUser, module: string): boolean => {
  return hasPermission(user, module, 'editAll');
};

export const canDeleteAll = (user: AuthUser, module: string): boolean => {
  return hasPermission(user, module, 'deleteAll');
};

export const isAdmin = (user: AuthUser | undefined): boolean => {
  if (!user) return false;
  return user.role.name === 'Admin';
};

export const generateToken = (userId: number): string => {
  return jwt.sign({ userId }, JWT_SECRET, { expiresIn: '7d' });
};
