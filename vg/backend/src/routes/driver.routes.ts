import { Router } from 'express';
import { driverController } from '../controllers/driver.controller.js';
import { authMiddleware, requireRoles } from '../middleware/auth.middleware.js';
import { asyncHandler } from '../middleware/error.middleware.js';

const router = Router();

// All driver routes require authentication
router.use(authMiddleware);

// ============ Driver CRUD ============
// Get all drivers (admin only)
router.get('/', requireRoles('admin'), asyncHandler((req, res) => driverController.getAll(req, res)));

// Get current user's drivers (agents)
router.get('/my', requireRoles('admin', 'agent'), asyncHandler((req, res) => driverController.getMyDrivers(req, res)));

// Get approved drivers (for assigning to trips)
router.get('/approved', requireRoles('admin', 'agent'), asyncHandler((req, res) => driverController.getApproved(req, res)));

// Get drivers pending verification (admin only)
router.get('/pending', requireRoles('admin'), asyncHandler((req, res) => driverController.getPendingVerification(req, res)));

// Get drivers by vehicle ID
router.get('/vehicle/:vehicleId', requireRoles('admin', 'agent'), asyncHandler((req, res) => driverController.getByVehicle(req, res)));

// Get a specific driver
router.get('/:id', requireRoles('admin', 'agent'), asyncHandler((req, res) => driverController.getById(req, res)));

// Create a new driver
router.post('/', requireRoles('admin', 'agent'), asyncHandler((req, res) => driverController.create(req, res)));

// Update a driver
router.patch('/:id', requireRoles('admin', 'agent'), asyncHandler((req, res) => driverController.update(req, res)));

// Delete a driver
router.delete('/:id', requireRoles('admin', 'agent'), asyncHandler((req, res) => driverController.delete(req, res)));

// ============ Driver Status Management (Admin Only) ============
// Approve a driver
router.post('/:id/approve', requireRoles('admin'), asyncHandler((req, res) => driverController.approve(req, res)));

// Reject a driver
router.post('/:id/reject', requireRoles('admin'), asyncHandler((req, res) => driverController.reject(req, res)));

// ============ Vehicle Assignment ============
// Assign driver to a vehicle
router.post('/:id/assign-vehicle', requireRoles('admin', 'agent'), asyncHandler((req, res) => driverController.assignToVehicle(req, res)));

// Remove driver from vehicle
router.post('/:id/remove-vehicle', requireRoles('admin', 'agent'), asyncHandler((req, res) => driverController.removeFromVehicle(req, res)));

// ============ Driver Documents ============
// Get all documents for a driver
router.get('/:id/documents', requireRoles('admin', 'agent'), asyncHandler((req, res) => driverController.getDocuments(req, res)));

// Add a document to a driver
router.post('/documents', requireRoles('admin', 'agent'), asyncHandler((req, res) => driverController.addDocument(req, res)));

// Update a document's status (admin only)
router.patch('/documents/:documentId/status', requireRoles('admin'), asyncHandler((req, res) => driverController.updateDocumentStatus(req, res)));

// Delete a document
router.delete('/documents/:documentId', requireRoles('admin', 'agent'), asyncHandler((req, res) => driverController.deleteDocument(req, res)));

export default router;
