import { supabaseAdmin } from './supabase.service.js';
import { 
  CreateVehicleRequest, 
  UpdateVehicleRequest,
  CreateVehicleDocumentRequest,
  UpdateVehicleDocumentStatusRequest 
} from '../models/index.js';

interface VehicleWithDetails {
  id: string;
  plate_number: string;
  make: string;
  model: string;
  year: number | null;
  type: string;
  ownership_type: string;
  status: string;
  dimensions: string | null;
  weight_capacity: number | null;
  photos: string[];
  documents_verified: boolean;
  has_approved_driver: boolean;
  rejection_notes: string | null;
  owner_user_id: string | null;
  company_id: string | null;
  created_at: string;
  updated_at: string;
  drivers?: Array<{
    id: string;
    full_name: string;
    phone: string | null;
    status: string;
    documents_verified: boolean;
    documents?: Array<{
      id: string;
      document_type: string;
      file_name: string;
      file_url: string;
      status: string;
      rejection_note: string | null;
    }>;
  }>;
  documents?: Array<{
    id: string;
    document_type: string;
    file_name: string;
    file_url: string;
    status: string;
    rejection_note: string | null;
  }>;
}

export class VehicleService {
  /**
   * Get all vehicles with their associated drivers and documents
   * For admin: returns all vehicles
   */
  async getAll(): Promise<VehicleWithDetails[]> {
    const { data: vehicles, error } = await supabaseAdmin
      .from('vehicles')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;

    // Get drivers and documents for each vehicle
    const vehiclesWithDetails = await Promise.all(
      vehicles.map(async (vehicle) => {
        const [driversResult, documentsResult] = await Promise.all([
          supabaseAdmin
            .from('drivers')
            .select('id, full_name, phone, status, documents_verified')
            .eq('vehicle_id', vehicle.id),
          supabaseAdmin
            .from('vehicle_documents')
            .select('id, document_type, file_name, file_url, status, rejection_note')
            .eq('vehicle_id', vehicle.id)
        ]);

        // Fetch documents for each driver
        const driversWithDocs = await Promise.all(
          (driversResult.data || []).map(async (driver) => {
            const { data: driverDocs } = await supabaseAdmin
              .from('driver_documents')
              .select('id, document_type, file_name, file_url, status, rejection_note')
              .eq('driver_id', driver.id);
            
            return {
              ...driver,
              documents: driverDocs || []
            };
          })
        );

        return {
          ...vehicle,
          drivers: driversWithDocs,
          documents: documentsResult.data || []
        };
      })
    );

    return vehiclesWithDetails;
  }

  /**
   * Get vehicles owned by a specific user (agent's vehicles)
   */
  async getByOwner(userId: string): Promise<VehicleWithDetails[]> {
    const { data: vehicles, error } = await supabaseAdmin
      .from('vehicles')
      .select('*')
      .eq('owner_user_id', userId)
      .order('created_at', { ascending: false });

    if (error) throw error;

    const vehiclesWithDetails = await Promise.all(
      vehicles.map(async (vehicle) => {
        const [driversResult, documentsResult] = await Promise.all([
          supabaseAdmin
            .from('drivers')
            .select('id, full_name, phone, status, documents_verified')
            .eq('vehicle_id', vehicle.id),
          supabaseAdmin
            .from('vehicle_documents')
            .select('id, document_type, file_name, file_url, status, rejection_note')
            .eq('vehicle_id', vehicle.id)
        ]);

        // Fetch documents for each driver
        const driversWithDocs = await Promise.all(
          (driversResult.data || []).map(async (driver) => {
            const { data: driverDocs } = await supabaseAdmin
              .from('driver_documents')
              .select('id, document_type, file_name, file_url, status, rejection_note')
              .eq('driver_id', driver.id);
            
            return {
              ...driver,
              documents: driverDocs || []
            };
          })
        );

        return {
          ...vehicle,
          drivers: driversWithDocs,
          documents: documentsResult.data || []
        };
      })
    );

    return vehiclesWithDetails;
  }

  /**
   * Get single vehicle by ID with full details
   */
  async getById(id: string): Promise<VehicleWithDetails> {
    const { data: vehicle, error } = await supabaseAdmin
      .from('vehicles')
      .select('*')
      .eq('id', id)
      .single();

    if (error) throw error;

    const [driversResult, documentsResult] = await Promise.all([
      supabaseAdmin
        .from('drivers')
        .select('id, full_name, phone, status, documents_verified')
        .eq('vehicle_id', id),
      supabaseAdmin
        .from('vehicle_documents')
        .select('id, document_type, file_name, file_url, status, rejection_note')
        .eq('vehicle_id', id)
    ]);

    // Fetch documents for each driver
    const driversWithDocs = await Promise.all(
      (driversResult.data || []).map(async (driver) => {
        const { data: driverDocs } = await supabaseAdmin
          .from('driver_documents')
          .select('id, document_type, file_name, file_url, status, rejection_note')
          .eq('driver_id', driver.id);
        
        return {
          ...driver,
          documents: driverDocs || []
        };
      })
    );

    return {
      ...vehicle,
      drivers: driversWithDocs,
      documents: documentsResult.data || []
    };
  }

  /**
   * Get only active vehicles (approved docs + has approved driver)
   */
  async getActive(): Promise<VehicleWithDetails[]> {
    const { data: vehicles, error } = await supabaseAdmin
      .from('vehicles')
      .select('*')
      .eq('status', 'approved')
      .eq('documents_verified', true)
      .eq('has_approved_driver', true)
      .order('created_at', { ascending: false });

    if (error) throw error;

    const vehiclesWithDetails = await Promise.all(
      vehicles.map(async (vehicle) => {
        const driversResult = await supabaseAdmin
          .from('drivers')
          .select('id, full_name, phone, status, documents_verified')
          .eq('vehicle_id', vehicle.id)
          .eq('status', 'approved');

        return {
          ...vehicle,
          drivers: driversResult.data || [],
          documents: []
        };
      })
    );

    return vehiclesWithDetails;
  }

  /**
   * Get vehicles pending verification
   */
  async getPendingVerification(): Promise<VehicleWithDetails[]> {
    const { data: vehicles, error } = await supabaseAdmin
      .from('vehicles')
      .select('*')
      .eq('status', 'pending_verification')
      .order('created_at', { ascending: false });

    if (error) throw error;

    const vehiclesWithDetails = await Promise.all(
      vehicles.map(async (vehicle) => {
        const [driversResult, documentsResult] = await Promise.all([
          supabaseAdmin
            .from('drivers')
            .select('id, full_name, phone, status, documents_verified')
            .eq('vehicle_id', vehicle.id),
          supabaseAdmin
            .from('vehicle_documents')
            .select('id, document_type, file_name, file_url, status, rejection_note')
            .eq('vehicle_id', vehicle.id)
        ]);

        return {
          ...vehicle,
          drivers: driversResult.data || [],
          documents: documentsResult.data || []
        };
      })
    );

    return vehiclesWithDetails;
  }

  /**
   * Create a new vehicle
   * @param request Vehicle creation request
   * @param ownerUserId The user ID of the vehicle owner (agent or null for admin VG-owned)
   */
  async create(request: CreateVehicleRequest, ownerUserId?: string) {
    const { data, error } = await supabaseAdmin.from('vehicles').insert({
      plate_number: request.plateNumber,
      make: request.make,
      model: request.model,
      year: request.year || null,
      type: request.type,
      ownership_type: request.ownershipType,
      dimensions: request.dimensions || null,
      weight_capacity: request.weightCapacity || null,
      photos: request.photos || [],
      owner_user_id: ownerUserId || null,
      status: 'pending_verification',
      documents_verified: false,
      has_approved_driver: false,
    }).select().single();

    if (error) throw error;

    // Create verification request for the vehicle
    await supabaseAdmin.from('verification_requests').insert({
      entity_type: 'vehicle',
      entity_id: data.id,
      status: 'pending',
      verification_type: 'vehicle_documents',
    });

    return data;
  }

  /**
   * Update a vehicle
   */
  async update(id: string, request: UpdateVehicleRequest, isAdmin: boolean = false) {
    const updateData: Record<string, unknown> = {};
    
    if (request.plateNumber !== undefined) updateData.plate_number = request.plateNumber;
    if (request.make !== undefined) updateData.make = request.make;
    if (request.model !== undefined) updateData.model = request.model;
    if (request.year !== undefined) updateData.year = request.year;
    if (request.type !== undefined) updateData.type = request.type;
    if (request.dimensions !== undefined) updateData.dimensions = request.dimensions;
    if (request.weightCapacity !== undefined) updateData.weight_capacity = request.weightCapacity;
    if (request.photos !== undefined) updateData.photos = request.photos;
    
    // Only admin can change ownership type and status
    if (isAdmin) {
      if (request.ownershipType !== undefined) updateData.ownership_type = request.ownershipType;
      if (request.status !== undefined) updateData.status = request.status;
      if (request.rejectionNotes !== undefined) updateData.rejection_notes = request.rejectionNotes;
    }

    const { data, error } = await supabaseAdmin
      .from('vehicles')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  /**
   * Delete a vehicle (also deletes associated drivers and documents via CASCADE)
   */
  async delete(id: string) {
    const { error } = await supabaseAdmin
      .from('vehicles')
      .delete()
      .eq('id', id);

    if (error) throw error;
    return { success: true };
  }

  /**
   * Add a document to a vehicle
   */
  async addDocument(request: CreateVehicleDocumentRequest, uploadedBy: string) {
    const { data, error } = await supabaseAdmin
      .from('vehicle_documents')
      .insert({
        vehicle_id: request.vehicleId,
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
   * Get all documents for a vehicle
   */
  async getDocuments(vehicleId: string) {
    const { data, error } = await supabaseAdmin
      .from('vehicle_documents')
      .select('*')
      .eq('vehicle_id', vehicleId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data;
  }

  /**
   * Update document status (for verification)
   */
  async updateDocumentStatus(
    documentId: string, 
    request: UpdateVehicleDocumentStatusRequest
  ) {
    const { data, error } = await supabaseAdmin
      .from('vehicle_documents')
      .update({
        status: request.status,
        rejection_note: request.rejectionNote || null,
      })
      .eq('id', documentId)
      .select()
      .single();

    if (error) throw error;

    // After updating document status, check if all vehicle documents are approved
    if (data) {
      await this.updateVehicleDocumentVerificationStatus(data.vehicle_id);
    }

    return data;
  }

  /**
   * Delete a document
   */
  async deleteDocument(documentId: string) {
    const { data: doc, error: fetchError } = await supabaseAdmin
      .from('vehicle_documents')
      .select('vehicle_id')
      .eq('id', documentId)
      .single();

    if (fetchError) throw fetchError;

    const { error } = await supabaseAdmin
      .from('vehicle_documents')
      .delete()
      .eq('id', documentId);

    if (error) throw error;

    // Update vehicle document verification status
    if (doc) {
      await this.updateVehicleDocumentVerificationStatus(doc.vehicle_id);
    }

    return { success: true };
  }

  /**
   * Update the documents_verified flag on vehicle
   * Called after document status changes
   */
  async updateVehicleDocumentVerificationStatus(vehicleId: string) {
    console.log('📋 Checking document verification status for vehicle:', vehicleId);
    
    const { data: docs, error } = await supabaseAdmin
      .from('vehicle_documents')
      .select('status, document_type')
      .eq('vehicle_id', vehicleId);

    if (error) {
      console.error('❌ Error fetching vehicle documents:', error);
      throw error;
    }

    console.log('📄 Found documents:', docs);

    // If no documents submitted, documents_verified remains false
    if (!docs || docs.length === 0) {
      console.log('⚠️ No documents found for vehicle');
      return;
    }

    // Check if ALL submitted documents are approved
    // This allows contracted vehicles with fewer docs to still be marked as verified
    const allSubmittedApproved = docs.every(d => d.status === 'approved');
    const hasRejectedDocs = docs.some(d => d.status === 'rejected');
    
    console.log('📄 Total submitted docs:', docs.length);
    console.log('✅ All submitted approved:', allSubmittedApproved);
    console.log('❌ Has rejected docs:', hasRejectedDocs);

    // Mark as verified if all submitted docs are approved (and at least one doc exists)
    const documentsVerified = allSubmittedApproved && docs.length > 0;
    console.log('🎯 Documents verified:', documentsVerified);

    const { error: updateError } = await supabaseAdmin
      .from('vehicles')
      .update({ documents_verified: documentsVerified })
      .eq('id', vehicleId);

    if (updateError) {
      console.error('❌ Error updating vehicles.documents_verified:', updateError);
    } else {
      console.log('✅ Updated vehicles.documents_verified to:', documentsVerified);
    }

    // If all docs approved, update verification request
    if (documentsVerified) {
      const { error: verError } = await supabaseAdmin
        .from('verification_requests')
        .update({ status: 'approved' })
        .eq('entity_type', 'vehicle')
        .eq('entity_id', vehicleId)
        .eq('verification_type', 'vehicle_documents');
      
      if (verError) {
        console.error('❌ Error updating verification request:', verError);
      } else {
        console.log('✅ Updated verification request to approved');
      }
    }
  }

  /**
   * Update the has_approved_driver flag on vehicle
   * Called when driver status changes
   */
  async updateVehicleDriverStatus(vehicleId: string) {
    const { data: drivers, error } = await supabaseAdmin
      .from('drivers')
      .select('status, documents_verified')
      .eq('vehicle_id', vehicleId);

    if (error) throw error;

    // Check if at least one driver is approved with verified documents
    const hasApprovedDriver = drivers.some(
      d => d.status === 'approved' && d.documents_verified
    );

    await supabaseAdmin
      .from('vehicles')
      .update({ has_approved_driver: hasApprovedDriver })
      .eq('id', vehicleId);
  }

  /**
   * Approve a vehicle (admin only)
   */
  async approve(vehicleId: string) {
    const vehicle = await this.getById(vehicleId);
    
    if (!vehicle.documents_verified) {
      throw new Error('Cannot approve vehicle: documents not verified');
    }

    const { data, error } = await supabaseAdmin
      .from('vehicles')
      .update({ 
        status: 'approved',
        rejection_notes: null 
      })
      .eq('id', vehicleId)
      .select()
      .single();

    if (error) throw error;

    // Update verification request
    await supabaseAdmin
      .from('verification_requests')
      .update({ status: 'approved' })
      .eq('entity_type', 'vehicle')
      .eq('entity_id', vehicleId);

    return data;
  }

  /**
   * Reject a vehicle (admin only)
   */
  async reject(vehicleId: string, rejectionNotes: string) {
    const { data, error } = await supabaseAdmin
      .from('vehicles')
      .update({ 
        status: 'rejected',
        rejection_notes: rejectionNotes 
      })
      .eq('id', vehicleId)
      .select()
      .single();

    if (error) throw error;

    // Update verification request
    await supabaseAdmin
      .from('verification_requests')
      .update({ 
        status: 'rejected',
        notes: rejectionNotes 
      })
      .eq('entity_type', 'vehicle')
      .eq('entity_id', vehicleId);

    return data;
  }

  /**
   * Check if vehicle can be assigned to trips (active status)
   */
  async canBeAssigned(vehicleId: string): Promise<boolean> {
    const { data, error } = await supabaseAdmin
      .from('vehicles')
      .select('status, documents_verified, has_approved_driver')
      .eq('id', vehicleId)
      .single();

    if (error) return false;

    return (
      data.status === 'approved' &&
      data.documents_verified === true &&
      data.has_approved_driver === true
    );
  }
}

export const vehicleService = new VehicleService();
