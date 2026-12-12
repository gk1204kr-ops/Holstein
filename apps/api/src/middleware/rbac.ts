import type { NextFunction, Request, Response } from 'express';
import { ModuleCode, PermissionAction, ROLES, RoleCode } from '@holstein/constants';
import { AppError } from '../utils/AppError';
import type { AuthenticatedContext } from './auth';

export function requirePermission(module: ModuleCode, action: PermissionAction) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) {
      return next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
    }
    if (req.auth.roleCode === ROLES.SUPER_ADMIN) {
      return next();
    }
    const actions = req.auth.permissions[module];
    if (!actions || (!actions.includes(action) && !actions.includes('MANAGE'))) {
      return next(
        new AppError(`Access denied: missing ${action} permission on ${module}`, 403, 'FORBIDDEN'),
      );
    }
    return next();
  };
}

export function requireRoles(...allowedRoles: RoleCode[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) {
      return next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
    }
    if (!allowedRoles.includes(req.auth.roleCode)) {
      return next(new AppError('Your role does not have access to this resource', 403, 'FORBIDDEN'));
    }
    return next();
  };
}

export function requireCommerceActor(req: Request, _res: Response, next: NextFunction) {
  if (!req.auth) {
    return next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
  }
  if (req.auth.userType !== 'CUSTOMER' && req.auth.userType !== 'DEALER') {
    return next(
      new AppError('Customer or Dealer account required for shopping operations', 403, 'FORBIDDEN'),
    );
  }
  return next();
}

/**
 * Enforces organization, branch, region, and assigned-farm scoping on database queries.
 */
export function buildTenantScopeFilter(
  auth: AuthenticatedContext,
  options: { branchField?: string; regionField?: string; farmField?: string } = {},
): Record<string, unknown> {
  if (auth.roleCode === ROLES.SUPER_ADMIN || auth.roleCode === ROLES.ADMIN) {
    return {};
  }

  const filter: Record<string, unknown> = {};
  if (auth.roleCode === ROLES.BRANCH_MANAGER && auth.branchId && options.branchField) {
    filter[options.branchField] = auth.branchId;
  }
  if (auth.roleCode === ROLES.REGIONAL_MANAGER && auth.regionId && options.regionField) {
    filter[options.regionField] = auth.regionId;
  }
  if (
    (auth.roleCode === ROLES.FARM_OWNER ||
      auth.roleCode === ROLES.FARM_MANAGER ||
      auth.roleCode === ROLES.VETERINARY_OFFICER ||
      auth.roleCode === ROLES.MILK_COLLECTOR) &&
    auth.assignedFarmIds &&
    auth.assignedFarmIds.length > 0 &&
    options.farmField
  ) {
    filter[options.farmField] = { $in: auth.assignedFarmIds };
  }
  return filter;
}
