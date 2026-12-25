import { Request, Response, NextFunction } from 'express';
import { ModuleName, PermissionAction } from '../models/Role';
import { ApiError } from '../utils/ApiError';

export const hasPermission = (
  user: Express.Request['user'],
  module: ModuleName,
  action: PermissionAction
): boolean => {
  if (!user || !user.role) return false;
  if (user.role.slug === 'super_admin') return true;

  const modPerm = user.role.permissions?.find((p) => p.module === module);
  if (!modPerm) return false;
  return modPerm.actions.includes(action);
};

export const requirePermission = (module: ModuleName, action: PermissionAction) => {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(ApiError.unauthorized('Authentication required'));
    }
    if (!hasPermission(req.user, module, action)) {
      return next(
        ApiError.forbidden(`Access denied: missing '${action}' permission for '${module}'`)
      );
    }
    next();
  };
};

export const requireRoles = (...roleSlugs: string[]) => {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user || !req.user.role) {
      return next(ApiError.unauthorized('Authentication required'));
    }
    if (req.user.role.slug === 'super_admin' || roleSlugs.includes(req.user.role.slug)) {
      return next();
    }
    return next(ApiError.forbidden('Access denied for your role'));
  };
};
