import { api } from '../api-client';

// Types
export type DriverStatus = 'pending_verification' | 'approved' | 'rejected';
export type DriverDocumentType = 'driving_license' | 'national_id' | 'passport' | 'police_clearance' | 'medical_certificate' | 'photo';

export interface DriverVehicle {
  id: string;
  plate_number: string;
  make: string;
  model: string;
  type: string;
}

export interface DriverDocument {
  id: string;
  document_type: DriverDocumentType;
  file_name: string;
  file_url: string;
  status: string;
  rejection_note: string | null;
  created_at: string;
}

export interface Driver {
  id: string;
  full_name: string;
  phone: string | null;
  status: DriverStatus;
  vehicle_id: string | null;
  owner_user_id: string | null;
  photo_url: string | null;
  documents_verified: boolean;
  rejection_notes: string | null;
  created_at: string;
  updated_at: string;
  // Related data (populated by API)
  vehicle?: DriverVehicle | null;
  documents?: DriverDocument[];
}

export interface CreateDriverData {
  fullName: string;
  phone?: string;
  vehicleId?: string;
  photoUrl?: string;
}

export interface UpdateDriverData {
  fullName?: string;
  phone?: string;
  vehicleId?: string | null;
  photoUrl?: string;
  status?: DriverStatus;
  rejectionNotes?: string;
}

export interface CreateDriverDocumentData {
  driverId: string;
  documentType: DriverDocumentType;
  fileName: string;
  fileUrl: string;
}

export interface UpdateDocumentStatusData {
  status: 'pending' | 'approved' | 'rejected';
  rejectionNote?: string;
}

// Driver API
export const driverApi = {
  // Get all drivers (admin only)
  getAll: () => api.get<Driver[]>('/drivers'),
  
  // Get current user's drivers (agents)
  getMy: () => api.get<Driver[]>('/drivers/my'),
  
  // Get approved drivers (for assigning to trips)
  getApproved: () => api.get<Driver[]>('/drivers/approved'),
  
  // Get drivers pending verification (admin only)
  getPending: () => api.get<Driver[]>('/drivers/pending'),
  
  // Get drivers by vehicle ID
  getByVehicle: (vehicleId: string) => api.get<Driver[]>(`/drivers/vehicle/${vehicleId}`),
  
  // Get a specific driver by ID
  getById: (id: string) => api.get<Driver>(`/drivers/${id}`),
  
  // Create a new driver
  create: (data: CreateDriverData) => api.post<Driver>('/drivers', data),
  
  // Update a driver
  update: (id: string, data: UpdateDriverData) => api.patch<Driver>(`/drivers/${id}`, data),
  
  // Delete a driver
  delete: (id: string) => api.delete(`/drivers/${id}`),
  
  // Approve a driver (admin only)
  approve: (id: string) => api.post<Driver>(`/drivers/${id}/approve`, {}),
  
  // Reject a driver (admin only)
  reject: (id: string, rejectionNotes: string) => api.post<Driver>(`/drivers/${id}/reject`, { rejectionNotes }),
  
  // Assign driver to a vehicle
  assignToVehicle: (driverId: string, vehicleId: string) => 
    api.post<Driver>(`/drivers/${driverId}/assign-vehicle`, { vehicleId }),
  
  // Remove driver from vehicle
  removeFromVehicle: (driverId: string) => api.post<Driver>(`/drivers/${driverId}/remove-vehicle`, {}),
  
  // ============ Driver Documents ============
  
  // Get all documents for a driver
  getDocuments: (driverId: string) => api.get<DriverDocument[]>(`/drivers/${driverId}/documents`),
  
  // Add a document to a driver
  addDocument: (data: CreateDriverDocumentData) => api.post<DriverDocument>('/drivers/documents', data),
  
  // Update a document's status (admin only)
  updateDocumentStatus: (documentId: string, data: UpdateDocumentStatusData) => 
    api.patch<DriverDocument>(`/drivers/documents/${documentId}/status`, data),
  
  // Delete a document
  deleteDocument: (documentId: string) => api.delete(`/drivers/documents/${documentId}`),
};
