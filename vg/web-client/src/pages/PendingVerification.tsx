import { useAuth } from '@/lib/auth';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Clock, FileText, Upload, LogOut, Truck, CheckCircle2, Loader2, Phone, Camera, Building2, User } from 'lucide-react';
import { useState, useEffect, useRef } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp';
import { verificationApi } from '@/lib/api/verifications';
import { otpApi } from '@/lib/api/auth';

interface DocumentRequirement {
  type: string;
  label: string;
  file: File | null;
  required: boolean;
  category: string;
}

const INDIVIDUAL_DOCUMENTS: Omit<DocumentRequirement, 'file'>[] = [
  { type: 'id_passport', label: 'ID/Passport', required: true, category: 'identity' },
  { type: 'selfie', label: 'Selfie or Photo', required: true, category: 'identity' },
];

const BUSINESS_DOCUMENTS: Omit<DocumentRequirement, 'file'>[] = [
  { type: 'id_passport', label: 'ID/Passport', required: true, category: 'identity' },
  { type: 'selfie', label: 'Selfie or Photo', required: true, category: 'identity' },
  { type: 'certificate_of_incorporation', label: 'Certificate of Incorporation', required: true, category: 'business' },
  { type: 'business_registration', label: 'Business Registration Docs', required: true, category: 'business' },
  { type: 'kra_pin_certificate', label: 'KRA PIN Certificate', required: true, category: 'tax' },
  { type: 'tax_compliance', label: 'Tax Compliance Certificate', required: true, category: 'tax' },
  { type: 'bank_statements', label: 'Bank Statements (Credit Terms Only)', required: false, category: 'financial' },
  { type: 'director_info', label: 'Company Director Info', required: true, category: 'business' },
];

export default function PendingVerification() {
  const { user, profile, role, signOut, refetchProfile } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  
  const [uploading, setUploading] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(true);
  const [hasSubmittedDocuments, setHasSubmittedDocuments] = useState(false);
  
  // Phone verification state
  const [phoneNumber, setPhoneNumber] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [phoneVerified, setPhoneVerified] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  
  // Document state
  const [documents, setDocuments] = useState<DocumentRequirement[]>([]);
  
  // Camera state for selfie
  const [showCamera, setShowCamera] = useState(false);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Determine if user is individual or business/agent
  const isIndividual = role === 'customer';
  const isBusiness = role === 'business_customer' || role === 'agent';

  // Initialize documents based on role
  useEffect(() => {
    const docRequirements = isIndividual ? INDIVIDUAL_DOCUMENTS : BUSINESS_DOCUMENTS;
    setDocuments(docRequirements.map(doc => ({ ...doc, file: null })));
  }, [role, isIndividual]);

  // Check if user has already submitted documents
  useEffect(() => {
    const checkUserStatus = async () => {
      if (!user) return;

      try {
        // Use backend API to check for existing documents
        const existingDocs = await verificationApi.getMyDocuments();

        setHasSubmittedDocuments(existingDocs && existingDocs.length > 0);
        
        // Check if phone is already verified
        if (profile?.phone_verified) {
          setPhoneVerified(true);
        }
      } catch (error) {
        console.error('Error checking user status:', error);
      } finally {
        setCheckingStatus(false);
      }
    };

    checkUserStatus();
  }, [user, profile]);

  const handleFileChange = (index: number, file: File | null) => {
    const newDocs = [...documents];
    newDocs[index].file = file;
    setDocuments(newDocs);
  };

  const handleSendOtp = async () => {
    if (!phoneNumber || phoneNumber.length < 10) {
      toast({
        title: 'Invalid Phone Number',
        description: 'Please enter a valid phone number.',
        variant: 'destructive',
      });
      return;
    }

    if (!user) return;

    setSendingOtp(true);
    try {
      // Format phone number (ensure it has country code)
      const formattedPhone = phoneNumber.startsWith('+') ? phoneNumber : `+254${phoneNumber.replace(/^0/, '')}`;
      
      // Use backend OTP API
      await otpApi.sendOtp(formattedPhone);

      setOtpSent(true);
      toast({
        title: 'OTP Sent',
        description: 'A verification code has been sent to your phone.',
      });
    } catch (error: any) {
      toast({
        title: 'Failed to Send OTP',
        description: error.message || 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!otpCode || otpCode.length !== 6) {
      toast({
        title: 'Invalid Code',
        description: 'Please enter the 6-digit verification code.',
        variant: 'destructive',
      });
      return;
    }

    if (!user) return;

    setVerifyingOtp(true);
    try {
      // Use backend OTP API
      await otpApi.verifyOtp(otpCode);

      setPhoneVerified(true);
      toast({
        title: 'Phone Verified',
        description: 'Your phone number has been verified successfully.',
      });
    } catch (error: any) {
      toast({
        title: 'Verification Failed',
        description: error.message || 'Invalid code. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setVerifyingOtp(false);
    }
  };

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
      setCameraStream(stream);
      setShowCamera(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (error) {
      toast({
        title: 'Camera Error',
        description: 'Could not access camera. Please upload a photo instead.',
        variant: 'destructive',
      });
    }
  };

  const capturePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0);
        canvas.toBlob((blob) => {
          if (blob) {
            const file = new File([blob], 'selfie.jpg', { type: 'image/jpeg' });
            const selfieIndex = documents.findIndex(d => d.type === 'selfie');
            if (selfieIndex !== -1) {
              handleFileChange(selfieIndex, file);
            }
          }
        }, 'image/jpeg', 0.8);
      }
      stopCamera();
    }
  };

  const stopCamera = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach(track => track.stop());
      setCameraStream(null);
    }
    setShowCamera(false);
  };

  const handleUpload = async () => {
    if (!user) {
      toast({ title: 'Error', description: 'User not found', variant: 'destructive' });
      return;
    }

    const docsToUpload = documents.filter(doc => doc.file);
    if (docsToUpload.length === 0) {
      toast({ title: 'No documents selected', description: 'Please select at least one document to upload', variant: 'destructive' });
      return;
    }

    setUploading(true);
    let successCount = 0;
    let errorCount = 0;

    try {
      for (const doc of docsToUpload) {
        if (!doc.file) continue;

        try {
          // Get file extension
          const fileExt = doc.file.name.split('.').pop() || 'pdf';
          const fileName = `${doc.type}.${fileExt}`;

          // Upload file directly through backend (bypasses storage RLS)
          const { publicUrl } = await verificationApi.uploadFile(fileName, doc.file);

          // Determine the entity type based on role
          const entityType = role === 'agent' ? 'agent' : role === 'business_customer' ? 'business_customer' : 'customer';

          // Create document record via backend API
          await verificationApi.createDocument({
            entityId: user.id,
            entityType,
            documentType: doc.type,
            documentCategory: doc.category,
            fileName: doc.file.name,
            fileUrl: publicUrl,
          });

          successCount++;
        } catch (err: any) {
          console.error(`Error uploading ${doc.type}:`, err);
          errorCount++;
        }
      }

      if (successCount > 0) {
        // Create verification request via backend API
        const entityType = role === 'agent' ? 'agent' : role === 'business_customer' ? 'business_customer' : 'customer';
        
        await verificationApi.createVerificationRequest({
          entityId: user.id,
          entityType,
        });

        toast({ 
          title: 'Documents Uploaded', 
          description: `${successCount} document(s) uploaded successfully${errorCount > 0 ? `, ${errorCount} failed` : ''}` 
        });

        // Reset file selections
        setDocuments(prev => prev.map(d => ({ ...d, file: null })));
        
        // Refresh profile to check updated verification status
        await refetchProfile();
      }

      if (errorCount > 0 && successCount === 0) {
        toast({ 
          title: 'Upload Failed', 
          description: 'Failed to upload documents. Please try again.', 
          variant: 'destructive' 
        });
      }
    } catch (error: any) {
      console.error('Upload error:', error);
      toast({ 
        title: 'Upload Failed', 
        description: error.message || 'Failed to upload documents', 
        variant: 'destructive' 
      });
    } finally {
      setUploading(false);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/auth');
  };

  const handleRefreshStatus = async () => {
    if (!user) return;
    
    setCheckingStatus(true);
    try {
      // Get verification requests via backend API
      const verificationRequests = await verificationApi.getMyVerificationRequest();
      const verificationRequest = verificationRequests && verificationRequests.length > 0 
        ? verificationRequests[0] 
        : null;

      if (verificationRequest?.status === 'approved') {
        
        // Refetch profile to get updated status (admin already updated it when approving)
        await refetchProfile();
        console.log(verificationRequest?.status)
        toast({
          title: 'Verification Approved',
          description: 'Your account has been verified. Redirecting to dashboard...',
        });

        const dashboardPath = role === 'admin' 
          ? '/admin/dashboard' 
          : role === 'agent' 
            ? '/agent/dashboard' 
            : role === 'business_customer'
              ? '/business/dashboard'
              : '/customer/dashboard';
        navigate(dashboardPath);
      } else if (verificationRequest?.status === 'rejected') {
        toast({
          title: 'Verification Rejected',
          description: 'Your verification was rejected. Please contact support or resubmit documents.',
          variant: 'destructive',
        });
      } else {
        toast({
          title: 'Still Pending',
          description: 'Your documents are still under review. Please check back later.',
        });
      }
    } catch (error: unknown) {
      console.error('Error refreshing status:', error);
      let errorMessage = 'Failed to check verification status.';
      if (error instanceof Error) {
        errorMessage = error.message;
      } else if (typeof error === 'object' && error !== null && 'error' in error) {
        errorMessage = (error as { error: string }).error;
      }
      toast({
        title: 'Error',
        description: errorMessage,
        variant: 'destructive',
      });
    } finally {
      setCheckingStatus(false);
    }
  };

  if (checkingStatus) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto text-primary" />
          <p className="mt-2 text-muted-foreground">Checking verification status...</p>
        </div>
      </div>
    );
  }

  // Show waiting screen if documents have been submitted
  if (hasSubmittedDocuments) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5 p-4">
        <div className="max-w-2xl mx-auto">
          <div className="text-center mb-8 pt-8">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-primary mb-4">
              <Truck className="h-8 w-8 text-primary-foreground" />
            </div>
            <h1 className="text-2xl font-bold text-foreground">VG Global Logistics</h1>
          </div>

          <Card className="mb-6 border-border/50 shadow-lg">
            <CardHeader className="text-center">
              <div className="mx-auto w-16 h-16 rounded-full bg-blue-100 flex items-center justify-center mb-4">
                <Clock className="h-8 w-8 text-blue-600" />
              </div>
              <CardTitle className="text-xl">Documents Under Review</CardTitle>
              <CardDescription className="max-w-md mx-auto">
                Your documents have been submitted and are being reviewed by our team. This usually takes 24-48 hours.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap items-center justify-center gap-4 text-sm text-muted-foreground mb-6">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-green-500" />
                  <span>Account Created</span>
                </div>
                <div className="w-8 h-px bg-border hidden sm:block" />
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-green-500" />
                  <span>Phone Verified</span>
                </div>
                <div className="w-8 h-px bg-border hidden sm:block" />
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-green-500" />
                  <span>Documents Submitted</span>
                </div>
                <div className="w-8 h-px bg-border hidden sm:block" />
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-amber-500" />
                  <span>Under Review</span>
                </div>
              </div>

              <div className="bg-muted/50 rounded-lg p-4 text-center">
                <p className="text-sm text-muted-foreground mb-4">
                  You will receive access to your dashboard once your documents are verified.
                </p>
                <Button variant="outline" onClick={handleRefreshStatus} disabled={checkingStatus}>
                  {checkingStatus ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Checking...
                    </>
                  ) : (
                    'Check Status'
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>

          <div className="mt-6 text-center">
            <Button variant="ghost" onClick={handleSignOut}>
              <LogOut className="mr-2 h-4 w-4" />
              Sign Out
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5 p-4">
      <div className="max-w-2xl mx-auto">
        <div className="text-center mb-8 pt-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-primary mb-4">
            <Truck className="h-8 w-8 text-primary-foreground" />
          </div>
          <h1 className="text-2xl font-bold text-foreground">VG Global Logistics</h1>
        </div>

        {/* Account Type Badge */}
        <Card className="mb-6 border-border/50 shadow-lg">
          <CardHeader className="text-center">
            <div className="mx-auto w-16 h-16 rounded-full bg-amber-100 flex items-center justify-center mb-4">
              {isIndividual ? <User className="h-8 w-8 text-amber-600" /> : <Building2 className="h-8 w-8 text-amber-600" />}
            </div>
            <CardTitle className="text-xl">
              {isIndividual ? 'Individual Customer' : role === 'business_customer' ? 'Business Customer' : 'Agent'} Verification
            </CardTitle>
            <CardDescription className="max-w-md mx-auto">
              Please verify your phone number and upload the required documents to complete your account setup.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap items-center justify-center gap-4 text-sm text-muted-foreground">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-green-500" />
                <span>Account Created</span>
              </div>
              <div className="w-8 h-px bg-border hidden sm:block" />
              <div className="flex items-center gap-2">
                {phoneVerified ? (
                  <CheckCircle2 className="h-4 w-4 text-green-500" />
                ) : (
                  <Clock className="h-4 w-4 text-amber-500" />
                )}
                <span>Verify Phone</span>
              </div>
              <div className="w-8 h-px bg-border hidden sm:block" />
              <div className="flex items-center gap-2 text-muted-foreground/50">
                <CheckCircle2 className="h-4 w-4" />
                <span>Upload Documents</span>
              </div>
              <div className="w-8 h-px bg-border hidden sm:block" />
              <div className="flex items-center gap-2 text-muted-foreground/50">
                <CheckCircle2 className="h-4 w-4" />
                <span>Active</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Phone Verification */}
        <Card className="mb-6 border-border/50 shadow-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Phone className="h-5 w-5" />
              Phone Verification
              {phoneVerified && <CheckCircle2 className="h-5 w-5 text-green-500" />}
            </CardTitle>
            <CardDescription>
              Verify your phone number to enable document upload.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {phoneVerified ? (
              <div className="flex items-center gap-2 text-green-600 bg-green-50 p-4 rounded-lg">
                <CheckCircle2 className="h-5 w-5" />
                <span>Phone number verified successfully!</span>
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  <Label htmlFor="phone">Phone Number</Label>
                  <div className="flex gap-2">
                    <Input
                      id="phone"
                      type="tel"
                      placeholder="+XX 07XX XXX XXX"
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value)}
                      disabled={otpSent}
                    />
                    <Button 
                      onClick={handleSendOtp} 
                      disabled={sendingOtp || otpSent}
                      variant={otpSent ? "outline" : "default"}
                    >
                      {sendingOtp ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : otpSent ? (
                        'Sent'
                      ) : (
                        'Send Code'
                      )}
                    </Button>
                  </div>
                </div>

                {otpSent && (
                  <div className="space-y-2">
                    <Label>Enter Verification Code</Label>
                    <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
                      <InputOTP
                        maxLength={6}
                        value={otpCode}
                        onChange={(value) => setOtpCode(value)}
                      >
                        <InputOTPGroup>
                          <InputOTPSlot index={0} />
                          <InputOTPSlot index={1} />
                          <InputOTPSlot index={2} />
                          <InputOTPSlot index={3} />
                          <InputOTPSlot index={4} />
                          <InputOTPSlot index={5} />
                        </InputOTPGroup>
                      </InputOTP>
                      <Button onClick={handleVerifyOtp} disabled={verifyingOtp || otpCode.length !== 6}>
                        {verifyingOtp ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          'Verify'
                        )}
                      </Button>
                    </div>
                    <Button
                      variant="link"
                      className="text-sm p-0 h-auto"
                      onClick={() => {
                        setOtpSent(false);
                        setOtpCode('');
                      }}
                    >
                      Change phone number
                    </Button>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>

        {/* Document Upload - Only enabled after phone verification */}
        <Card className="border-border/50 shadow-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Upload Documents
            </CardTitle>
            <CardDescription>
              {isIndividual 
                ? 'Upload your ID/Passport and a selfie for verification.'
                : 'Upload all required business documents for verification.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {!phoneVerified && (
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-amber-800 text-sm">
                Please verify your phone number first to enable document upload.
              </div>
            )}

            {/* Camera Modal */}
            {showCamera && (
              <div className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                <Card className="w-full max-w-md">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Camera className="h-5 w-5" />
                      Take Selfie
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      className="w-full rounded-lg"
                    />
                    <canvas ref={canvasRef} className="hidden" />
                    <div className="flex gap-2">
                      <Button onClick={capturePhoto} className="flex-1">
                        Capture
                      </Button>
                      <Button variant="outline" onClick={stopCamera} className="flex-1">
                        Cancel
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            {documents.map((doc, index) => (
              <div key={doc.type} className="space-y-2">
                <Label htmlFor={`doc-${index}`}>
                  {doc.label}
                  {doc.required && <span className="text-destructive ml-1">*</span>}
                  {!doc.required && <span className="text-muted-foreground ml-1">(Optional)</span>}
                </Label>
                <div className="flex items-center gap-2">
                  {doc.type === 'selfie' ? (
                    <div className="flex gap-2 flex-1">
                      <Input
                        id={`doc-${index}`}
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleFileChange(index, e.target.files?.[0] || null)}
                        className="flex-1"
                        disabled={!phoneVerified}
                      />
                      <Button
                        variant="outline"
                        onClick={startCamera}
                        disabled={!phoneVerified}
                        type="button"
                      >
                        <Camera className="h-4 w-4" />
                      </Button>
                    </div>
                  ) : (
                    <Input
                      id={`doc-${index}`}
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png"
                      onChange={(e) => handleFileChange(index, e.target.files?.[0] || null)}
                      className="flex-1"
                      disabled={!phoneVerified}
                    />
                  )}
                  {doc.file && (
                    <span className="text-sm text-green-600 flex items-center gap-1">
                      <CheckCircle2 className="h-4 w-4" />
                      Selected
                    </span>
                  )}
                </div>
              </div>
            ))}

            <Button 
              onClick={handleUpload} 
              disabled={uploading || !phoneVerified} 
              className="w-full"
            >
              {uploading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Uploading...
                </>
              ) : (
                <>
                  <Upload className="mr-2 h-4 w-4" />
                  Upload Documents
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        <div className="mt-6 text-center">
          <Button variant="ghost" onClick={handleSignOut}>
            <LogOut className="mr-2 h-4 w-4" />
            Sign Out
          </Button>
        </div>
      </div>
    </div>
  );
}