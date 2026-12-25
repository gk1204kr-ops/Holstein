import { promises as dns } from 'dns';
import bcrypt from 'bcryptjs';
import { DEFAULT_ROLE_PERMISSIONS, ROLES } from '@holstein/constants';
import { isValidVerifiedDomainEmail } from '@holstein/shared-validation';
import {
  CustomerModel,
  RefreshTokenModel,
  RoleModel,
  UserModel,
} from '../../models';
import { AppError } from '../../utils/AppError';
import {
  generateRandomToken,
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../../utils/jwt';
import { sendTransactionalEmail } from '../../config/integrations';
import { env } from '../../config/env';

async function getPermissionsMap(roleCode: keyof typeof DEFAULT_ROLE_PERMISSIONS) {
  const roleDoc = await RoleModel.findOne({ code: roleCode, isActive: true }).lean();
  if (!roleDoc || !roleDoc.permissions?.length) {
    return DEFAULT_ROLE_PERMISSIONS[roleCode] || {};
  }
  const map: Record<string, string[]> = {};
  for (const grant of roleDoc.permissions) {
    map[grant.module] = grant.actions;
  }
  return map;
}

async function issueSessionTokens(params: {
  subjectId: string;
  userType: 'EMPLOYEE' | 'CUSTOMER' | 'DEALER';
  roleCode: keyof typeof DEFAULT_ROLE_PERMISSIONS;
  organizationId?: string;
  branchId?: string;
  regionId?: string;
}) {
  const tokenId = generateRandomToken(16);
  const accessToken = signAccessToken({
    sub: params.subjectId,
    userType: params.userType,
    roleCode: params.roleCode,
    organizationId: params.organizationId,
    branchId: params.branchId,
    regionId: params.regionId,
  });
  const refreshToken = signRefreshToken({
    sub: params.subjectId,
    userType: params.userType,
    tokenId,
  });

  await RefreshTokenModel.create({
    subjectId: params.subjectId,
    userType: params.userType,
    tokenHash: hashToken(refreshToken),
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  });

  return {
    accessToken,
    refreshToken,
    expiresIn: 15 * 60,
  };
}

const MX_CACHE_TTL_MS = 30 * 60 * 1000;
const verifiedDomainCache = new Map<string, { valid: boolean; expiresAt: number }>();

async function checkMxViaDoH(domain: string): Promise<'VALID' | 'INVALID' | 'UNKNOWN'> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    const res = await fetch(
      `https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=MX`,
      { signal: controller.signal },
    );
    clearTimeout(timer);
    if (!res.ok) return 'UNKNOWN';
    const data = (await res.json()) as { Status?: number; Answer?: Array<{ data?: string }> };
    if (data.Status === 3) return 'INVALID';
    const answers = Array.isArray(data.Answer) ? data.Answer : [];
    const hasNonNullMx = answers.some((a) => {
      const mx = String(a.data || '').trim();
      return mx && !mx.endsWith(' .') && mx !== '.';
    });
    if (hasNonNullMx) return 'VALID';
    return data.Status === 0 ? 'INVALID' : 'UNKNOWN';
  } catch {
    return 'UNKNOWN';
  }
}

async function assertEmailDomainReachable(email: string) {
  if (!isValidVerifiedDomainEmail(email)) {
    throw new AppError(
      'Please enter an authentic email address from a real domain (e.g. name@gmail.com).',
      400,
      'INVALID_EMAIL_DOMAIN',
    );
  }
  const domain = email.split('@')[1]?.toLowerCase() || '';
  if (!domain || domain === 'holstein.in') return;

  const cached = verifiedDomainCache.get(domain);
  if (cached && cached.expiresAt > Date.now()) {
    if (!cached.valid) {
      throw new AppError(
        `Email domain "${domain}" could not be verified. Please use an active email domain.`,
        400,
        'INVALID_EMAIL_DOMAIN',
      );
    }
    return;
  }

  let domainValid: boolean | null = null;
  try {
    const mxRecords = await Promise.race([
      dns.resolveMx(domain),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 3500)),
    ]);
    if (Array.isArray(mxRecords)) {
      const activeMx = mxRecords.filter((r) => r.exchange && r.exchange.trim() !== '.');
      domainValid = activeMx.length > 0;
    }
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code === 'ENOTFOUND' || code === 'ENODATA') {
      domainValid = false;
    }
  }

  if (domainValid === null) {
    const doh = await checkMxViaDoH(domain);
    if (doh === 'VALID') domainValid = true;
    else if (doh === 'INVALID') domainValid = false;
  }

  if (domainValid === false) {
    verifiedDomainCache.set(domain, { valid: false, expiresAt: Date.now() + 5 * 60 * 1000 });
    throw new AppError(
      `Email domain "${domain}" does not have active mail servers. Please enter a real email address.`,
      400,
      'INVALID_EMAIL_DOMAIN',
    );
  }

  if (domainValid === true) {
    verifiedDomainCache.set(domain, { valid: true, expiresAt: Date.now() + MX_CACHE_TTL_MS });
  }
}

export const authService = {
  async registerCustomer(input: {
    name: string;
    username?: string;
    email: string;
    phone: string;
    password: string;
  }) {
    await assertEmailDomainReachable(input.email);
    const existing = await CustomerModel.findOne({ email: input.email.toLowerCase(), isDeleted: false });
    if (existing) {
      throw new AppError('An account with this email already exists', 409, 'EMAIL_EXISTS');
    }
    const cleanUsername = input.username?.trim().toLowerCase() || undefined;
    if (cleanUsername) {
      const existingUsername = await CustomerModel.findOne({
        username: cleanUsername,
        isDeleted: false,
      });
      if (existingUsername) {
        throw new AppError('This username is already taken', 409, 'USERNAME_EXISTS');
      }
    }

    const passwordHash = await bcrypt.hash(input.password, 12);
    const verificationToken = generateRandomToken(24);
    const customer = await CustomerModel.create({
      name: input.name,
      username: cleanUsername,
      email: input.email.toLowerCase(),
      phone: input.phone,
      passwordHash,
      emailVerified: false,
      emailVerificationTokenHash: hashToken(verificationToken),
    });

    await sendTransactionalEmail({
      to: customer.email,
      subject: 'Verify your Holstein Nutrition account',
      html: `<p>Hello ${customer.name},</p><p>Verify your email using: <a href="${env.webUrl}/verify-email?token=${verificationToken}">Verify Account</a></p>`,
    });

    const tokens = await issueSessionTokens({
      subjectId: String(customer._id),
      userType: 'CUSTOMER',
      roleCode: ROLES.CUSTOMER,
    });

    const permissions = await getPermissionsMap(ROLES.CUSTOMER);

    return {
      user: {
        _id: String(customer._id),
        userType: 'CUSTOMER' as const,
        name: customer.name,
        username: customer.username,
        email: customer.email,
        phone: customer.phone,
        roleCode: ROLES.CUSTOMER,
        permissions,
        emailVerified: customer.emailVerified,
        isActive: customer.isActive,
      },
      tokens,
    };
  },

  async login(input: {
    email: string;
    password: string;
    portal?: 'CUSTOMER' | 'EMPLOYEE' | 'DEALER';
    fcmToken?: string;
  }) {
    const email = input.email.toLowerCase();

    // Customer authentication remains strictly separate from employee/dealer authentication
    if (input.portal === 'CUSTOMER') {
      return this.loginCustomer(email, input.password, input.fcmToken);
    }
    if (input.portal === 'EMPLOYEE' || input.portal === 'DEALER') {
      return this.loginEnterpriseUser(email, input.password, input.fcmToken, input.portal);
    }

    // Unified login (e.g. Android app without pre-selecting portal): check enterprise user first, then customer
    const enterpriseUser = await UserModel.findOne({ email, isDeleted: false }).select('+passwordHash');
    if (enterpriseUser) {
      return this.loginEnterpriseUser(email, input.password, input.fcmToken);
    }
    return this.loginCustomer(email, input.password, input.fcmToken);
  },

  async loginCustomer(email: string, password: string, fcmToken?: string) {
    const customer = await CustomerModel.findOne({ email, isDeleted: false }).select('+passwordHash');
    if (!customer) {
      throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }
    if (!customer.isActive) {
      throw new AppError('Your account has been deactivated', 403, 'ACCOUNT_INACTIVE');
    }
    if (!customer.passwordHash) {
      throw new AppError('Please set a web password using Forgot Password before signing in', 401, 'INVALID_CREDENTIALS');
    }

    const valid = await bcrypt.compare(password, customer.passwordHash);
    if (!valid) {
      throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }

    customer.lastLoginAt = new Date();
    if (fcmToken && !customer.fcmTokens.includes(fcmToken)) {
      customer.fcmTokens.push(fcmToken);
    }
    await customer.save();

    const tokens = await issueSessionTokens({
      subjectId: String(customer._id),
      userType: 'CUSTOMER',
      roleCode: ROLES.CUSTOMER,
    });
    const permissions = await getPermissionsMap(ROLES.CUSTOMER);

    return {
      user: {
        _id: String(customer._id),
        userType: 'CUSTOMER' as const,
        name: customer.name,
        username: customer.username,
        email: customer.email,
        phone: customer.phone,
        avatarUrl: customer.avatarUrl,
        roleCode: ROLES.CUSTOMER,
        permissions,
        emailVerified: customer.emailVerified,
        isActive: customer.isActive,
      },
      tokens,
    };
  },

  async loginEnterpriseUser(
    email: string,
    password: string,
    fcmToken?: string,
    expectedPortal?: 'EMPLOYEE' | 'DEALER',
  ) {
    const user = await UserModel.findOne({ email, isDeleted: false }).select('+passwordHash');
    if (!user) {
      throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }
    if (!user.isActive) {
      throw new AppError('Your account has been deactivated', 403, 'ACCOUNT_INACTIVE');
    }
    if (expectedPortal === 'DEALER' && user.roleCode !== ROLES.DEALER) {
      throw new AppError('Dealer credentials required for dealer login', 403, 'PORTAL_MISMATCH');
    }
    if (expectedPortal === 'EMPLOYEE' && user.roleCode === ROLES.DEALER) {
      throw new AppError('Employee credentials required for admin login', 403, 'PORTAL_MISMATCH');
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }

    user.lastLoginAt = new Date();
    if (fcmToken && !user.fcmTokens.includes(fcmToken)) {
      user.fcmTokens.push(fcmToken);
    }
    await user.save();

    const userType = user.roleCode === ROLES.DEALER ? ('DEALER' as const) : ('EMPLOYEE' as const);
    const tokens = await issueSessionTokens({
      subjectId: String(user._id),
      userType,
      roleCode: user.roleCode,
      organizationId: user.organizationId ? String(user.organizationId) : undefined,
      branchId: user.branchId ? String(user.branchId) : undefined,
      regionId: user.regionId ? String(user.regionId) : undefined,
    });
    const permissions = await getPermissionsMap(user.roleCode);

    return {
      user: {
        _id: String(user._id),
        userType,
        name: user.name,
        email: user.email,
        phone: user.phone,
        avatarUrl: user.avatarUrl,
        roleCode: user.roleCode,
        permissions,
        organizationId: user.organizationId ? String(user.organizationId) : undefined,
        branchId: user.branchId ? String(user.branchId) : undefined,
        regionId: user.regionId ? String(user.regionId) : undefined,
        assignedFarmIds: (user.assignedFarmIds || []).map((id) => String(id)),
        emailVerified: true,
        isActive: user.isActive,
      },
      tokens,
    };
  },

  async refreshSession(rawRefreshToken: string) {
    const payload = verifyRefreshToken(rawRefreshToken);
    const tokenHash = hashToken(rawRefreshToken);
    const stored = await RefreshTokenModel.findOne({ tokenHash });
    if (!stored || stored.revokedAt || stored.expiresAt < new Date()) {
      throw new AppError('Refresh token is invalid or revoked', 401, 'REFRESH_TOKEN_INVALID');
    }

    // Rotate refresh token
    stored.revokedAt = new Date();
    await stored.save();

    if (payload.userType === 'CUSTOMER') {
      const customer = await CustomerModel.findOne({ _id: payload.sub, isDeleted: false });
      if (!customer || !customer.isActive) {
        throw new AppError('Account is inactive', 401, 'ACCOUNT_INACTIVE');
      }
      const tokens = await issueSessionTokens({
        subjectId: String(customer._id),
        userType: 'CUSTOMER',
        roleCode: ROLES.CUSTOMER,
      });
      const permissions = await getPermissionsMap(ROLES.CUSTOMER);
      return {
        user: {
          _id: String(customer._id),
          userType: 'CUSTOMER' as const,
          name: customer.name,
          username: customer.username,
          email: customer.email,
          phone: customer.phone,
          roleCode: ROLES.CUSTOMER,
          permissions,
          emailVerified: customer.emailVerified,
          isActive: customer.isActive,
        },
        tokens,
      };
    }

    const user = await UserModel.findOne({ _id: payload.sub, isDeleted: false });
    if (!user || !user.isActive) {
      throw new AppError('Account is inactive', 401, 'ACCOUNT_INACTIVE');
    }
    const userType = user.roleCode === ROLES.DEALER ? ('DEALER' as const) : ('EMPLOYEE' as const);
    const tokens = await issueSessionTokens({
      subjectId: String(user._id),
      userType,
      roleCode: user.roleCode,
      organizationId: user.organizationId ? String(user.organizationId) : undefined,
      branchId: user.branchId ? String(user.branchId) : undefined,
      regionId: user.regionId ? String(user.regionId) : undefined,
    });
    const permissions = await getPermissionsMap(user.roleCode);
    return {
      user: {
        _id: String(user._id),
        userType,
        name: user.name,
        email: user.email,
        phone: user.phone,
        roleCode: user.roleCode,
        permissions,
        organizationId: user.organizationId ? String(user.organizationId) : undefined,
        branchId: user.branchId ? String(user.branchId) : undefined,
        regionId: user.regionId ? String(user.regionId) : undefined,
        assignedFarmIds: (user.assignedFarmIds || []).map((id) => String(id)),
        emailVerified: true,
        isActive: user.isActive,
      },
      tokens,
    };
  },

  async logout(rawRefreshToken?: string) {
    if (!rawRefreshToken) return;
    await RefreshTokenModel.updateOne(
      { tokenHash: hashToken(rawRefreshToken) },
      { $set: { revokedAt: new Date() } },
    );
  },

  async requestPasswordReset(email: string) {
    const customer = await CustomerModel.findOne({ email: email.toLowerCase(), isDeleted: false });
    if (!customer) {
      return { resetRequested: true };
    }
    const resetToken = generateRandomToken(24);
    customer.passwordResetTokenHash = hashToken(resetToken);
    customer.passwordResetExpiresAt = new Date(Date.now() + 60 * 60 * 1000);
    await customer.save();

    const resetUrl = `${env.webUrl}/reset-password?token=${resetToken}`;
    const emailResult = await sendTransactionalEmail({
      to: customer.email,
      subject: 'Reset your Holstein Nutrition password',
      html: `
        <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #E6DEC8;border-radius:12px;">
          <h2 style="color:#1E5B32;margin-top:0;">Holstein Nutrition — Password Reset</h2>
          <p style="color:#374151;font-size:14px;line-height:1.5;">
            Hello ${customer.name},<br/>
            We received a request to reset the password for your Holstein Nutrition account.
          </p>
          <p style="margin:24px 0;">
            <a href="${resetUrl}" style="display:inline-block;background:#1E5B32;color:#ffffff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:bold;">
              Reset Password
            </a>
          </p>
          <p style="color:#6B7280;font-size:12px;">
            This link expires in 1 hour. If you did not request this, you can safely ignore this email.
          </p>
        </div>
      `,
    });

    return {
      resetRequested: true,
      emailDelivered: emailResult.delivered,
      deliveryProvider: emailResult.provider,
      ...(emailResult.reason ? { reason: emailResult.reason } : {}),
    };
  },

  async resetPassword(token: string, newPassword: string) {
    const customer = await CustomerModel.findOne({
      passwordResetTokenHash: hashToken(token),
      passwordResetExpiresAt: { $gt: new Date() },
    }).select('+passwordResetTokenHash +passwordResetExpiresAt');
    if (!customer) {
      throw new AppError('Reset token is invalid or expired', 400, 'RESET_TOKEN_INVALID');
    }
    customer.passwordHash = await bcrypt.hash(newPassword, 12);
    customer.passwordResetTokenHash = undefined;
    customer.passwordResetExpiresAt = undefined;
    await customer.save();
  },

  async changePassword(params: {
    userId: string;
    userType: 'CUSTOMER' | 'EMPLOYEE' | 'DEALER';
    currentPassword: string;
    newPassword: string;
  }) {
    if (params.userType === 'CUSTOMER') {
      const customer = await CustomerModel.findOne({ _id: params.userId, isDeleted: false }).select('+passwordHash');
      if (!customer || !customer.passwordHash) throw new AppError('Account not found', 404, 'USER_NOT_FOUND');
      const matches = await bcrypt.compare(params.currentPassword, customer.passwordHash);
      if (!matches) throw new AppError('Current password is incorrect', 400, 'INVALID_CURRENT_PASSWORD');
      customer.passwordHash = await bcrypt.hash(params.newPassword, 12);
      await customer.save();
      return;
    }

    const user = await UserModel.findOne({ _id: params.userId, isDeleted: false }).select('+passwordHash');
    if (!user) throw new AppError('Account not found', 404, 'USER_NOT_FOUND');
    const matches = await bcrypt.compare(params.currentPassword, user.passwordHash);
    if (!matches) throw new AppError('Current password is incorrect', 400, 'INVALID_CURRENT_PASSWORD');
    user.passwordHash = await bcrypt.hash(params.newPassword, 12);
    await user.save();
  },

  async verifyEmailDomain(email: string) {
    const clean = String(email || '').trim().toLowerCase();
    await assertEmailDomainReachable(clean);
    const domain = clean.split('@')[1] || '';
    return { valid: true, domain };
  },

  async verifyEmail(token: string) {
    const customer = await CustomerModel.findOne({
      emailVerificationTokenHash: hashToken(token),
    }).select('+emailVerificationTokenHash');
    if (!customer) {
      throw new AppError('Verification token is invalid', 400, 'VERIFICATION_TOKEN_INVALID');
    }
    customer.emailVerified = true;
    customer.emailVerificationTokenHash = undefined;
    await customer.save();
  },
};
