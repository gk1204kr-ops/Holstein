import { Router } from 'express';
import {
  changePasswordSchema,
  customerRegisterSchema,
  forgotPasswordSchema,
  loginSchema,
  refreshTokenSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from '@holstein/shared-validation';
import { authenticate } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import { sendSuccess } from '../../utils/apiResponse';
import { authService } from './auth.service';
import { CustomerModel, UserModel } from '../../models';

export const authRouter: Router = Router();

/**
 * @openapi
 * /auth/customer/register:
 *   post:
 *     tags: [Auth]
 *     summary: Register a new e-commerce customer
 */
authRouter.get('/verify-email-domain', async (req, res, next) => {
  try {
    const email = typeof req.query.email === 'string' ? req.query.email : '';
    const result = await authService.verifyEmailDomain(email);
    return sendSuccess(res, result, 'Email domain verified');
  } catch (err) {
    return next(err);
  }
});

authRouter.post('/customer/register', validateBody(customerRegisterSchema), async (req, res, next) => {
  try {
    const result = await authService.registerCustomer(req.body);
    return sendSuccess(res, result, 'Registration successful', 201);
  } catch (err) {
    return next(err);
  }
});

authRouter.post('/login', validateBody(loginSchema), async (req, res, next) => {
  try {
    const result = await authService.login(req.body);
    return sendSuccess(res, result, 'Login successful');
  } catch (err) {
    return next(err);
  }
});

authRouter.post('/refresh', validateBody(refreshTokenSchema), async (req, res, next) => {
  try {
    const result = await authService.refreshSession(req.body.refreshToken);
    return sendSuccess(res, result, 'Session refreshed');
  } catch (err) {
    return next(err);
  }
});

authRouter.post('/logout', async (req, res, next) => {
  try {
    await authService.logout(req.body?.refreshToken);
    return sendSuccess(res, null, 'Logged out');
  } catch (err) {
    return next(err);
  }
});

authRouter.post('/forgot-password', validateBody(forgotPasswordSchema), async (req, res, next) => {
  try {
    const result = await authService.requestPasswordReset(req.body.email);
    return sendSuccess(res, result, 'If an account exists, a reset link has been sent');
  } catch (err) {
    return next(err);
  }
});

authRouter.post('/reset-password', validateBody(resetPasswordSchema), async (req, res, next) => {
  try {
    await authService.resetPassword(req.body.token, req.body.newPassword);
    return sendSuccess(res, null, 'Password updated successfully');
  } catch (err) {
    return next(err);
  }
});

authRouter.post('/change-password', authenticate, validateBody(changePasswordSchema), async (req, res, next) => {
  try {
    await authService.changePassword({
      userId: req.auth!.userId,
      userType: req.auth!.userType,
      currentPassword: req.body.currentPassword,
      newPassword: req.body.newPassword,
    });
    return sendSuccess(res, null, 'Password changed successfully');
  } catch (err) {
    return next(err);
  }
});

authRouter.post('/verify-email', validateBody(verifyEmailSchema), async (req, res, next) => {
  try {
    await authService.verifyEmail(req.body.token);
    return sendSuccess(res, null, 'Email verified successfully');
  } catch (err) {
    return next(err);
  }
});

authRouter.get('/me', authenticate, async (req, res, next) => {
  try {
    let phone: string | undefined;
    let username: string | undefined;
    let avatarUrl: string | undefined;
    let assignedFarmIds = req.auth!.assignedFarmIds;

    if (req.auth!.userType === 'CUSTOMER') {
      const c = await CustomerModel.findById(req.auth!.userId)
        .select('phone username avatarUrl')
        .lean();
      phone = c?.phone;
      username = c?.username;
      avatarUrl = c?.avatarUrl;
    } else {
      const u = await UserModel.findById(req.auth!.userId)
        .select('phone avatarUrl assignedFarmIds')
        .lean();
      phone = u?.phone;
      avatarUrl = u?.avatarUrl;
      if (u?.assignedFarmIds) {
        assignedFarmIds = u.assignedFarmIds.map((id) => String(id));
      }
    }

    return sendSuccess(res, {
      _id: req.auth!.userId,
      userType: req.auth!.userType,
      name: req.auth!.name,
      username,
      email: req.auth!.email,
      phone,
      avatarUrl,
      roleCode: req.auth!.roleCode,
      permissions: req.auth!.permissions,
      organizationId: req.auth!.organizationId,
      branchId: req.auth!.branchId,
      regionId: req.auth!.regionId,
      assignedFarmIds,
      emailVerified: true,
      isActive: true,
    });
  } catch (err) {
    return next(err);
  }
});

authRouter.patch('/me', authenticate, async (req, res, next) => {
  try {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : undefined;
    const phone = typeof req.body.phone === 'string' ? req.body.phone.trim() : undefined;
    const avatarUrl = typeof req.body.avatarUrl === 'string' ? req.body.avatarUrl.trim() : undefined;
    const update: Record<string, unknown> = {};
    if (name) update.name = name;
    if (phone) update.phone = phone;
    if (avatarUrl !== undefined) update.avatarUrl = avatarUrl;

    if (req.auth!.userType === 'CUSTOMER') {
      const updated = await CustomerModel.findByIdAndUpdate(req.auth!.userId, update, { new: true }).lean();
      return sendSuccess(res, updated, 'Profile updated');
    }
    const updated = await UserModel.findByIdAndUpdate(req.auth!.userId, update, { new: true }).lean();
    return sendSuccess(res, updated, 'Profile updated');
  } catch (err) {
    return next(err);
  }
});
