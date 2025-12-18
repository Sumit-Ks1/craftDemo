import { Request, Response } from 'express';
import { verificationService } from '../services/verification.service.js';
import {
  CreateDocumentValidator,
  UpdateDocumentStatusValidator,
  CreateVerificationRequestValidator,
  UpdateVerificationStatusValidator,
  VerificationFilterValidator,
} from '../models/index.js';

export class VerificationController {
  // ============ Documents ============

  async getDocuments(req: Request, res: Response) {
    const data = await verificationService.getDocuments(req.accessToken!);
    res.json(data);
  }

  async getMyDocuments(req: Request, res: Response) {
    const data = await verificationService.getDocumentsByUser(req.user!.id, req.accessToken!);
    res.json(data);
  }

  async getDocumentsByEntity(req: Request, res: Response) {
    const { entityId } = req.params;
    const data = await verificationService.getDocumentsByEntity(entityId, req.accessToken!);
    res.json(data);
  }

  /**
   * Get documents for an entity by type (vehicle_documents, driver_documents, or documents table)
   */
  async getDocumentsByEntityType(req: Request, res: Response) {
    const { entityType, entityId } = req.params;
    const data = await verificationService.getDocumentsByEntityType(entityType, entityId);
    res.json(data);
  }

  async createDocument(req: Request, res: Response) {
    const requestData = CreateDocumentValidator.parse(req.body);
    const data = await verificationService.createDocument(req.user!.id, requestData, req.accessToken!);
    res.status(201).json(data);
  }

  async updateDocumentStatus(req: Request, res: Response) {
    const { id } = req.params;
    const requestData = UpdateDocumentStatusValidator.parse(req.body);
    const data = await verificationService.updateDocumentStatus(id, requestData);
    res.json(data);
  }

  // ============ Verification Requests ============

  async getVerificationRequests(_req: Request, res: Response) {
    const data = await verificationService.getVerificationRequests();
    res.json(data);
  }

  /**
   * Get verification requests with filtering
   * Query params: entityType (vehicle, driver, user, all), status (pending, approved, rejected)
   */
  async getVerificationRequestsFiltered(req: Request, res: Response) {
    const filter = VerificationFilterValidator.parse({
      entityType: req.query.entityType as string || 'all',
      status: req.query.status as string || undefined,
    });
    const data = await verificationService.getVerificationRequestsFiltered(filter);
    res.json(data);
  }

  async getVerificationRequestById(req: Request, res: Response) {
    const { id } = req.params;
    const data = await verificationService.getVerificationRequestById(id);
    res.json(data);
  }

  async getMyVerificationRequest(req: Request, res: Response) {
    const data = await verificationService.getVerificationRequestByEntity(req.user!.id);
    res.json(data);
  }

  async createVerificationRequest(req: Request, res: Response) {
    const requestData = CreateVerificationRequestValidator.parse(req.body);
    const data = await verificationService.createVerificationRequest(requestData, req.accessToken!);
    res.status(201).json(data);
  }

  async updateVerificationStatus(req: Request, res: Response) {
    const { id } = req.params;
    const { entityId, entityType } = req.body;
    const requestData = UpdateVerificationStatusValidator.parse(req.body);
    const data = await verificationService.updateVerificationStatus(id, entityId, entityType, requestData);
    res.json(data);
  }

  // ============ Storage ============

  async uploadFile(req: Request, res: Response): Promise<void> {
    const { fileName, fileData, contentType } = req.body;
    
    if (!fileName || !fileData) {
      res.status(400).json({ error: 'fileName and fileData are required' });
      return;
    }

    // Generate path using user's ID and timestamp for uniqueness
    const userId = req.user!.id;
    const timestamp = Date.now();
    const safePath = `${userId}/${timestamp}-${fileName}`;
    
    // Upload using admin client (bypasses RLS)
    const data = await verificationService.uploadFile('documents', safePath, fileData, contentType);
    res.json(data);
  }

  async getSignedUploadUrl(req: Request, res: Response): Promise<void> {
    const { fileName } = req.body;
    
    if (!fileName) {
      res.status(400).json({ error: 'fileName is required' });
      return;
    }

    // Generate path using user's ID and timestamp for uniqueness
    const userId = req.user!.id;
    const timestamp = Date.now();
    const safePath = `${userId}/${timestamp}-${fileName}`;
    
    // Always use 'documents' bucket for user document uploads
    const data = await verificationService.getSignedUploadUrl('documents', safePath);
    res.json({ signedUrl: data.signedUrl, path: data.path, token: data.token });
  }

  async getPublicUrl(req: Request, res: Response): Promise<void> {
    const { path } = req.query;
    
    if (!path || typeof path !== 'string') {
      res.status(400).json({ error: 'path query parameter is required' });
      return;
    }

    // Always use 'documents' bucket
    const data = await verificationService.getPublicUrl('documents', path);
    res.json(data);
  }
}

export const verificationController = new VerificationController();
