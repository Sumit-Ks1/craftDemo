import { Router } from 'express';
import { paymentController } from '../controllers/payment.controller.js';
import { authMiddleware, requireRoles } from '../middleware/auth.middleware.js';
import { asyncHandler } from '../middleware/error.middleware.js';

const router = Router();

// All payment routes require authentication and admin role
router.use(authMiddleware);
router.use(requireRoles('admin'));

router.get('/', asyncHandler((req, res) => paymentController.getAll(req, res)));
router.get('/:id', asyncHandler((req, res) => paymentController.getById(req, res)));
router.get('/booking/:bookingId', asyncHandler((req, res) => paymentController.getByBooking(req, res)));
router.get('/company/:companyId', asyncHandler((req, res) => paymentController.getByCompany(req, res)));
router.post('/', asyncHandler((req, res) => paymentController.create(req, res)));
router.patch('/:id/status', asyncHandler((req, res) => paymentController.updateStatus(req, res)));
router.delete('/:id', asyncHandler((req, res) => paymentController.delete(req, res)));

export default router;
