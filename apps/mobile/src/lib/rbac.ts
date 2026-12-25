import {
  MODULES,
  PERMISSION_ACTIONS,
  ROLES,
  type ModuleCode,
  type PermissionAction,
  type RoleCode,
} from '@holstein/constants';
import type { AuthUserDTO } from '@holstein/shared-types';
import { hasPermission } from '@holstein/shared-utils';

export type MobilePersona =
  | 'CUSTOMER'
  | 'FARM_MANAGER'
  | 'MILK_COLLECTOR'
  | 'TELECALLER'
  | 'SALES_OFFICER'
  | 'SALES_MANAGER'
  | 'VETERINARY_OFFICER'
  | 'HR_STAFF';

export function resolveMobilePersona(
  roleCode: RoleCode | string | undefined,
): MobilePersona {
  switch (roleCode) {
    case ROLES.CUSTOMER:
    case ROLES.DEALER:
      return 'CUSTOMER';
    case ROLES.FARM_MANAGER:
    case ROLES.FARM_OWNER:
      return 'FARM_MANAGER';
    case ROLES.MILK_COLLECTOR:
      return 'MILK_COLLECTOR';
    case ROLES.TELECALLER:
      return 'TELECALLER';
    case ROLES.SALES_OFFICER:
    case ROLES.SALESMAN:
      return 'SALES_OFFICER';
    case ROLES.SALES_MANAGER:
    case ROLES.CRM_MANAGER:
    case ROLES.NATIONAL_SALES_MANAGER:
    case ROLES.REGIONAL_MANAGER:
    case ROLES.AREA_MANAGER:
    case ROLES.TERRITORY_MANAGER:
    case ROLES.BRANCH_MANAGER:
    case ROLES.SUPER_ADMIN:
    case ROLES.ADMIN:
      return 'SALES_MANAGER';
    case ROLES.VETERINARY_OFFICER:
      return 'VETERINARY_OFFICER';
    case ROLES.HR_MANAGER:
    case ROLES.HR_EXECUTIVE:
    case ROLES.EMPLOYEE:
      return 'HR_STAFF';
    default:
      return 'CUSTOMER';
  }
}

export function getPersonaLabel(user: AuthUserDTO | null | undefined): string {
  if (!user) return 'Guest';
  if (user.roleCode === ROLES.DEALER) return 'Dealer Partner';
  const persona = resolveMobilePersona(user.roleCode);
  switch (persona) {
    case 'CUSTOMER':
      return 'Customer';
    case 'FARM_MANAGER':
      return 'Farm Manager';
    case 'MILK_COLLECTOR':
      return 'Milk Collector';
    case 'TELECALLER':
      return 'Telecaller';
    case 'SALES_OFFICER':
      return 'Sales Officer';
    case 'SALES_MANAGER':
      return user.roleCode === ROLES.CRM_MANAGER
        ? 'CRM Manager'
        : user.roleCode === ROLES.SUPER_ADMIN
          ? 'Super Admin'
          : 'Sales Manager';
    case 'VETERINARY_OFFICER':
      return 'Veterinary Officer';
    case 'HR_STAFF':
      return 'Operations Staff';
  }
}

export function canAccessModule(
  user: Pick<AuthUserDTO, 'roleCode' | 'permissions'> | null | undefined,
  module: ModuleCode,
  action: PermissionAction = PERMISSION_ACTIONS.VIEW,
): boolean {
  return hasPermission(user, module, action);
}

export function canAccessAnyModule(
  user: Pick<AuthUserDTO, 'roleCode' | 'permissions'> | null | undefined,
  modules: ModuleCode[],
  action: PermissionAction = PERMISSION_ACTIONS.VIEW,
): boolean {
  return modules.some((m) => hasPermission(user, m, action));
}

export function isStaffPersona(user: AuthUserDTO | null | undefined): boolean {
  if (!user) return false;
  return resolveMobilePersona(user.roleCode) !== 'CUSTOMER';
}

export const MODULE_CODES = MODULES;
export const ACTIONS = PERMISSION_ACTIONS;
