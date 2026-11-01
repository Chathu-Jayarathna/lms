import { Router } from 'express';
import { authController } from '../controllers/authController.js';
import { validate } from '../middlewares/validate.js';
import { authenticateUser } from '../middlewares/auth.js';
import { authRateLimiter, passwordChangeRateLimiter } from '../middlewares/rateLimiter.js';
import {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  updateProfileSchema,
  changePasswordSchema,
} from '../validations/authValidation.js';

export const authRouter = Router();

// Public Authentication Endpoints (Rate Limited)
authRouter.post('/register', authRateLimiter, validate(registerSchema), authController.register);
authRouter.post('/login', authRateLimiter, validate(loginSchema), authController.login);
authRouter.post('/logout', authController.logout);

// Password Recovery Flow (Rate Limited & Enumeration Protected)
authRouter.post(
  '/forgot-password',
  authRateLimiter,
  validate(forgotPasswordSchema),
  authController.forgotPassword
);
authRouter.post(
  '/reset-password',
  authRateLimiter,
  validate(resetPasswordSchema),
  authController.resetPassword
);

// Protected Session & Account Settings
authRouter.get('/me', authenticateUser, authController.getCurrentUser);
authRouter.patch('/profile', authenticateUser, validate(updateProfileSchema), authController.updateProfile);
authRouter.put('/password', authenticateUser, passwordChangeRateLimiter, validate(changePasswordSchema), authController.changePassword);
