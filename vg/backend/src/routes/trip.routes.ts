import { Router } from 'express';
import { tripController } from '../controllers/trip.controller.js';
import { authMiddleware, requireRoles } from '../middleware/auth.middleware.js';
import { asyncHandler } from '../middleware/error.middleware.js';

const router = Router();

// All trip routes require authentication
router.use(authMiddleware);

router.get('/', requireRoles('admin', 'agent'), asyncHandler((req, res) => tripController.getAll(req, res)));
router.get('/:id', requireRoles('admin', 'agent'), asyncHandler((req, res) => tripController.getById(req, res)));
router.get('/booking/:bookingId', asyncHandler((req, res) => tripController.getByBooking(req, res)));
router.get('/driver/:driverId', requireRoles('admin', 'agent'), asyncHandler((req, res) => tripController.getByDriver(req, res)));
router.post('/', requireRoles('admin'), asyncHandler((req, res) => tripController.create(req, res)));
router.patch('/:id/status', requireRoles('admin', 'agent'), asyncHandler((req, res) => tripController.updateStatus(req, res)));
router.patch('/:id/assign', requireRoles('admin'), asyncHandler((req, res) => tripController.assignDriver(req, res)));
router.delete('/:id', requireRoles('admin'), asyncHandler((req, res) => tripController.delete(req, res)));

export default router;
