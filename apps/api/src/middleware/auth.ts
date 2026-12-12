import type { NextFunction, Request, Response } from 'express';
import { DEFAULT_ROLE_PERMISSIONS, ModuleCode, PermissionAction, ROLES, RoleCode } from '@holstein/constants';
import { CustomerModel, RoleModel, UserModel } from '../models';
import { AppError } from '../utils/AppError';
import { verifyAccessToken } from '../utils/jwt';

export interface AuthenticatedContext {
  userId: string;
  userType: 'EMPLOYEE' | 'CUSTOMER' | 'DEALER';
  name: string;
  email: string;
  roleCode: RoleCode;
  permissions: Partial<Record<ModuleCode, PermissionAction[]>>;
  organizationId?: string;
  branchId?: string;
  regionId?: string;
  assignedFarmIds?: string[];
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthenticatedContext;
    }
  }
}

async function resolveRolePermissions(
  roleCode: RoleCode,
): Promise<Partial<Record<ModuleCode, PermissionAction[]>>> {
  const roleDoc = await RoleModel.findOne({ code: roleCode, isActive: true }).lean();
  if (!roleDoc) {
    return DEFAULT_ROLE_PERMISSIONS[roleCode] || {};
  }
  const map: Partial<Record<ModuleCode, PermissionAction[]>> = {};
  for (const entry of roleDoc.permissions || []) {
    if (entry.actions && entry.actions.length > 0) {
      map[entry.module] = entry.actions;
    }
  }
  return map;
}

export async function authenticate(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(new AppError('Authentication token is required', 401, 'UNAUTHORIZED'));
    }

    const token = authHeader.slice(7).trim();
    const payload = verifyAccessToken(token);

    if (payload.userType === 'CUSTOMER') {
      const customer = await CustomerModel.findOne({
        _id: payload.sub,
        isDeleted: false,
      }).lean();
      if (!customer || !customer.isActive) {
        return next(new AppError('Customer account is inactive or unavailable', 401, 'ACCOUNT_INACTIVE'));
      }
      const permissions = await resolveRolePermissions(ROLES.CUSTOMER);
      req.auth = {
        userId: String(customer._id),
        userType: 'CUSTOMER',
        name: customer.name,
        email: customer.email,
        roleCode: ROLES.CUSTOMER,
        permissions,
        organizationId: customer.organizationId ? String(customer.organizationId) : undefined,
        branchId: customer.branchId ? String(customer.branchId) : undefined,
      };
      return next();
    }

    const user = await UserModel.findOne({
      _id: payload.sub,
      isDeleted: false,
    }).lean();
    if (!user || !user.isActive) {
      return next(new AppError('User account is inactive or unavailable', 401, 'ACCOUNT_INACTIVE'));
    }

    const permissions = await resolveRolePermissions(user.roleCode);
    req.auth = {
      userId: String(user._id),
      userType: user.roleCode === ROLES.DEALER ? 'DEALER' : 'EMPLOYEE',
      name: user.name,
      email: user.email,
      roleCode: user.roleCode,
      permissions,
      organizationId: user.organizationId ? String(user.organizationId) : undefined,
      branchId: user.branchId ? String(user.branchId) : undefined,
      regionId: user.regionId ? String(user.regionId) : undefined,
      assignedFarmIds: (user.assignedFarmIds || []).map((id) => String(id)),
    };
    return next();
  } catch (error) {
    return next(new AppError('Invalid or expired access token', 401, 'TOKEN_INVALID'));
  }
}

export async function optionalAuthenticate(req: Request, res: Response, next: NextFunction): Promise<void> {
  if (!req.headers.authorization) return next();
  return authenticate(req, res, next);
}
