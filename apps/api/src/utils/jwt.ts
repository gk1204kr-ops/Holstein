import jwt, { SignOptions } from 'jsonwebtoken';
import crypto from 'crypto';
import type { AuthUserType } from '@holstein/shared-types';
import type { RoleCode } from '@holstein/constants';
import { env } from '../config/env';

export interface AccessTokenPayload {
  sub: string;
  userType: AuthUserType;
  roleCode: RoleCode;
  organizationId?: string;
  branchId?: string;
  regionId?: string;
}

export interface RefreshTokenPayload {
  sub: string;
  userType: AuthUserType;
  tokenId: string;
}

export function signAccessToken(payload: AccessTokenPayload): string {
  return jwt.sign(payload, env.jwtAccessSecret, {
    expiresIn: env.jwtAccessExpiresIn as SignOptions['expiresIn'],
  });
}

export function signRefreshToken(payload: RefreshTokenPayload): string {
  return jwt.sign(payload, env.jwtRefreshSecret, {
    expiresIn: env.jwtRefreshExpiresIn as SignOptions['expiresIn'],
  });
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  return jwt.verify(token, env.jwtAccessSecret) as AccessTokenPayload;
}

export function verifyRefreshToken(token: string): RefreshTokenPayload {
  return jwt.verify(token, env.jwtRefreshSecret) as RefreshTokenPayload;
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function generateRandomToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('hex');
}
