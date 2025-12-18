import { Router } from 'express';
import { bookingController } from '../controllers/booking.controller.js';
import { authMiddleware, requireRoles } from '../middleware/auth.middleware.js';
import { asyncHandler } from '../middleware/error.middleware.js';

const router = Router();

// All booking routes require authentication
router.use(authMiddleware);

// Customer routes
router.get('/my', asyncHandler((req, res) => bookingController.getMyBookings(req, res)));
router.post('/', asyncHandler((req, res) => bookingController.create(req, res)));

// Admin only routes
router.get('/', requireRoles('admin'), asyncHandler((req, res) => bookingController.getAll(req, res)));
router.get('/:id', asyncHandler((req, res) => bookingController.getById(req, res)));
router.patch('/:id/status', requireRoles('admin'), asyncHandler((req, res) => bookingController.updateStatus(req, res)));
router.delete('/:id', requireRoles('admin'), asyncHandler((req, res) => bookingController.delete(req, res)));

export default router;
