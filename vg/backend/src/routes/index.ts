import { Router } from 'express';
import authRoutes from './auth.routes.js';
import otpRoutes from './otp.routes.js';
import bookingRoutes from './booking.routes.js';
import verificationRoutes from './verification.routes.js';
import driverRoutes from './driver.routes.js';
import vehicleRoutes from './vehicle.routes.js';
import tripRoutes from './trip.routes.js';
import paymentRoutes from './payment.routes.js';
import profileRoutes from './profile.routes.js';

const router = Router();

// Health check
router.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// API routes
router.use('/auth', authRoutes);
router.use('/otp', otpRoutes);
router.use('/bookings', bookingRoutes);
router.use('/verifications', verificationRoutes);
router.use('/drivers', driverRoutes);
router.use('/vehicles', vehicleRoutes);
router.use('/trips', tripRoutes);
router.use('/payments', paymentRoutes);
router.use('/profiles', profileRoutes);

export default router;
