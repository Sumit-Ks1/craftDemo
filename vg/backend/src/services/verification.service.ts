import { supabaseAdmin, createUserClient } from './supabase.service.js';
import { vehicleService } from './vehicle.service.js';
import {
  CreateDocumentRequest,
  UpdateDocumentStatusRequest,
  CreateVerificationRequest,
  UpdateVerificationStatusRequest,
  VerificationFilterRequest,
} from '../models/index.js';

interface VerificationWithDetails {
  id: string;
  entity_type: string;
  entity_id: string;
  verification_type: string;
  status: string;
  notes: string | null;
  rejection_notes: string | null;
  created_at: string;
  updated_at: string;
  entity_details?: {
    name: string;
    type?: string;
    owner?: string;
    documents_count: number;
    pending_documents: number;
    approved_documents: number;
    rejected_documents: number;
  };
}

export class VerificationService {
  // ============ Documents ============
  
  async getDocuments(accessToken: string) {
    const client = createUserClient(accessToken);
    const { data, error } = await client
      .from('documents')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data;
  }

  async getDocumentsByUser(userId: string, accessToken: string) {
    const client = createUserClient(accessToken);
    const { data, error } = await client
      .from('documents')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data;
  }

  async getDocumentsByEntity(entityId: string, accessToken: string) {
    const client = createUserClient(accessToken);
    const { data, error } = await client
      .from('documents')
      .select('*')
      .or(`entity_id.eq.${entityId},user_id.eq.${entityId}`)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data;
  }

  /**
   * Get documents for an entity based on entity type
   * Returns documents from appropriate table (documents, vehicle_documents, or driver_documents)
   */
  async getDocumentsByEntityType(entityType: string, entityId: string) {
    switch (entityType) {
      case 'vehicle': {
        const { data, error } = await supabaseAdmin
          .from('vehicle_documents')
          .select('id, document_type, file_name, file_url, status, rejection_note, created_at, updated_at')
          .eq('vehicle_id', entityId)
          .order('created_at', { ascending: false });
        
        if (error) throw error;
        // Map to common document format
        return (data || []).map(d => ({
          id: d.id,
          entity_type: 'vehicle',
          entity_id: entityId,
          document_type: d.document_type,
          file_name: d.file_name,
          file_url: d.file_url,
          status: d.status,
          rejection_note: d.rejection_note,
          created_at: d.created_at,
          updated_at: d.updated_at,
        }));
      }
      case 'driver': {
        const { data, error } = await supabaseAdmin
          .from('driver_documents')
          .select('id, document_type, file_name, file_url, status, rejection_note, created_at, updated_at')
          .eq('driver_id', entityId)
          .order('created_at', { ascending: false });
        
        if (error) throw error;
        // Map to common document format
        return (data || []).map(d => ({
          id: d.id,
          entity_type: 'driver',
          entity_id: entityId,
          document_type: d.document_type,
          file_name: d.file_name,
          file_url: d.file_url,
          status: d.status,
          rejection_note: d.rejection_note,
          created_at: d.created_at,
          updated_at: d.updated_at,
        }));
      }
      default: {
        // Profile/user documents
        const { data, error } = await supabaseAdmin
          .from('documents')
          .select('*')
          .or(`entity_id.eq.${entityId},user_id.eq.${entityId}`)
          .order('created_at', { ascending: false });
        
        if (error) throw error;
        return data || [];
      }
    }
  }

  async createDocument(userId: string, request: CreateDocumentRequest, _accessToken: string) {
    // Use admin client to bypass RLS - we've already verified the user in middleware
    const { data, error } = await supabaseAdmin.from('documents').insert({
      user_id: userId,
      entity_type: request.entityType,
      entity_id: request.entityId,
      document_type: request.documentType,
      document_category: request.documentCategory || null,
      file_name: request.fileName,
      file_url: request.fileUrl,
      status: 'pending',
    }).select().single();

    if (error) throw error;
    return data;
  }

  async updateDocumentStatus(id: string, request: UpdateDocumentStatusRequest) {
    const entityType = request.entityType || 'profile';
    let tableName: 'documents' | 'vehicle_documents' | 'driver_documents';
    
    switch (entityType) {
      case 'vehicle':
        tableName = 'vehicle_documents';
        break;
      case 'driver':
        tableName = 'driver_documents';
        break;
      default:
        tableName = 'documents';
    }
    
    const { data, error } = await supabaseAdmin
      .from(tableName)
      .update({ status: request.status })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;

    // After updating a vehicle document, check if all required docs are approved
    // and update the vehicle's documents_verified flag
    if (entityType === 'vehicle' && data?.vehicle_id) {
      await vehicleService.updateVehicleDocumentVerificationStatus(data.vehicle_id);
    }

    return data;
  }

  // ============ Verification Requests ============

  async getVerificationRequests() {
    const { data, error } = await supabaseAdmin
      .from('verification_requests')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data;
  }

  /**
   * Get verification requests with filtering and entity details
   */
  async getVerificationRequestsFiltered(filter: VerificationFilterRequest): Promise<VerificationWithDetails[]> {
    let query = supabaseAdmin
      .from('verification_requests')
      .select('*')
      .order('created_at', { ascending: false });

    // Apply entity type filter
    if (filter.entityType && filter.entityType !== 'all') {
      query = query.eq('entity_type', filter.entityType);
    }

    // Apply status filter
    if (filter.status) {
      query = query.eq('status', filter.status);
    }

    const { data, error } = await query;
    if (error) throw error;

    // Enrich with entity details
    const enrichedData = await Promise.all(
      data.map(async (request) => {
        const details = await this.getEntityDetails(request.entity_type, request.entity_id);
        return {
          ...request,
          entity_details: details
        };
      })
    );

    return enrichedData;
  }

  /**
   * Get entity details based on type
   */
  private async getEntityDetails(entityType: string, entityId: string) {
    switch (entityType) {
      case 'vehicle': {
        const { data: vehicle } = await supabaseAdmin
          .from('vehicles')
          .select('plate_number, make, model, type, owner_user_id')
          .eq('id', entityId)
          .single();

        if (!vehicle) return null;

        const { data: docs } = await supabaseAdmin
          .from('vehicle_documents')
          .select('status')
          .eq('vehicle_id', entityId);

        const docsArray = docs || [];
        
        // Get owner name if exists
        let ownerName = 'VG Owned';
        if (vehicle.owner_user_id) {
          const { data: profile } = await supabaseAdmin
            .from('profiles')
            .select('full_name')
            .eq('id', vehicle.owner_user_id)
            .single();
          ownerName = profile?.full_name || 'Unknown';
        }

        return {
          name: `${vehicle.make} ${vehicle.model} (${vehicle.plate_number})`,
          type: vehicle.type,
          owner: ownerName,
          documents_count: docsArray.length,
          pending_documents: docsArray.filter(d => d.status === 'pending').length,
          approved_documents: docsArray.filter(d => d.status === 'approved').length,
          rejected_documents: docsArray.filter(d => d.status === 'rejected').length,
        };
      }

      case 'driver': {
        const { data: driver } = await supabaseAdmin
          .from('drivers')
          .select('full_name, phone, vehicle_id, owner_user_id')
          .eq('id', entityId)
          .single();

        if (!driver) return null;

        const { data: docs } = await supabaseAdmin
          .from('driver_documents')
          .select('status')
          .eq('driver_id', entityId);

        const docsArray = docs || [];
        
        // Get owner name
        let ownerName = 'Unknown';
        if (driver.owner_user_id) {
          const { data: profile } = await supabaseAdmin
            .from('profiles')
            .select('full_name')
            .eq('id', driver.owner_user_id)
            .single();
          ownerName = profile?.full_name || 'Unknown';
        }

        // Get vehicle info if assigned
        let vehicleInfo = '';
        if (driver.vehicle_id) {
          const { data: vehicle } = await supabaseAdmin
            .from('vehicles')
            .select('plate_number')
            .eq('id', driver.vehicle_id)
            .single();
          vehicleInfo = vehicle ? ` - ${vehicle.plate_number}` : '';
        }

        return {
          name: `${driver.full_name}${vehicleInfo}`,
          type: 'driver',
          owner: ownerName,
          documents_count: docsArray.length,
          pending_documents: docsArray.filter(d => d.status === 'pending').length,
          approved_documents: docsArray.filter(d => d.status === 'approved').length,
          rejected_documents: docsArray.filter(d => d.status === 'rejected').length,
        };
      }

      case 'user': {
        const { data: profile } = await supabaseAdmin
          .from('profiles')
          .select('full_name, role, company_name')
          .eq('id', entityId)
          .single();

        if (!profile) return null;

        const { data: docs } = await supabaseAdmin
          .from('documents')
          .select('status')
          .eq('user_id', entityId);

        const docsArray = docs || [];

        return {
          name: profile.full_name,
          type: profile.role,
          owner: profile.company_name || '-',
          documents_count: docsArray.length,
          pending_documents: docsArray.filter(d => d.status === 'pending').length,
          approved_documents: docsArray.filter(d => d.status === 'approved').length,
          rejected_documents: docsArray.filter(d => d.status === 'rejected').length,
        };
      }

      default:
        return null;
    }
  }

  async getVerificationRequestById(id: string) {
    const { data, error } = await supabaseAdmin
      .from('verification_requests')
      .select('*')
      .eq('id', id)
      .single();

    if (error) throw error;
    return data;
  }

  async getVerificationRequestByEntity(entityId: string) {
    const { data, error } = await supabaseAdmin
      .from('verification_requests')
      .select('*')
      .eq('entity_id', entityId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data;
  }

  async createVerificationRequest(request: CreateVerificationRequest, _accessToken: string) {
    // Use admin client to bypass RLS - we've already verified the user in middleware
    const { data, error } = await supabaseAdmin.from('verification_requests').insert({
      entity_type: request.entityType,
      entity_id: request.entityId,
      notes: request.notes || null,
      status: 'pending',
    }).select().single();

    if (error) throw error;
    return data;
  }

  async updateVerificationStatus(
    id: string,
    entityId: string,
    entityType: string,
    request: UpdateVerificationStatusRequest
  ) {
    // Update verification request
    const { data, error } = await supabaseAdmin
      .from('verification_requests')
      .update({
        status: request.status,
        notes: request.notes || null,
      })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('Error updating verification_requests:', error);
      throw error;
    }

    // If approved, update the entity status based on entity type
    if (request.status === 'approved') {
      try {
        switch (entityType) {
          case 'vehicle': {
            // Update vehicle status and documents_verified flag
            const { error: vehicleError } = await supabaseAdmin
              .from('vehicles')
              .update({ 
                status: 'approved',
                documents_verified: true 
              })
              .eq('id', entityId);

            if (vehicleError) {
              console.error('Error updating vehicle status:', vehicleError);
              // Don't throw - verification request was already updated
            }
            
            // Also update all pending vehicle documents to approved
            await supabaseAdmin
              .from('vehicle_documents')
              .update({ status: 'approved' })
              .eq('vehicle_id', entityId)
              .eq('status', 'pending');
            break;
          }
          
          case 'driver': {
            // Update driver status and documents_verified flag
            const { error: driverError } = await supabaseAdmin
              .from('drivers')
              .update({ 
                status: 'approved',
                documents_verified: true 
              })
              .eq('id', entityId);

            if (driverError) {
              console.error('Error updating driver status:', driverError);
              // Don't throw - verification request was already updated
            }
            
            // Also update all pending driver documents to approved
            await supabaseAdmin
              .from('driver_documents')
              .update({ status: 'approved' })
              .eq('driver_id', entityId)
              .eq('status', 'pending');
              
            // Check if the driver's vehicle now has an approved driver
            const { data: driver } = await supabaseAdmin
              .from('drivers')
              .select('vehicle_id')
              .eq('id', entityId)
              .single();
              
            if (driver?.vehicle_id) {
              await supabaseAdmin
                .from('vehicles')
                .update({ has_approved_driver: true })
                .eq('id', driver.vehicle_id);
            }
            break;
          }
          
          default: {
            // For user profiles (customer, agent, business_customer)
            const { error: profileError } = await supabaseAdmin
              .from('profiles')
              .update({ status: 'active' })
              .eq('id', entityId);

            if (profileError) {
              console.error('Error updating profile status:', profileError);
              // Don't throw - verification request was already updated
            }
          }
        }
      } catch (updateError) {
        console.error('Error updating entity status:', updateError);
        // Don't throw - the verification request was already updated
      }
    } else if (request.status === 'rejected') {
      // If rejected, update the entity status accordingly
      try {
        switch (entityType) {
          case 'vehicle': {
            await supabaseAdmin
              .from('vehicles')
              .update({ 
                status: 'rejected',
                rejection_notes: request.notes || null
              })
              .eq('id', entityId);
            break;
          }
          
          case 'driver': {
            await supabaseAdmin
              .from('drivers')
              .update({ 
                status: 'rejected',
                rejection_notes: request.notes || null
              })
              .eq('id', entityId);
            break;
          }
          
          default: {
            await supabaseAdmin
              .from('profiles')
              .update({ status: 'pending_verification' })
              .eq('id', entityId);
          }
        }
      } catch (updateError) {
        console.error('Error updating entity status on rejection:', updateError);
      }
    }

    return data;
  }

  // ============ Storage ============

  async uploadFile(bucket: string, path: string, fileData: string, contentType?: string) {
    // fileData is base64 encoded
    const buffer = Buffer.from(fileData, 'base64');
    
    const { data, error } = await supabaseAdmin.storage
      .from(bucket)
      .upload(path, buffer, {
        contentType: contentType || 'application/octet-stream',
        upsert: true,
      });

    if (error) throw error;
    
    // Get public URL
    const { data: urlData } = supabaseAdmin.storage.from(bucket).getPublicUrl(path);
    
    return { path: data.path, publicUrl: urlData.publicUrl };
  }

  async getSignedUploadUrl(bucket: string, path: string) {
    const { data, error } = await supabaseAdmin.storage
      .from(bucket)
      .createSignedUploadUrl(path);

    if (error) throw error;
    return data;
  }

  async getPublicUrl(bucket: string, path: string) {
    const { data } = supabaseAdmin.storage.from(bucket).getPublicUrl(path);
    return { publicUrl: data.publicUrl };
  }
}

export const verificationService = new VerificationService();
