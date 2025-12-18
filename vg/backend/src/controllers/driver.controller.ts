import { Request, Response } from 'express';
import { driverService } from '../services/driver.service.js';
import { vehicleService } from '../services/vehicle.service.js';
import { 
  CreateDriverValidator, 
  UpdateDriverValidator,
  CreateDriverDocumentValidator,
  UpdateDriverDocumentStatusValidator
} from '../models/index.js';

export class DriverController {
  /**
   * Get all drivers (admin only)
   */
  async getAll(req: Request, res: Response) {
    const data = await driverService.getAll();
    res.json(data);
  }

  /**
   * Get drivers by vehicle ID
   */
  async getByVehicle(req: Request, res: Response) {
    const { vehicleId } = req.params;
    const data = await driverService.getByVehicle(vehicleId);
    res.json(data);
  }

  /**
   * Get drivers owned by current user (agent)
   */
  async getMyDrivers(req: Request, res: Response) {
    const userId = req.user!.id;
    const data = await driverService.getByOwner(userId);
    res.json(data);
  }

  /**
   * Get a specific driver by ID
   */
  async getById(req: Request, res: Response) {
    const { id } = req.params;
    const data = await driverService.getById(id);
    res.json(data);
  }

  /**
   * Get approved drivers (for assigning to trips)
   */
  async getApproved(req: Request, res: Response) {
    const data = await driverService.getApproved();
    res.json(data);
  }

  /**
   * Get drivers pending verification (admin only)
   */
  async getPendingVerification(req: Request, res: Response) {
    const data = await driverService.getPendingVerification();
    res.json(data);
  }

  /**
   * Create a new driver
   */
  async create(req: Request, res: Response) {
    const requestData = CreateDriverValidator.parse(req.body);
    const userId = req.user!.id;
    
    // If vehicle specified, verify user owns the vehicle or is admin
    if (requestData.vehicleId) {
      const vehicle = await vehicleService.getById(requestData.vehicleId);
      if (req.user!.role !== 'admin' && vehicle.owner_user_id !== userId) {
        res.status(403).json({ error: 'You can only add drivers to your own vehicles' });
        return;
      }
    }
    
    const data = await driverService.create(requestData, userId);
    res.status(201).json(data);
  }

  /**
   * Update a driver
   */
  async update(req: Request, res: Response) {
    const { id } = req.params;
    const requestData = UpdateDriverValidator.parse(req.body);
    const isAdmin = req.user!.role === 'admin';
    
    // Non-admins can only update their own drivers
    if (!isAdmin) {
      const driver = await driverService.getById(id);
      if (driver.owner_user_id !== req.user!.id) {
        res.status(403).json({ error: 'You can only update your own drivers' });
        return;
      }
    }
    
    const data = await driverService.update(id, requestData, isAdmin);
    res.json(data);
  }

  /**
   * Delete a driver
   */
  async delete(req: Request, res: Response) {
    const { id } = req.params;
    const user = req.user!;
    
    // Non-admins can only delete their own drivers
    if (user.role !== 'admin') {
      const driver = await driverService.getById(id);
      if (driver.owner_user_id !== user.id) {
        res.status(403).json({ error: 'You can only delete your own drivers' });
        return;
      }
    }
    
    await driverService.delete(id);
    res.status(204).send();
  }

  // ============ Driver Documents ============

  /**
   * Get all documents for a driver
   */
  async getDocuments(req: Request, res: Response) {
    const { id } = req.params;
    const data = await driverService.getDocuments(id);
    res.json(data);
  }

  /**
   * Add a document to a driver
   */
  async addDocument(req: Request, res: Response) {
    const requestData = CreateDriverDocumentValidator.parse(req.body);
    const userId = req.user!.id;
    
    // Verify user owns the driver or is admin
    const driver = await driverService.getById(requestData.driverId);
    if (req.user!.role !== 'admin' && driver.owner_user_id !== userId) {
      res.status(403).json({ error: 'You can only add documents to your own drivers' });
      return;
    }
    
    const data = await driverService.addDocument(requestData, userId);
    res.status(201).json(data);
  }

  /**
   * Update a document's status (admin only)
   */
  async updateDocumentStatus(req: Request, res: Response) {
    const { documentId } = req.params;
    const requestData = UpdateDriverDocumentStatusValidator.parse(req.body);
    const data = await driverService.updateDocumentStatus(documentId, requestData);
    res.json(data);
  }

  /**
   * Delete a document
   */
  async deleteDocument(req: Request, res: Response) {
    const { documentId } = req.params;
    await driverService.deleteDocument(documentId);
    res.status(204).send();
  }

  // ============ Driver Status Management (Admin Only) ============

  /**
   * Approve a driver (admin only)
   */
  async approve(req: Request, res: Response) {
    const { id } = req.params;
    const data = await driverService.approve(id);
    res.json(data);
  }

  /**
   * Reject a driver (admin only)
   */
  async reject(req: Request, res: Response) {
    const { id } = req.params;
    const { rejectionNotes } = req.body;
    
    if (!rejectionNotes || typeof rejectionNotes !== 'string') {
      res.status(400).json({ error: 'Rejection notes are required' });
      return;
    }
    
    const data = await driverService.reject(id, rejectionNotes);
    res.json(data);
  }

  // ============ Vehicle Assignment ============

  /**
   * Assign driver to a vehicle
   */
  async assignToVehicle(req: Request, res: Response) {
    const { id } = req.params;
    const { vehicleId } = req.body;
    
    if (!vehicleId || typeof vehicleId !== 'string') {
      res.status(400).json({ error: 'Vehicle ID is required' });
      return;
    }
    
    // Verify user owns both driver and vehicle or is admin
    const user = req.user!;
    if (user.role !== 'admin') {
      const driver = await driverService.getById(id);
      const vehicle = await vehicleService.getById(vehicleId);
      
      if (driver.owner_user_id !== user.id || vehicle.owner_user_id !== user.id) {
        res.status(403).json({ error: 'You can only assign your own drivers to your own vehicles' });
        return;
      }
    }
    
    const data = await driverService.assignToVehicle(id, vehicleId);
    res.json(data);
  }

  /**
   * Remove driver from vehicle
   */
  async removeFromVehicle(req: Request, res: Response) {
    const { id } = req.params;
    
    // Verify user owns the driver or is admin
    const user = req.user!;
    if (user.role !== 'admin') {
      const driver = await driverService.getById(id);
      if (driver.owner_user_id !== user.id) {
        res.status(403).json({ error: 'You can only manage your own drivers' });
        return;
      }
    }
    
    const data = await driverService.removeFromVehicle(id);
    res.json(data);
  }
}

export const driverController = new DriverController();
