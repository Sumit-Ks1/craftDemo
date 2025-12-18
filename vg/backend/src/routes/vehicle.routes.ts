import { Router } from 'express';
import { vehicleController } from '../controllers/vehicle.controller.js';
import { authMiddleware, requireRoles } from '../middleware/auth.middleware.js';
import { asyncHandler } from '../middleware/error.middleware.js';

const router = Router();

// All vehicle routes require authentication
router.use(authMiddleware);

// ============ Vehicle CRUD ============
// Get all vehicles (admin only)
router.get('/', requireRoles('admin'), asyncHandler((req, res) => vehicleController.getAll(req, res)));

// Get current user's vehicles (agents)
router.get('/my', requireRoles('admin', 'agent'), asyncHandler((req, res) => vehicleController.getMyVehicles(req, res)));

// Get only active vehicles (approved + verified + has driver)
router.get('/active', requireRoles('admin', 'agent'), asyncHandler((req, res) => vehicleController.getActive(req, res)));

// Get vehicles pending verification (admin only)
router.get('/pending', requireRoles('admin'), asyncHandler((req, res) => vehicleController.getPendingVerification(req, res)));

// Get a specific vehicle
router.get('/:id', requireRoles('admin', 'agent'), asyncHandler((req, res) => vehicleController.getById(req, res)));

// Check if vehicle can be assigned to trips
router.get('/:id/can-assign', requireRoles('admin', 'agent'), asyncHandler((req, res) => vehicleController.canBeAssigned(req, res)));

// Create a new vehicle (admin for VG-owned, agents for contracted)
router.post('/', requireRoles('admin', 'agent'), asyncHandler((req, res) => vehicleController.create(req, res)));

// Update a vehicle
router.patch('/:id', requireRoles('admin', 'agent'), asyncHandler((req, res) => vehicleController.update(req, res)));

// Delete a vehicle
router.delete('/:id', requireRoles('admin', 'agent'), asyncHandler((req, res) => vehicleController.delete(req, res)));

// ============ Vehicle Status Management (Admin Only) ============
// Approve a vehicle
router.post('/:id/approve', requireRoles('admin'), asyncHandler((req, res) => vehicleController.approve(req, res)));

// Reject a vehicle
router.post('/:id/reject', requireRoles('admin'), asyncHandler((req, res) => vehicleController.reject(req, res)));

// ============ Vehicle Documents ============
// Get all documents for a vehicle
router.get('/:id/documents', requireRoles('admin', 'agent'), asyncHandler((req, res) => vehicleController.getDocuments(req, res)));

// Add a document to a vehicle
router.post('/documents', requireRoles('admin', 'agent'), asyncHandler((req, res) => vehicleController.addDocument(req, res)));

// Update a document's status (admin only)
router.patch('/documents/:documentId/status', requireRoles('admin'), asyncHandler((req, res) => vehicleController.updateDocumentStatus(req, res)));

// Delete a document
router.delete('/documents/:documentId', requireRoles('admin', 'agent'), asyncHandler((req, res) => vehicleController.deleteDocument(req, res)));

export default router;
