import { Router } from 'express';
import { z } from 'zod';
import {
  login,
  logout,
  refreshAccessToken,
  getMe,
  changePassword,
  forgotPassword,
  resetPassword,
  getSessions,
} from '../controllers/auth.controller';
import { authenticate } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';
import { authLimiter } from '../middleware/rateLimiter.middleware';

const router = Router();

router.post(
  '/login',
  authLimiter,
  validate({
    body: z.object({
      email: z.string().email(),
      password: z.string().min(6),
    }),
  }),
  login
);

router.post('/refresh', refreshAccessToken);
router.post('/logout', authenticate, logout);
router.get('/me', authenticate, getMe);
router.get('/sessions', authenticate, getSessions);

router.post(
  '/change-password',
  authenticate,
  validate({
    body: z.object({
      currentPassword: z.string().min(6),
      newPassword: z.string().min(8, 'New password must be at least 8 characters'),
    }),
  }),
  changePassword
);

router.post(
  '/forgot-password',
  authLimiter,
  validate({
    body: z.object({ email: z.string().email() }),
  }),
  forgotPassword
);

router.post(
  '/reset-password',
  authLimiter,
  validate({
    body: z.object({
      token: z.string().min(10),
      newPassword: z.string().min(8),
    }),
  }),
  resetPassword
);

export default router;
