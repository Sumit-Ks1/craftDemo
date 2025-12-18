import { Request, Response } from 'express';
import { vehicleService } from '../services/vehicle.service.js';
import { 
  CreateVehicleValidator, 
  UpdateVehicleValidator,
  CreateVehicleDocumentValidator,
  UpdateVehicleDocumentStatusValidator
} from '../models/index.js';

export class VehicleController {
  /**
   * Get all vehicles (admin only)
   */
  async getAll(req: Request, res: Response) {
    const data = await vehicleService.getAll();
    res.json(data);
  }

  /**
   * Get vehicles owned by the current user (agent)
   */
  async getMyVehicles(req: Request, res: Response) {
    const userId = req.user!.id;
    const data = await vehicleService.getByOwner(userId);
    res.json(data);
  }

  /**
   * Get a specific vehicle by ID
   */
  async getById(req: Request, res: Response) {
    const { id } = req.params;
    const data = await vehicleService.getById(id);
    res.json(data);
  }

  /**
   * Get only active vehicles (approved + verified + has driver)
   */
  async getActive(req: Request, res: Response) {
    const data = await vehicleService.getActive();
    res.json(data);
  }

  /**
   * Get vehicles pending verification (admin only)
   */
  async getPendingVerification(req: Request, res: Response) {
    const data = await vehicleService.getPendingVerification();
    res.json(data);
  }

  /**
   * Create a new vehicle
   * Admin creates VG-owned vehicles (no owner)
   * Agent creates contracted vehicles (owner = agent)
   */
  async create(req: Request, res: Response) {
    const requestData = CreateVehicleValidator.parse(req.body);
    const user = req.user!;
    
    // If admin and VG-owned, no owner. Otherwise, set owner to current user
    const ownerUserId = requestData.ownershipType === 'vg_owned' && user.role === 'admin' 
      ? undefined 
      : user.id;
    
    const data = await vehicleService.create(requestData, ownerUserId);
    res.status(201).json(data);
  }

  /**
   * Update a vehicle
   */
  async update(req: Request, res: Response) {
    const { id } = req.params;
    const requestData = UpdateVehicleValidator.parse(req.body);
    const isAdmin = req.user!.role === 'admin';
    
    // Non-admins can only update their own vehicles
    if (!isAdmin) {
      const vehicle = await vehicleService.getById(id);
      if (vehicle.owner_user_id !== req.user!.id) {
        res.status(403).json({ error: 'You can only update your own vehicles' });
        return;
      }
    }
    
    const data = await vehicleService.update(id, requestData, isAdmin);
    res.json(data);
  }

  /**
   * Delete a vehicle
   */
  async delete(req: Request, res: Response) {
    const { id } = req.params;
    const user = req.user!;
    
    // Non-admins can only delete their own vehicles
    if (user.role !== 'admin') {
      const vehicle = await vehicleService.getById(id);
      if (vehicle.owner_user_id !== user.id) {
        res.status(403).json({ error: 'You can only delete your own vehicles' });
        return;
      }
    }
    
    await vehicleService.delete(id);
    res.status(204).send();
  }

  // ============ Vehicle Documents ============

  /**
   * Get all documents for a vehicle
   */
  async getDocuments(req: Request, res: Response) {
    const { id } = req.params;
    const data = await vehicleService.getDocuments(id);
    res.json(data);
  }

  /**
   * Add a document to a vehicle
   */
  async addDocument(req: Request, res: Response) {
    const requestData = CreateVehicleDocumentValidator.parse(req.body);
    const userId = req.user!.id;
    
    // Verify user owns the vehicle or is admin
    const vehicle = await vehicleService.getById(requestData.vehicleId);
    if (req.user!.role !== 'admin' && vehicle.owner_user_id !== userId) {
      res.status(403).json({ error: 'You can only add documents to your own vehicles' });
      return;
    }
    
    const data = await vehicleService.addDocument(requestData, userId);
    res.status(201).json(data);
  }

  /**
   * Update a document's status (admin only)
   */
  async updateDocumentStatus(req: Request, res: Response) {
    const { documentId } = req.params;
    const requestData = UpdateVehicleDocumentStatusValidator.parse(req.body);
    const data = await vehicleService.updateDocumentStatus(documentId, requestData);
    res.json(data);
  }

  /**
   * Delete a document
   */
  async deleteDocument(req: Request, res: Response) {
    const { documentId } = req.params;
    await vehicleService.deleteDocument(documentId);
    res.status(204).send();
  }

  // ============ Vehicle Status Management (Admin Only) ============

  /**
   * Approve a vehicle (admin only)
   */
  async approve(req: Request, res: Response) {
    const { id } = req.params;
    const data = await vehicleService.approve(id);
    res.json(data);
  }

  /**
   * Reject a vehicle (admin only)
   */
  async reject(req: Request, res: Response) {
    const { id } = req.params;
    const { rejectionNotes } = req.body;
    
    if (!rejectionNotes || typeof rejectionNotes !== 'string') {
      res.status(400).json({ error: 'Rejection notes are required' });
      return;
    }
    
    const data = await vehicleService.reject(id, rejectionNotes);
    res.json(data);
  }

  /**
   * Check if a vehicle can be assigned to trips
   */
  async canBeAssigned(req: Request, res: Response) {
    const { id } = req.params;
    const canAssign = await vehicleService.canBeAssigned(id);
    res.json({ canBeAssigned: canAssign });
  }
}

export const vehicleController = new VehicleController();
