import { useState, useCallback, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { useToast } from '@/hooks/use-toast';
import { 
  Upload, Check, X, Plus, FileText, 
  AlertCircle, Loader2, Camera 
} from 'lucide-react';
import { vehicleApi, VehicleDocumentType } from '@/lib/api/vehicles';
import { driverApi, DriverDocumentType } from '@/lib/api/drivers';
import { verificationApi } from '@/lib/api/verifications';

// Document type definitions
interface DocumentTypeConfig {
  value: string;
  label: string;
  required: boolean;
  allowMultiple: boolean;
  accept: string;
}

const VEHICLE_DOCUMENT_TYPES: DocumentTypeConfig[] = [
  { value: 'registration_certificate', label: 'Registration Certificate (RC)', required: true, allowMultiple: false, accept: 'image/*,.pdf' },
  { value: 'insurance', label: 'Insurance Certificate', required: true, allowMultiple: false, accept: 'image/*,.pdf' },
  { value: 'inspection_certificate', label: 'Vehicle Inspection Certificate', required: true, allowMultiple: false, accept: 'image/*,.pdf' },
  { value: 'photo', label: 'Vehicle Photos', required: true, allowMultiple: true, accept: 'image/*' },
];

const DRIVER_DOCUMENT_TYPES: DocumentTypeConfig[] = [
  { value: 'driving_license', label: 'Driving License', required: true, allowMultiple: false, accept: 'image/*,.pdf' },
  { value: 'national_id', label: 'National ID', required: true, allowMultiple: false, accept: 'image/*,.pdf' },
  { value: 'passport', label: 'Passport', required: true, allowMultiple: false, accept: 'image/*,.pdf' },
  { value: 'police_clearance', label: 'Police Clearance Certificate', required: true, allowMultiple: false, accept: 'image/*,.pdf' },
  { value: 'medical_certificate', label: 'Medical Certificate', required: true, allowMultiple: false, accept: 'image/*,.pdf' },
  { value: 'photo', label: 'Driver Photo', required: true, allowMultiple: false, accept: 'image/*' },
];

// Document state tracking
interface DocumentUploadState {
  type: string;
  files: File[];
  uploadedUrls: string[];
  status: 'pending' | 'uploading' | 'success' | 'error';
  errorMessage?: string;
}

interface DocumentUploadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  entityType: 'vehicle' | 'driver';
  entityId: string;
  entityName: string;
  existingDocuments?: Array<{ document_type: string; status: string }>;
  onSuccess?: () => void;
}

export function DocumentUploadDialog({
  open,
  onOpenChange,
  entityType,
  entityId,
  entityName,
  existingDocuments = [],
  onSuccess,
}: DocumentUploadDialogProps) {
  const { toast } = useToast();
  const documentTypes = entityType === 'vehicle' ? VEHICLE_DOCUMENT_TYPES : DRIVER_DOCUMENT_TYPES;
  
  // Initialize document states
  const [documentStates, setDocumentStates] = useState<Record<string, DocumentUploadState>>(() => {
    const initial: Record<string, DocumentUploadState> = {};
    documentTypes.forEach(dt => {
      initial[dt.value] = { type: dt.value, files: [], uploadedUrls: [], status: 'pending' };
    });
    return initial;
  });
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [overallProgress, setOverallProgress] = useState(0);

  // Reset state when dialog opens
  const resetState = useCallback(() => {
    const types = entityType === 'vehicle' ? VEHICLE_DOCUMENT_TYPES : DRIVER_DOCUMENT_TYPES;
    const initial: Record<string, DocumentUploadState> = {};
    types.forEach(dt => {
      initial[dt.value] = { type: dt.value, files: [], uploadedUrls: [], status: 'pending' };
    });
    setDocumentStates(initial);
    setIsSubmitting(false);
    setOverallProgress(0);
  }, [entityType]);

  // Reset state when dialog opens or entity type changes
  useEffect(() => {
    if (open) {
      resetState();
    }
  }, [open, entityType, resetState]);

  // Handle file selection for a document type
  const handleFileSelect = (docType: string, files: FileList | null) => {
    if (!files || files.length === 0) return;
    
    const config = documentTypes.find(dt => dt.value === docType);
    if (!config) return;

    setDocumentStates(prev => {
      const current = prev[docType];
      if (config.allowMultiple) {
        // Add to existing files
        return {
          ...prev,
          [docType]: {
            ...current,
            files: [...current.files, ...Array.from(files)],
            status: 'pending',
          },
        };
      } else {
        // Replace existing file
        return {
          ...prev,
          [docType]: {
            ...current,
            files: [files[0]],
            status: 'pending',
          },
        };
      }
    });
  };

  // Remove a file from a document type
  const handleRemoveFile = (docType: string, fileIndex: number) => {
    setDocumentStates(prev => {
      const current = prev[docType];
      return {
        ...prev,
        [docType]: {
          ...current,
          files: current.files.filter((_, i) => i !== fileIndex),
          status: 'pending',
        },
      };
    });
  };

  // Upload a single file
  const uploadSingleFile = async (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const base64 = (reader.result as string).split(',')[1];
          const result = await verificationApi.uploadFile(file.name, base64, file.type);
          resolve(result.publicUrl);
        } catch (error) {
          reject(error);
        }
      };
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsDataURL(file);
    });
  };

  // Submit all documents
  const handleSubmitAll = async () => {
    // Validate required documents
    const missingRequired: string[] = [];
    documentTypes.forEach(dt => {
      if (dt.required) {
        const state = documentStates[dt.value];
        const existingApproved = existingDocuments.some(
          d => d.document_type === dt.value && (d.status === 'approved' || d.status === 'pending')
        );
        if (state.files.length === 0 && !existingApproved) {
          missingRequired.push(dt.label);
        }
      }
    });

    if (missingRequired.length > 0) {
      toast({
        title: 'Missing Required Documents',
        description: `Please upload: ${missingRequired.join(', ')}`,
        variant: 'destructive',
      });
      return;
    }

    setIsSubmitting(true);
    let completed = 0;
    const totalFiles = Object.values(documentStates).reduce((acc, state) => acc + state.files.length, 0);

    try {
      for (const docType of documentTypes) {
        const state = documentStates[docType.value];
        if (state.files.length === 0) continue;

        // Update status to uploading
        setDocumentStates(prev => ({
          ...prev,
          [docType.value]: { ...prev[docType.value], status: 'uploading' },
        }));

        try {
          const uploadedUrls: string[] = [];

          // Upload each file
          for (const file of state.files) {
            const publicUrl = await uploadSingleFile(file);
            uploadedUrls.push(publicUrl);
            completed++;
            setOverallProgress(Math.round((completed / totalFiles) * 100));

            // Create document record in database
            if (entityType === 'vehicle') {
              await vehicleApi.addDocument({
                vehicleId: entityId,
                documentType: docType.value as VehicleDocumentType,
                fileName: file.name,
                fileUrl: publicUrl,
              });
            } else {
              await driverApi.addDocument({
                driverId: entityId,
                documentType: docType.value as DriverDocumentType,
                fileName: file.name,
                fileUrl: publicUrl,
              });
            }
          }

          // Update status to success
          setDocumentStates(prev => ({
            ...prev,
            [docType.value]: { 
              ...prev[docType.value], 
              status: 'success',
              uploadedUrls,
              files: [], // Clear files after successful upload
            },
          }));
        } catch (error) {
          const err = error as { message?: string };
          setDocumentStates(prev => ({
            ...prev,
            [docType.value]: { 
              ...prev[docType.value], 
              status: 'error',
              errorMessage: err.message || 'Upload failed',
            },
          }));
        }
      }

      toast({
        title: 'Documents Uploaded',
        description: 'All documents have been submitted for verification.',
      });

      onSuccess?.();
      onOpenChange(false);
      resetState();
    } catch (error) {
      const err = error as { message?: string };
      toast({
        title: 'Upload Error',
        description: err.message || 'Failed to upload documents',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Check if document type already has approved/pending document
  const getExistingDocStatus = (docType: string) => {
    const existing = existingDocuments.filter(d => d.document_type === docType);
    if (existing.some(d => d.status === 'approved')) return 'approved';
    if (existing.some(d => d.status === 'pending')) return 'pending';
    if (existing.some(d => d.status === 'rejected')) return 'rejected';
    return null;
  };

  // Get file preview URL
  const getFilePreview = (file: File) => URL.createObjectURL(file);

  return (
    <Dialog open={open} onOpenChange={(newOpen) => {
      if (!newOpen) resetState();
      onOpenChange(newOpen);
    }}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Upload Documents</DialogTitle>
          <DialogDescription>
            Upload required documents for {entityType === 'vehicle' ? 'vehicle' : 'driver'}: <strong>{entityName}</strong>
          </DialogDescription>
        </DialogHeader>

        {isSubmitting && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span>Uploading documents...</span>
              <span>{overallProgress}%</span>
            </div>
            <Progress value={overallProgress} />
          </div>
        )}

        <div className="space-y-4 py-4">
          {documentTypes.map((docType) => {
            const state = documentStates[docType.value];
            // Safety check - if state doesn't exist yet, skip rendering this item
            if (!state) return null;
            
            const existingStatus = getExistingDocStatus(docType.value);
            const isPhoto = docType.value === 'photo';
            
            return (
              <Card key={docType.value} className="overflow-hidden">
                <CardContent className="p-4">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-2">
                      {isPhoto ? (
                        <Camera className="h-4 w-4 text-muted-foreground" />
                      ) : (
                        <FileText className="h-4 w-4 text-muted-foreground" />
                      )}
                      <div>
                        <Label className="text-sm font-medium">
                          {docType.label}
                          {docType.required && <span className="text-red-500 ml-1">*</span>}
                        </Label>
                        {docType.allowMultiple && (
                          <p className="text-xs text-muted-foreground">Multiple files allowed</p>
                        )}
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-2">
                      {existingStatus && (
                        <Badge variant={
                          existingStatus === 'approved' ? 'default' :
                          existingStatus === 'pending' ? 'secondary' :
                          'destructive'
                        }>
                          {existingStatus === 'approved' ? '✓ Verified' :
                           existingStatus === 'pending' ? 'Pending' :
                           'Rejected'}
                        </Badge>
                      )}
                      {state.status === 'success' && (
                        <Badge variant="default"><Check className="h-3 w-3 mr-1" />Uploaded</Badge>
                      )}
                      {state.status === 'uploading' && (
                        <Badge variant="secondary"><Loader2 className="h-3 w-3 mr-1 animate-spin" />Uploading</Badge>
                      )}
                      {state.status === 'error' && (
                        <Badge variant="destructive"><X className="h-3 w-3 mr-1" />Error</Badge>
                      )}
                    </div>
                  </div>

                  {/* File previews */}
                  {state.files.length > 0 && (
                    <div className={`grid gap-2 mb-3 ${isPhoto ? 'grid-cols-3' : 'grid-cols-1'}`}>
                      {state.files.map((file, index) => (
                        <div 
                          key={index} 
                          className="relative group border rounded-lg overflow-hidden bg-muted/50"
                        >
                          {file.type.startsWith('image/') ? (
                            <div className={`relative ${isPhoto ? 'aspect-video' : 'h-20'}`}>
                              <img 
                                src={getFilePreview(file)} 
                                alt={file.name}
                                className="w-full h-full object-cover"
                              />
                            </div>
                          ) : (
                            <div className="flex items-center gap-2 p-3">
                              <FileText className="h-8 w-8 text-muted-foreground" />
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium truncate">{file.name}</p>
                                <p className="text-xs text-muted-foreground">
                                  {(file.size / 1024).toFixed(1)} KB
                                </p>
                              </div>
                            </div>
                          )}
                          
                          {/* Remove button */}
                          <button
                            onClick={() => handleRemoveFile(docType.value, index)}
                            className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-full 
                                       opacity-0 group-hover:opacity-100 transition-opacity"
                            disabled={isSubmitting}
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Upload button */}
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Input
                        type="file"
                        accept={docType.accept}
                        multiple={docType.allowMultiple}
                        onChange={(e) => handleFileSelect(docType.value, e.target.files)}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                        disabled={isSubmitting}
                      />
                      <Button 
                        variant="outline" 
                        className="w-full" 
                        disabled={isSubmitting}
                      >
                        {isPhoto && docType.allowMultiple ? (
                          <>
                            <Plus className="h-4 w-4 mr-2" />
                            Add Photo
                          </>
                        ) : state.files.length > 0 ? (
                          <>
                            <Upload className="h-4 w-4 mr-2" />
                            Replace File
                          </>
                        ) : (
                          <>
                            <Upload className="h-4 w-4 mr-2" />
                            Select File
                          </>
                        )}
                      </Button>
                    </div>
                  </div>

                  {state.errorMessage && (
                    <div className="mt-2 flex items-center gap-2 text-sm text-red-500">
                      <AlertCircle className="h-4 w-4" />
                      {state.errorMessage}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>

        <div className="bg-muted/50 p-3 rounded-lg text-sm mb-4">
          <div className="flex items-start gap-2">
            <AlertCircle className="h-4 w-4 text-blue-500 mt-0.5" />
            <div>
              <strong>Note:</strong> All documents will be submitted for admin verification. 
              {entityType === 'vehicle' 
                ? ' Vehicle will become active once all documents are verified and an approved driver is assigned.'
                : ' Driver will be approved once all documents are verified.'}
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button onClick={handleSubmitAll} disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Uploading...
              </>
            ) : (
              <>
                <Upload className="h-4 w-4 mr-2" />
                Submit All Documents
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
