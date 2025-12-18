import { api } from '../api-client';

// Types
export type VerificationEntityType = 'vehicle' | 'driver' | 'customer' | 'agent' | 'business_customer';
export type VerificationStatus = 'pending' | 'approved' | 'rejected';

export interface Document {
  id: string;
  user_id: string | null;
  entity_type: VerificationEntityType;
  entity_id: string;
  document_type: string;
  document_category: string | null;
  file_name: string;
  file_url: string;
  status: VerificationStatus;
  created_at: string;
  updated_at: string;
}

// Entity-specific document (from vehicle_documents or driver_documents)
export interface EntityDocument {
  id: string;
  vehicle_id?: string;
  driver_id?: string;
  document_type: string;
  document_number?: string;
  file_name: string;
  file_url: string;
  expiry_date?: string;
  status: VerificationStatus;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface VerificationRequest {
  id: string;
  entity_type: VerificationEntityType;
  entity_id: string;
  verification_type: string;
  status: VerificationStatus;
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

export interface CreateDocumentData {
  entityType: VerificationEntityType;
  entityId: string;
  documentType: string;
  documentCategory?: string;
  fileName: string;
  fileUrl: string;
}

// Filter types
export interface VerificationFilter {
  entityType?: 'vehicle' | 'driver' | 'customer' | 'agent' | 'business_customer' | 'all';
  status?: VerificationStatus;
  ownershipType?: 'vg_owned' | 'contracted';
}

// Verification API
export const verificationApi = {
  // Documents
  getDocuments: () => api.get<Document[]>('/verifications/documents'),
  
  getMyDocuments: () => api.get<Document[]>('/verifications/documents/my'),
  
  getDocumentsByEntity: (entityId: string) => 
    api.get<Document[]>(`/verifications/documents/entity/${entityId}`),
  
  // Get documents by entity type (vehicle, driver, or user)
  // This fetches from the correct table (vehicle_documents, driver_documents, or documents)
  getDocumentsByEntityType: (entityType: string, entityId: string) => 
    api.get<EntityDocument[]>(`/verifications/documents/entity/${entityType}/${entityId}`),
  
  createDocument: (data: CreateDocumentData) => 
    api.post<Document>('/verifications/documents', data),
  
  updateDocumentStatus: (id: string, status: VerificationStatus, entityType?: 'vehicle' | 'driver' | 'profile') =>
    api.patch<Document>(`/verifications/documents/${id}/status`, { status, entityType: entityType || 'profile' }),

  // Verification Requests
  getVerificationRequests: () => 
    api.get<VerificationRequest[]>('/verifications/requests'),
  
  // Filtered verification requests with entity details
  getVerificationRequestsFiltered: (filter: VerificationFilter = {}) => {
    const params = new URLSearchParams();
    if (filter.entityType) params.append('entityType', filter.entityType);
    if (filter.status) params.append('status', filter.status);
    if (filter.ownershipType) params.append('ownershipType', filter.ownershipType);
    const queryString = params.toString();
    return api.get<VerificationRequest[]>(`/verifications/requests/filter${queryString ? `?${queryString}` : ''}`);
  },
  
  getVerificationRequestById: (id: string) =>
    api.get<VerificationRequest>(`/verifications/requests/${id}`),
  
  getMyVerificationRequest: () =>
    api.get<VerificationRequest[]>('/verifications/requests/my'),
  
  createVerificationRequest: (data: {
    entityType: VerificationEntityType;
    entityId: string;
    notes?: string;
  }) => api.post<VerificationRequest>('/verifications/requests', data),
  
  updateVerificationStatus: (
    id: string,
    entityId: string,
    entityType: string,
    status: VerificationStatus,
    notes?: string
  ) => api.patch<VerificationRequest>(`/verifications/requests/${id}/status`, {
    entityId,
    entityType,
    status,
    notes,
  }),

  // Storage - Direct upload with base64 (bypasses RLS via backend)
  uploadFile: (fileName: string, fileDataBase64: string, contentType?: string): Promise<{ path: string; publicUrl: string }> => {
    return api.post<{ path: string; publicUrl: string }>(
      '/verifications/storage/upload',
      { fileName, fileData: fileDataBase64, contentType }
    );
  },

  // Upload a File object (convenience method)
  uploadFileFromBlob: async (fileName: string, file: File): Promise<{ path: string; publicUrl: string }> => {
    // Convert file to base64
    const fileData = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const base64 = (reader.result as string).split(',')[1]; // Remove data:...;base64, prefix
        resolve(base64);
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });

    return api.post<{ path: string; publicUrl: string }>(
      '/verifications/storage/upload',
      { fileName, fileData, contentType: file.type }
    );
  },

  // Legacy signed URL method (may not work with strict RLS)
  getSignedUploadUrl: async (fileName: string): Promise<{ signedUrl: string; path: string }> => {
    const response = await api.post<{ signedUrl: string; path: string; token: string }>(
      '/verifications/storage/signed-upload-url',
      { fileName }
    );
    return { signedUrl: response.signedUrl, path: response.path };
  },

  // Get public URL for a file
  getPublicUrl: async (path: string): Promise<string> => {
    const response = await api.get<{ publicUrl: string }>(
      `/verifications/storage/public-url?path=${encodeURIComponent(path)}`
    );
    return response.publicUrl;
  },
};
