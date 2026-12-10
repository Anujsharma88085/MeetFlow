import { Router } from 'express';
import {
  changePassword,
  deleteAvatar,
  forgotPassword,
  getMe,
  handleGoogleCallback,
  initiateGoogleAuth,
  login,
  logout,
  register,
  resetPassword,
  updateProfile,
  uploadAvatar,
} from '../controllers/auth.controller.js';
import { protect } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimiter.js';
import { uploadAvatarMiddleware } from '../middleware/upload.js';
import { validateBody } from '../middleware/validate.js';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  updateProfileSchema,
} from '../validators/auth.validator.js';

const router = Router();

router.post('/register', authLimiter, validateBody(registerSchema), register);
router.post('/login', authLimiter, validateBody(loginSchema), login);
router.post('/logout', logout);
router.get('/google', authLimiter, initiateGoogleAuth);
router.get('/google/callback', authLimiter, handleGoogleCallback);
router.post(
  '/forgot-password',
  authLimiter,
  validateBody(forgotPasswordSchema),
  forgotPassword
);
router.post(
  '/reset-password/:token',
  authLimiter,
  validateBody(resetPasswordSchema),
  resetPassword
);
router.get('/me', protect, getMe);
router.patch('/profile', protect, validateBody(updateProfileSchema), updateProfile);
router.post('/profile/avatar', protect, uploadAvatarMiddleware, uploadAvatar);
router.delete('/profile/avatar', protect, deleteAvatar);
router.patch('/password', protect, validateBody(changePasswordSchema), changePassword);

export default router;
