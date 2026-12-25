import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { User, IUser } from '../models/User';
import { IRole } from '../models/Role';
import { ApiError } from '../utils/ApiError';
import { asyncHandler } from '../utils/asyncHandler';

export interface AuthUser {
  _id: string;
  name: string;
  email: string;
  role: IRole;
  employee?: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

interface AccessTokenPayload {
  sub: string;
  roleId: string;
  iat: number;
  exp: number;
}

export const authenticate = asyncHandler(async (req: Request, _res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : req.cookies?.accessToken;

  if (!token) {
    throw ApiError.unauthorized('Authentication token is required');
  }

  let decoded: AccessTokenPayload;
  try {
    decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessTokenPayload;
  } catch {
    throw ApiError.unauthorized('Invalid or expired authentication token');
  }

  const user = await User.findById(decoded.sub)
    .populate<{ role: IRole }>('role')
    .lean<IUser & { role: IRole }>();

  if (!user || user.isDeleted) {
    throw ApiError.unauthorized('User account not found');
  }

  if (!user.isActive) {
    throw ApiError.forbidden('Your account is deactivated. Contact your administrator.');
  }

  if (user.passwordChangedAt && decoded.iat * 1000 < new Date(user.passwordChangedAt).getTime() - 1000) {
    throw ApiError.unauthorized('Password was recently changed. Please log in again.');
  }

  req.user = {
    _id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    employee: user.employee ? String(user.employee) : undefined,
  };

  next();
});
