import { Router } from 'express';
import { authController } from '../controllers/auth.controller.js';
import { authMiddleware } from '../middleware/auth.middleware.js';
import { asyncHandler } from '../middleware/error.middleware.js';

const router = Router();

// Public routes
router.post('/signup', asyncHandler((req, res) => authController.signUp(req, res)));
router.post('/signin', asyncHandler((req, res) => authController.signIn(req, res)));
router.post('/refresh', asyncHandler((req, res) => authController.refresh(req, res)));
router.post('/resend-confirmation', asyncHandler((req, res) => authController.resendConfirmation(req, res)));

// Protected routes
router.post('/signout', authMiddleware, asyncHandler((req, res) => authController.signOut(req, res)));
router.get('/me', authMiddleware, asyncHandler((req, res) => authController.me(req, res)));

export default router;
