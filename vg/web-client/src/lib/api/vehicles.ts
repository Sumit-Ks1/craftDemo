import { api } from '../api-client';

// Types
export type VehicleType = 'bike' | 'van' | 'truck' | 'trailer';
export type VehicleStatus = 'pending_verification' | 'approved' | 'rejected';
export type OwnershipType = 'vg_owned' | 'contracted';
export type VehicleDocumentType = 'registration_certificate' | 'insurance' | 'inspection_certificate' | 'photo';

export interface VehicleDriverDocument {
  id: string;
  document_type: string;
  file_name: string;
  file_url: string;
  status: string;
  rejection_note: string | null;
}

export interface VehicleDriver {
  id: string;
  full_name: string;
  phone: string | null;
  status: string;
  documents_verified: boolean;
  documents?: VehicleDriverDocument[];
}

export interface VehicleDocument {
  id: string;
  document_type: VehicleDocumentType;
  file_name: string;
  file_url: string;
  status: string;
  rejection_note: string | null;
  created_at: string;
}

export interface Vehicle {
  id: string;
  plate_number: string;
  make: string;
  model: string;
  year: number | null;
  type: VehicleType;
  ownership_type: OwnershipType;
  status: VehicleStatus;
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
  // Related data (populated by API)
  drivers?: VehicleDriver[];
  documents?: VehicleDocument[];
}

export interface CreateVehicleData {
  plateNumber: string;
  make: string;
  model: string;
  year?: number;
  type: VehicleType;
  ownershipType: OwnershipType;
  dimensions?: string;
  weightCapacity?: number;
  photos?: string[];
}

export interface UpdateVehicleData {
  plateNumber?: string;
  make?: string;
  model?: string;
  year?: number;
  type?: VehicleType;
  ownershipType?: OwnershipType;
  dimensions?: string;
  weightCapacity?: number;
  photos?: string[];
  status?: VehicleStatus;
  rejectionNotes?: string;
}

export interface CreateVehicleDocumentData {
  vehicleId: string;
  documentType: VehicleDocumentType;
  fileName: string;
  fileUrl: string;
}

export interface UpdateDocumentStatusData {
  status: 'pending' | 'approved' | 'rejected';
  rejectionNote?: string;
}

// Vehicle API
export const vehicleApi = {
  // Get all vehicles (admin only)
  getAll: () => api.get<Vehicle[]>('/vehicles'),
  
  // Get current user's vehicles (agents)
  getMy: () => api.get<Vehicle[]>('/vehicles/my'),
  
  // Get active vehicles (approved + verified + has driver)
  getActive: () => api.get<Vehicle[]>('/vehicles/active'),
  
  // Get vehicles pending verification (admin only)
  getPending: () => api.get<Vehicle[]>('/vehicles/pending'),
  
  // Get a specific vehicle by ID
  getById: (id: string) => api.get<Vehicle>(`/vehicles/${id}`),
  
  // Check if vehicle can be assigned to trips
  canBeAssigned: (id: string) => api.get<{ canBeAssigned: boolean }>(`/vehicles/${id}/can-assign`),
  
  // Create a new vehicle
  create: (data: CreateVehicleData) => api.post<Vehicle>('/vehicles', data),
  
  // Update a vehicle
  update: (id: string, data: UpdateVehicleData) => api.patch<Vehicle>(`/vehicles/${id}`, data),
  
  // Delete a vehicle
  delete: (id: string) => api.delete(`/vehicles/${id}`),
  
  // Approve a vehicle (admin only)
  approve: (id: string) => api.post<Vehicle>(`/vehicles/${id}/approve`, {}),
  
  // Reject a vehicle (admin only)
  reject: (id: string, rejectionNotes: string) => api.post<Vehicle>(`/vehicles/${id}/reject`, { rejectionNotes }),
  
  // ============ Vehicle Documents ============
  
  // Get all documents for a vehicle
  getDocuments: (vehicleId: string) => api.get<VehicleDocument[]>(`/vehicles/${vehicleId}/documents`),
  
  // Add a document to a vehicle
  addDocument: (data: CreateVehicleDocumentData) => api.post<VehicleDocument>('/vehicles/documents', data),
  
  // Update a document's status (admin only)
  updateDocumentStatus: (documentId: string, data: UpdateDocumentStatusData) => 
    api.patch<VehicleDocument>(`/vehicles/documents/${documentId}/status`, data),
  
  // Delete a document
  deleteDocument: (documentId: string) => api.delete(`/vehicles/documents/${documentId}`),
};
