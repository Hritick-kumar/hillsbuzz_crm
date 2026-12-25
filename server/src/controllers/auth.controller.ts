import { Request, Response } from 'express';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { User, IUser } from '../models/User';
import { IRole } from '../models/Role';
import { ApiError } from '../utils/ApiError';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';
import { logAudit } from '../services/audit.service';
import { sendEmail } from '../services/email.service';

const hashToken = (token: string): string =>
  crypto.createHash('sha256').update(token).digest('hex');

const signAccessToken = (userId: string, roleId: string): string => {
  return jwt.sign({ sub: userId, roleId }, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
};

const signRefreshToken = (userId: string): string => {
  return jwt.sign({ sub: userId, jti: crypto.randomUUID() }, env.JWT_REFRESH_SECRET, {
    expiresIn: env.JWT_REFRESH_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
};

const setRefreshCookie = (res: Response, token: string) => {
  res.cookie('refreshToken', token, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: env.NODE_ENV === 'production' ? 'strict' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/api/v1/auth',
  });
};

export const login = asyncHandler(async (req: Request, res: Response) => {
  const { email, password } = req.body as { email: string; password: string };

  const user = await User.findOne({ email: email.toLowerCase(), isDeleted: false })
    .select('+password +refreshTokens')
    .populate<{ role: IRole }>('role');

  if (!user) {
    await logAudit({
      req,
      userEmail: email,
      action: 'LOGIN_FAILED',
      module: 'auth',
      details: { reason: 'User not found' },
      status: 'FAILURE',
    });
    throw ApiError.unauthorized('Invalid email or password');
  }

  if (user.lockUntil && user.lockUntil > new Date()) {
    throw ApiError.tooManyRequests(
      `Account temporarily locked due to failed login attempts. Try again after ${user.lockUntil.toLocaleTimeString('en-IN')}.`
    );
  }

  if (!user.isActive) {
    throw ApiError.forbidden('Account is deactivated. Contact your administrator.');
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    user.failedLoginAttempts = (user.failedLoginAttempts || 0) + 1;
    if (user.failedLoginAttempts >= 5) {
      user.lockUntil = new Date(Date.now() + 15 * 60 * 1000);
    }
    await user.save();
    await logAudit({
      req,
      userId: String(user._id),
      userEmail: user.email,
      action: 'LOGIN_FAILED',
      module: 'auth',
      details: { attempts: user.failedLoginAttempts },
      status: 'FAILURE',
    });
    throw ApiError.unauthorized('Invalid email or password');
  }

  // Reset failed attempts on success
  user.failedLoginAttempts = 0;
  user.lockUntil = undefined;
  user.lastLoginAt = new Date();

  const accessToken = signAccessToken(String(user._id), String(user.role._id));
  const refreshToken = signRefreshToken(String(user._id));

  // Keep up to 5 active sessions
  user.refreshTokens = [
    ...(user.refreshTokens || []).filter((rt: { expiresAt: Date }) => rt.expiresAt > new Date()).slice(-4),
    {
      tokenHash: hashToken(refreshToken),
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      createdAt: new Date(),
      userAgent: req.get('user-agent'),
      ip: req.ip,
    },
  ];
  await user.save();

  setRefreshCookie(res, refreshToken);

  await logAudit({
    req,
    userId: String(user._id),
    userEmail: user.email,
    action: 'LOGIN_SUCCESS',
    module: 'auth',
  });

  return sendSuccess(
    res,
    {
      accessToken,
      refreshToken,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        avatar: user.avatar,
        phone: user.phone,
        employee: user.employee,
        role: user.role,
      },
    },
    'Login successful'
  );
});

export const refreshAccessToken = asyncHandler(async (req: Request, res: Response) => {
  const token = req.cookies?.refreshToken || (req.body?.refreshToken as string | undefined);
  if (!token) {
    throw ApiError.unauthorized('Refresh token is required');
  }

  let decoded: { sub: string };
  try {
    decoded = jwt.verify(token, env.JWT_REFRESH_SECRET) as { sub: string };
  } catch {
    throw ApiError.unauthorized('Invalid or expired refresh token');
  }

  const user = await User.findById(decoded.sub)
    .select('+refreshTokens')
    .populate<{ role: IRole }>('role');

  if (!user || user.isDeleted || !user.isActive) {
    throw ApiError.unauthorized('User account is unavailable');
  }

  const incomingHash = hashToken(token);
  const existingIdx = (user.refreshTokens || []).findIndex(
    (rt: { tokenHash: string; expiresAt: Date }) =>
      rt.tokenHash === incomingHash && rt.expiresAt > new Date()
  );

  if (existingIdx === -1) {
    // Possible token reuse: clear all refresh tokens for safety
    user.refreshTokens = [];
    await user.save();
    throw ApiError.unauthorized('Refresh token revoked or reused. Please log in again.');
  }

  // Rotate refresh token
  user.refreshTokens.splice(existingIdx, 1);
  const newAccessToken = signAccessToken(String(user._id), String(user.role._id));
  const newRefreshToken = signRefreshToken(String(user._id));

  user.refreshTokens.push({
    tokenHash: hashToken(newRefreshToken),
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    createdAt: new Date(),
    userAgent: req.get('user-agent'),
    ip: req.ip,
  });
  await user.save();

  setRefreshCookie(res, newRefreshToken);

  return sendSuccess(res, { accessToken: newAccessToken, refreshToken: newRefreshToken }, 'Token refreshed');
});

export const logout = asyncHandler(async (req: Request, res: Response) => {
  const token = req.cookies?.refreshToken || (req.body?.refreshToken as string | undefined);
  if (token && req.user) {
    const tokenHash = hashToken(token);
    await User.updateOne(
      { _id: req.user._id },
      { $pull: { refreshTokens: { tokenHash } } }
    );
    await logAudit({ req, action: 'LOGOUT', module: 'auth' });
  }
  res.clearCookie('refreshToken', { path: '/api/v1/auth' });
  return sendSuccess(res, null, 'Logged out successfully');
});

export const getMe = asyncHandler(async (req: Request, res: Response) => {
  const user = await User.findById(req.user?._id).populate('role').populate('employee');
  if (!user) throw ApiError.notFound('User not found');
  return sendSuccess(res, user, 'Current user retrieved');
});

export const changePassword = asyncHandler(async (req: Request, res: Response) => {
  const { currentPassword, newPassword } = req.body as {
    currentPassword: string;
    newPassword: string;
  };
  const user = (await User.findById(req.user?._id).select('+password')) as IUser | null;
  if (!user) throw ApiError.notFound('User not found');

  const isMatch = await user.comparePassword(currentPassword);
  if (!isMatch) throw ApiError.badRequest('Current password is incorrect');

  user.password = newPassword;
  user.refreshTokens = [];
  await user.save();

  await logAudit({ req, action: 'CHANGE_PASSWORD', module: 'auth' });
  return sendSuccess(res, null, 'Password changed successfully. Please log in again.');
});

export const forgotPassword = asyncHandler(async (req: Request, res: Response) => {
  const { email } = req.body as { email: string };
  const user = await User.findOne({ email: email.toLowerCase(), isDeleted: false });

  // Always return success message to prevent email enumeration
  if (!user) {
    return sendSuccess(res, null, 'If an account with that email exists, a reset link has been sent.');
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  user.passwordResetToken = hashToken(rawToken);
  user.passwordResetExpires = new Date(Date.now() + 60 * 60 * 1000);
  await user.save();

  const resetUrl = `${env.CLIENT_URL}/reset-password?token=${rawToken}`;
  await sendEmail({
    to: user.email,
    subject: 'HillsBuzz CRM — Password Reset Request',
    html: `<p>Hello ${user.name},</p><p>Click the link below to reset your password (valid for 1 hour):</p><p><a href="${resetUrl}">${resetUrl}</a></p>`,
    relatedEntityType: 'user',
    relatedEntityId: String(user._id),
  });

  await logAudit({
    req,
    userId: String(user._id),
    userEmail: user.email,
    action: 'FORGOT_PASSWORD_REQUEST',
    module: 'auth',
  });

  return sendSuccess(
    res,
    env.NODE_ENV === 'test' ? { resetToken: rawToken } : null,
    'If an account with that email exists, a reset link has been sent.'
  );
});

export const resetPassword = asyncHandler(async (req: Request, res: Response) => {
  const { token, newPassword } = req.body as { token: string; newPassword: string };
  const hashed = hashToken(token);

  const user = await User.findOne({
    passwordResetToken: hashed,
    passwordResetExpires: { $gt: new Date() },
    isDeleted: false,
  }).select('+passwordResetToken +passwordResetExpires');

  if (!user) {
    throw ApiError.badRequest('Invalid or expired password reset token');
  }

  user.password = newPassword;
  user.passwordResetToken = undefined;
  user.passwordResetExpires = undefined;
  user.refreshTokens = [];
  user.failedLoginAttempts = 0;
  user.lockUntil = undefined;
  await user.save();

  await logAudit({
    req,
    userId: String(user._id),
    userEmail: user.email,
    action: 'PASSWORD_RESET',
    module: 'auth',
  });

  return sendSuccess(res, null, 'Password has been reset successfully');
});

export const getSessions = asyncHandler(async (req: Request, res: Response) => {
  const user = await User.findById(req.user?._id).select('+refreshTokens');
  if (!user) throw ApiError.notFound('User not found');
  const sessions = (user.refreshTokens || []).map(
    (s: { createdAt: Date; expiresAt: Date; userAgent?: string; ip?: string }, idx: number) => ({
      index: idx,
      createdAt: s.createdAt,
      expiresAt: s.expiresAt,
      userAgent: s.userAgent,
      ip: s.ip,
    })
  );
  return sendSuccess(res, sessions, 'Active sessions retrieved');
});
