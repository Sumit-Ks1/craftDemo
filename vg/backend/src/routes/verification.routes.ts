import { Router } from 'express';
import { verificationController } from '../controllers/verification.controller.js';
import { authMiddleware, requireRoles } from '../middleware/auth.middleware.js';
import { asyncHandler } from '../middleware/error.middleware.js';

const router = Router();

// All routes require authentication
router.use(authMiddleware);

// ============ Storage (for any authenticated user) ============
router.post('/storage/upload', asyncHandler((req, res) => verificationController.uploadFile(req, res)));
router.post('/storage/signed-upload-url', asyncHandler((req, res) => verificationController.getSignedUploadUrl(req, res)));
router.get('/storage/public-url', asyncHandler((req, res) => verificationController.getPublicUrl(req, res)));

// ============ Documents ============

// User document routes
router.get('/documents/my', asyncHandler((req, res) => verificationController.getMyDocuments(req, res)));
router.post('/documents', asyncHandler((req, res) => verificationController.createDocument(req, res)));

// Admin document routes
router.get('/documents', requireRoles('admin'), asyncHandler((req, res) => verificationController.getDocuments(req, res)));
router.get('/documents/entity/:entityId', requireRoles('admin'), asyncHandler((req, res) => verificationController.getDocumentsByEntity(req, res)));
router.get('/documents/entity/:entityType/:entityId', requireRoles('admin'), asyncHandler((req, res) => verificationController.getDocumentsByEntityType(req, res)));
router.patch('/documents/:id/status', requireRoles('admin'), asyncHandler((req, res) => verificationController.updateDocumentStatus(req, res)));

// ============ Verification Requests ============

// User verification routes
router.get('/requests/my', asyncHandler((req, res) => verificationController.getMyVerificationRequest(req, res)));
router.post('/requests', asyncHandler((req, res) => verificationController.createVerificationRequest(req, res)));

// Admin verification routes
// Filtered endpoint with query params: ?entityType=vehicle|driver|user|all&status=pending|approved|rejected
router.get('/requests/filter', requireRoles('admin'), asyncHandler((req, res) => verificationController.getVerificationRequestsFiltered(req, res)));
router.get('/requests', requireRoles('admin'), asyncHandler((req, res) => verificationController.getVerificationRequests(req, res)));
router.get('/requests/:id', requireRoles('admin'), asyncHandler((req, res) => verificationController.getVerificationRequestById(req, res)));
router.patch('/requests/:id/status', requireRoles('admin'), asyncHandler((req, res) => verificationController.updateVerificationStatus(req, res)));

export default router;
