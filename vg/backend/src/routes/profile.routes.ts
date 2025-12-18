import { Router } from 'express';
import { profileController } from '../controllers/profile.controller.js';
import { authMiddleware, requireRoles } from '../middleware/auth.middleware.js';
import { asyncHandler } from '../middleware/error.middleware.js';

const router = Router();

// All profile routes require authentication
router.use(authMiddleware);

// User profile routes
router.get('/me', asyncHandler((req, res) => profileController.getMyProfile(req, res)));
router.patch('/me', asyncHandler((req, res) => profileController.updateMyProfile(req, res)));

// Admin routes
router.get('/', requireRoles('admin'), asyncHandler((req, res) => profileController.getAll(req, res)));
router.get('/:id', requireRoles('admin'), asyncHandler((req, res) => profileController.getById(req, res)));
router.patch('/:id', requireRoles('admin'), asyncHandler((req, res) => profileController.update(req, res)));
router.patch('/:id/status', requireRoles('admin'), asyncHandler((req, res) => profileController.updateStatus(req, res)));

export default router;
