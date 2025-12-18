import { Router } from 'express';
import { otpController } from '../controllers/otp.controller.js';
import { authMiddleware } from '../middleware/auth.middleware.js';
import { asyncHandler } from '../middleware/error.middleware.js';

const router = Router();

// All OTP routes require authentication
router.use(authMiddleware);

router.post('/send', asyncHandler((req, res) => otpController.sendOtp(req, res)));
router.post('/verify', asyncHandler((req, res) => otpController.verifyOtp(req, res)));

export default router;
