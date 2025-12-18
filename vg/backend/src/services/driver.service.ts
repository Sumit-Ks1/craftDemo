import { supabaseAdmin } from './supabase.service.js';
import { vehicleService } from './vehicle.service.js';
import { 
  CreateDriverRequest, 
  UpdateDriverRequest,
  CreateDriverDocumentRequest,
  UpdateDriverDocumentStatusRequest 
} from '../models/index.js';

interface DriverWithDetails {
  id: string;
  full_name: string;
  phone: string | null;
  status: string;
  vehicle_id: string | null;
  owner_user_id: string | null;
  photo_url: string | null;
  documents_verified: boolean;
  rejection_notes: string | null;
  created_at: string;
  updated_at: string;
  vehicle?: {
    id: string;
    plate_number: string;
    make: string;
    model: string;
    type: string;
  } | null;
  documents?: Array<{
    id: string;
    document_type: string;
    file_name: string;
    file_url: string;
    status: string;
    rejection_note: string | null;
  }>;
}

export class DriverService {
  /**
   * Get all drivers with vehicle and document details
   */
  async getAll(): Promise<DriverWithDetails[]> {
    const { data: drivers, error } = await supabaseAdmin
      .from('drivers')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;

    const driversWithDetails = await Promise.all(
      drivers.map(async (driver) => {
        const [vehicleResult, documentsResult] = await Promise.all([
          driver.vehicle_id 
            ? supabaseAdmin
                .from('vehicles')
                .select('id, plate_number, make, model, type')
                .eq('id', driver.vehicle_id)
                .single()
            : Promise.resolve({ data: null }),
          supabaseAdmin
            .from('driver_documents')
            .select('id, document_type, file_name, file_url, status, rejection_note')
            .eq('driver_id', driver.id)
        ]);

        return {
          ...driver,
          vehicle: vehicleResult.data || null,
          documents: documentsResult.data || []
        };
      })
    );

    return driversWithDetails;
  }

  /**
   * Get drivers by vehicle ID
   */
  async getByVehicle(vehicleId: string): Promise<DriverWithDetails[]> {
    const { data: drivers, error } = await supabaseAdmin
      .from('drivers')
      .select('*')
      .eq('vehicle_id', vehicleId)
      .order('created_at', { ascending: false });

    if (error) throw error;

    const driversWithDetails = await Promise.all(
      drivers.map(async (driver) => {
        const documentsResult = await supabaseAdmin
          .from('driver_documents')
          .select('id, document_type, file_name, file_url, status, rejection_note')
          .eq('driver_id', driver.id);

        return {
          ...driver,
          documents: documentsResult.data || []
        };
      })
    );

    return driversWithDetails;
  }

  /**
   * Get drivers owned by a specific user (agent's drivers)
   */
  async getByOwner(userId: string): Promise<DriverWithDetails[]> {
    const { data: drivers, error } = await supabaseAdmin
      .from('drivers')
      .select('*')
      .eq('owner_user_id', userId)
      .order('created_at', { ascending: false });

    if (error) throw error;

    const driversWithDetails = await Promise.all(
      drivers.map(async (driver) => {
        const [vehicleResult, documentsResult] = await Promise.all([
          driver.vehicle_id 
            ? supabaseAdmin
                .from('vehicles')
                .select('id, plate_number, make, model, type')
                .eq('id', driver.vehicle_id)
                .single()
            : Promise.resolve({ data: null }),
          supabaseAdmin
            .from('driver_documents')
            .select('id, document_type, file_name, file_url, status, rejection_note')
            .eq('driver_id', driver.id)
        ]);

        return {
          ...driver,
          vehicle: vehicleResult.data || null,
          documents: documentsResult.data || []
        };
      })
    );

    return driversWithDetails;
  }

  /**
   * Get single driver by ID with full details
   */
  async getById(id: string): Promise<DriverWithDetails> {
    const { data: driver, error } = await supabaseAdmin
      .from('drivers')
      .select('*')
      .eq('id', id)
      .single();

    if (error) throw error;

    const [vehicleResult, documentsResult] = await Promise.all([
      driver.vehicle_id 
        ? supabaseAdmin
            .from('vehicles')
            .select('id, plate_number, make, model, type')
            .eq('id', driver.vehicle_id)
            .single()
        : Promise.resolve({ data: null }),
      supabaseAdmin
        .from('driver_documents')
        .select('id, document_type, file_name, file_url, status, rejection_note')
        .eq('driver_id', id)
    ]);

    return {
      ...driver,
      vehicle: vehicleResult.data || null,
      documents: documentsResult.data || []
    };
  }

  /**
   * Get approved drivers (for assigning to trips)
   */
  async getApproved() {
    const { data, error } = await supabaseAdmin
      .from('drivers')
      .select('*, vehicles(id, plate_number, make, model)')
      .eq('status', 'approved')
      .eq('documents_verified', true)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data;
  }

  /**
   * Get drivers pending verification
   */
  async getPendingVerification(): Promise<DriverWithDetails[]> {
    const { data: drivers, error } = await supabaseAdmin
      .from('drivers')
      .select('*')
      .eq('status', 'pending_verification')
      .order('created_at', { ascending: false });

    if (error) throw error;

    const driversWithDetails = await Promise.all(
      drivers.map(async (driver) => {
        const [vehicleResult, documentsResult] = await Promise.all([
          driver.vehicle_id 
            ? supabaseAdmin
                .from('vehicles')
                .select('id, plate_number, make, model, type')
                .eq('id', driver.vehicle_id)
                .single()
            : Promise.resolve({ data: null }),
          supabaseAdmin
            .from('driver_documents')
            .select('id, document_type, file_name, file_url, status, rejection_note')
            .eq('driver_id', driver.id)
        ]);

        return {
          ...driver,
          vehicle: vehicleResult.data || null,
          documents: documentsResult.data || []
        };
      })
    );

    return driversWithDetails;
  }

  /**
   * Create a new driver
   * @param request Driver creation request
   * @param ownerUserId The user ID of the driver owner (agent or admin)
   */
  async create(request: CreateDriverRequest, ownerUserId: string) {
    const { data, error } = await supabaseAdmin.from('drivers').insert({
      full_name: request.fullName,
      phone: request.phone || null,
      vehicle_id: request.vehicleId || null,
      photo_url: request.photoUrl || null,
      owner_user_id: ownerUserId,
      status: 'pending_verification',
      documents_verified: false,
    }).select().single();

    if (error) throw error;

    // Create verification request for the driver
    await supabaseAdmin.from('verification_requests').insert({
      entity_type: 'driver',
      entity_id: data.id,
      status: 'pending',
      verification_type: 'driver_documents',
    });

    return data;
  }

  /**
   * Update a driver
   */
  async update(id: string, request: UpdateDriverRequest, isAdmin: boolean = false) {
    const updateData: Record<string, unknown> = {};
    
    if (request.fullName !== undefined) updateData.full_name = request.fullName;
    if (request.phone !== undefined) updateData.phone = request.phone;
    if (request.photoUrl !== undefined) updateData.photo_url = request.photoUrl;
    if (request.vehicleId !== undefined) updateData.vehicle_id = request.vehicleId;
    
    // Only admin can change status and rejection notes
    if (isAdmin) {
      if (request.status !== undefined) updateData.status = request.status;
      if (request.rejectionNotes !== undefined) updateData.rejection_notes = request.rejectionNotes;
    }

    // Get old vehicle_id to update its driver status
    const { data: oldDriver } = await supabaseAdmin
      .from('drivers')
      .select('vehicle_id')
      .eq('id', id)
      .single();

    const { data, error } = await supabaseAdmin
      .from('drivers')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;

    // Update vehicle driver status for old and new vehicles
    if (oldDriver?.vehicle_id && oldDriver.vehicle_id !== data.vehicle_id) {
      await vehicleService.updateVehicleDriverStatus(oldDriver.vehicle_id);
    }
    if (data.vehicle_id) {
      await vehicleService.updateVehicleDriverStatus(data.vehicle_id);
    }

    return data;
  }

  /**
   * Delete a driver
   */
  async delete(id: string) {
    // Get driver's vehicle before deletion
    const { data: driver } = await supabaseAdmin
      .from('drivers')
      .select('vehicle_id')
      .eq('id', id)
      .single();

    const { error } = await supabaseAdmin
      .from('drivers')
      .delete()
      .eq('id', id);

    if (error) throw error;

    // Update vehicle's driver status
    if (driver?.vehicle_id) {
      await vehicleService.updateVehicleDriverStatus(driver.vehicle_id);
    }

    return { success: true };
  }

  /**
   * Add a document to a driver
   */
  async addDocument(request: CreateDriverDocumentRequest, uploadedBy: string) {
    const { data, error } = await supabaseAdmin
      .from('driver_documents')
      .insert({
        driver_id: request.driverId,
        document_type: request.documentType,
        file_name: request.fileName,
        file_url: request.fileUrl,
        status: 'pending',
        uploaded_by: uploadedBy,
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  /**
   * Get all documents for a driver
   */
  async getDocuments(driverId: string) {
    const { data, error } = await supabaseAdmin
      .from('driver_documents')
      .select('*')
      .eq('driver_id', driverId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data;
  }

  /**
   * Update document status (for verification)
   */
  async updateDocumentStatus(
    documentId: string, 
    request: UpdateDriverDocumentStatusRequest
  ) {
    const { data, error } = await supabaseAdmin
      .from('driver_documents')
      .update({
        status: request.status,
        rejection_note: request.rejectionNote || null,
      })
      .eq('id', documentId)
      .select()
      .single();

    if (error) throw error;

    // After updating document status, check if all driver documents are approved
    if (data) {
      await this.updateDriverDocumentVerificationStatus(data.driver_id);
    }

    return data;
  }

  /**
   * Delete a document
   */
  async deleteDocument(documentId: string) {
    const { data: doc, error: fetchError } = await supabaseAdmin
      .from('driver_documents')
      .select('driver_id')
      .eq('id', documentId)
      .single();

    if (fetchError) throw fetchError;

    const { error } = await supabaseAdmin
      .from('driver_documents')
      .delete()
      .eq('id', documentId);

    if (error) throw error;

    // Update driver document verification status
    if (doc) {
      await this.updateDriverDocumentVerificationStatus(doc.driver_id);
    }

    return { success: true };
  }

  /**
   * Update the documents_verified flag on driver
   * Called after document status changes
   */
  private async updateDriverDocumentVerificationStatus(driverId: string) {
    const { data: docs, error } = await supabaseAdmin
      .from('driver_documents')
      .select('status, document_type')
      .eq('driver_id', driverId);

    if (error) throw error;

    // Required documents: License + (National ID or Passport)
    const approvedDocs = docs
      .filter(d => d.status === 'approved')
      .map(d => d.document_type);
    
    const hasLicense = approvedDocs.includes('driving_license');
    const hasId = approvedDocs.includes('national_id') || approvedDocs.includes('passport');
    const allRequiredApproved = hasLicense && hasId;

    // Get driver's vehicle_id before update
    const { data: driver } = await supabaseAdmin
      .from('drivers')
      .select('vehicle_id')
      .eq('id', driverId)
      .single();

    await supabaseAdmin
      .from('drivers')
      .update({ documents_verified: allRequiredApproved })
      .eq('id', driverId);

    // Update vehicle's driver status if driver has a vehicle
    if (driver?.vehicle_id) {
      await vehicleService.updateVehicleDriverStatus(driver.vehicle_id);
    }

    // If all docs approved, update verification request
    if (allRequiredApproved) {
      await supabaseAdmin
        .from('verification_requests')
        .update({ status: 'approved' })
        .eq('entity_type', 'driver')
        .eq('entity_id', driverId)
        .eq('verification_type', 'driver_documents');
    }
  }

  /**
   * Approve a driver (admin only)
   */
  async approve(driverId: string) {
    const driver = await this.getById(driverId);
    
    if (!driver.documents_verified) {
      throw new Error('Cannot approve driver: documents not verified');
    }

    const { data, error } = await supabaseAdmin
      .from('drivers')
      .update({ 
        status: 'approved',
        rejection_notes: null 
      })
      .eq('id', driverId)
      .select()
      .single();

    if (error) throw error;

    // Update vehicle's driver status
    if (data.vehicle_id) {
      await vehicleService.updateVehicleDriverStatus(data.vehicle_id);
    }

    // Update verification request
    await supabaseAdmin
      .from('verification_requests')
      .update({ status: 'approved' })
      .eq('entity_type', 'driver')
      .eq('entity_id', driverId);

    return data;
  }

  /**
   * Reject a driver (admin only)
   */
  async reject(driverId: string, rejectionNotes: string) {
    const { data, error } = await supabaseAdmin
      .from('drivers')
      .update({ 
        status: 'rejected',
        rejection_notes: rejectionNotes 
      })
      .eq('id', driverId)
      .select()
      .single();

    if (error) throw error;

    // Update vehicle's driver status
    if (data.vehicle_id) {
      await vehicleService.updateVehicleDriverStatus(data.vehicle_id);
    }

    // Update verification request
    await supabaseAdmin
      .from('verification_requests')
      .update({ 
        status: 'rejected',
        notes: rejectionNotes 
      })
      .eq('entity_type', 'driver')
      .eq('entity_id', driverId);

    return data;
  }

  /**
   * Assign driver to a vehicle
   */
  async assignToVehicle(driverId: string, vehicleId: string) {
    const { data: oldDriver } = await supabaseAdmin
      .from('drivers')
      .select('vehicle_id')
      .eq('id', driverId)
      .single();

    const { data, error } = await supabaseAdmin
      .from('drivers')
      .update({ vehicle_id: vehicleId })
      .eq('id', driverId)
      .select()
      .single();

    if (error) throw error;

    // Update both old and new vehicle driver status
    if (oldDriver?.vehicle_id) {
      await vehicleService.updateVehicleDriverStatus(oldDriver.vehicle_id);
    }
    await vehicleService.updateVehicleDriverStatus(vehicleId);

    return data;
  }

  /**
   * Remove driver from vehicle
   */
  async removeFromVehicle(driverId: string) {
    const { data: oldDriver } = await supabaseAdmin
      .from('drivers')
      .select('vehicle_id')
      .eq('id', driverId)
      .single();

    const { data, error } = await supabaseAdmin
      .from('drivers')
      .update({ vehicle_id: null })
      .eq('id', driverId)
      .select()
      .single();

    if (error) throw error;

    // Update old vehicle's driver status
    if (oldDriver?.vehicle_id) {
      await vehicleService.updateVehicleDriverStatus(oldDriver.vehicle_id);
    }

    return data;
  }
}

export const driverService = new DriverService();
