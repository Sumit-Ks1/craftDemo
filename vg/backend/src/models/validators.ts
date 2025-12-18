import { z } from 'zod';
import { UserRoleEnum, VehicleTypeEnum, PaymentMethodEnum, VerificationEntityTypeEnum, VerificationStatusEnum, BookingStatusEnum, TripStatusEnum } from './schemas.js';

// ============ Auth Validators ============

export const SignUpValidator = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  fullName: z.string().min(2, 'Name must be at least 2 characters'),
  companyName: z.string().min(2, 'Company name must be at least 2 characters'),
  role: UserRoleEnum.exclude(['admin']),
});
export type SignUpRequest = z.infer<typeof SignUpValidator>;

export const SignInValidator = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});
export type SignInRequest = z.infer<typeof SignInValidator>;

export const RefreshTokenValidator = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required'),
});
export type RefreshTokenRequest = z.infer<typeof RefreshTokenValidator>;

// ============ OTP Validators ============

export const SendOtpValidator = z.object({
  phoneNumber: z.string().min(10, 'Invalid phone number'),
});
export type SendOtpRequest = z.infer<typeof SendOtpValidator>;

export const VerifyOtpValidator = z.object({
  otpCode: z.string().length(6, 'OTP must be 6 digits'),
});
export type VerifyOtpRequest = z.infer<typeof VerifyOtpValidator>;

// ============ Booking Validators ============

export const CreateBookingValidator = z.object({
  pickupAddress: z.string().min(1, 'Pickup address is required'),
  pickupLat: z.number().optional(),
  pickupLng: z.number().optional(),
  dropoffAddress: z.string().min(1, 'Dropoff address is required'),
  dropoffLat: z.number().optional(),
  dropoffLng: z.number().optional(),
  cargoDescription: z.string().optional(),
  vehicleType: VehicleTypeEnum,
  paymentMethod: PaymentMethodEnum,
});
export type CreateBookingRequest = z.infer<typeof CreateBookingValidator>;

export const UpdateBookingStatusValidator = z.object({
  status: BookingStatusEnum,
  quotedPrice: z.number().optional(),
});
export type UpdateBookingStatusRequest = z.infer<typeof UpdateBookingStatusValidator>;

// ============ Document Validators ============

export const CreateDocumentValidator = z.object({
  entityType: VerificationEntityTypeEnum,
  entityId: z.string().uuid(),
  documentType: z.string().min(1),
  documentCategory: z.string().optional(),
  fileName: z.string().min(1),
  fileUrl: z.string().url(),
});
export type CreateDocumentRequest = z.infer<typeof CreateDocumentValidator>;

export const UpdateDocumentStatusValidator = z.object({
  status: VerificationStatusEnum,
  entityType: z.enum(['vehicle', 'driver', 'profile']).optional().default('profile'),
});
export type UpdateDocumentStatusRequest = z.infer<typeof UpdateDocumentStatusValidator>;

// ============ Verification Validators ============

export const CreateVerificationRequestValidator = z.object({
  entityType: VerificationEntityTypeEnum,
  entityId: z.string().uuid(),
  notes: z.string().optional(),
});
export type CreateVerificationRequest = z.infer<typeof CreateVerificationRequestValidator>;

export const UpdateVerificationStatusValidator = z.object({
  status: VerificationStatusEnum,
  notes: z.string().optional(),
});
export type UpdateVerificationStatusRequest = z.infer<typeof UpdateVerificationStatusValidator>;

// ============ Driver Validators ============

export const CreateDriverValidator = z.object({
  fullName: z.string().min(2, 'Full name must be at least 2 characters'),
  phone: z.string().min(10, 'Phone number is required').optional(),
  vehicleId: z.string().uuid().optional(), // Associate driver with a vehicle
  photoUrl: z.string().url().optional(),
});
export type CreateDriverRequest = z.infer<typeof CreateDriverValidator>;

export const UpdateDriverValidator = z.object({
  fullName: z.string().min(2).optional(),
  phone: z.string().optional(),
  vehicleId: z.string().uuid().optional().nullable(), // Can reassign or remove from vehicle
  photoUrl: z.string().url().optional(),
  status: z.enum(['pending_verification', 'approved', 'rejected']).optional(),
  rejectionNotes: z.string().optional(),
});
export type UpdateDriverRequest = z.infer<typeof UpdateDriverValidator>;

// ============ Vehicle Validators ============

export const VehicleDocumentTypeEnum = z.enum([
  'registration_certificate', // RC
  'insurance',
  'inspection_certificate',
  'photo'
]);
export type VehicleDocumentType = z.infer<typeof VehicleDocumentTypeEnum>;

export const DriverDocumentTypeEnum = z.enum([
  'driving_license',
  'national_id',
  'passport',
  'police_clearance',
  'medical_certificate',
  'photo'
]);
export type DriverDocumentType = z.infer<typeof DriverDocumentTypeEnum>;

export const CreateVehicleValidator = z.object({
  plateNumber: z.string().min(1, 'Plate number is required'),
  make: z.string().min(1, 'Make is required'),
  model: z.string().min(1, 'Model is required'),
  year: z.number().min(1900).max(new Date().getFullYear() + 1).optional(),
  type: VehicleTypeEnum,
  ownershipType: z.enum(['vg_owned', 'contracted']),
  dimensions: z.string().optional(), // e.g., "2m x 1.5m x 1.2m" (L x W x H)
  weightCapacity: z.number().positive().optional(), // in kg
  photos: z.array(z.string().url()).optional(), // Vehicle photo URLs
});
export type CreateVehicleRequest = z.infer<typeof CreateVehicleValidator>;

export const UpdateVehicleValidator = z.object({
  plateNumber: z.string().min(1).optional(),
  make: z.string().optional(),
  model: z.string().optional(),
  year: z.number().min(1900).max(new Date().getFullYear() + 1).optional(),
  type: VehicleTypeEnum.optional(),
  ownershipType: z.enum(['vg_owned', 'contracted']).optional(),
  dimensions: z.string().optional(),
  weightCapacity: z.number().positive().optional(),
  photos: z.array(z.string().url()).optional(),
  status: z.enum(['pending_verification', 'approved', 'rejected']).optional(),
  rejectionNotes: z.string().optional(),
});
export type UpdateVehicleRequest = z.infer<typeof UpdateVehicleValidator>;

// ============ Vehicle Document Validators ============

export const CreateVehicleDocumentValidator = z.object({
  vehicleId: z.string().uuid(),
  documentType: VehicleDocumentTypeEnum,
  fileName: z.string().min(1),
  fileUrl: z.string().url(),
});
export type CreateVehicleDocumentRequest = z.infer<typeof CreateVehicleDocumentValidator>;

export const UpdateVehicleDocumentStatusValidator = z.object({
  status: VerificationStatusEnum,
  rejectionNote: z.string().optional(),
});
export type UpdateVehicleDocumentStatusRequest = z.infer<typeof UpdateVehicleDocumentStatusValidator>;

// ============ Driver Document Validators ============

export const CreateDriverDocumentValidator = z.object({
  driverId: z.string().uuid(),
  documentType: DriverDocumentTypeEnum,
  fileName: z.string().min(1),
  fileUrl: z.string().url(),
});
export type CreateDriverDocumentRequest = z.infer<typeof CreateDriverDocumentValidator>;

export const UpdateDriverDocumentStatusValidator = z.object({
  status: VerificationStatusEnum,
  rejectionNote: z.string().optional(),
});
export type UpdateDriverDocumentStatusRequest = z.infer<typeof UpdateDriverDocumentStatusValidator>;

// ============ Verification Filter Validator ============

export const VerificationFilterValidator = z.object({
  entityType: z.enum(['vehicle', 'driver', 'customer', 'agent', 'business_customer', 'all']).optional(),
  status: VerificationStatusEnum.optional(),
});
export type VerificationFilterRequest = z.infer<typeof VerificationFilterValidator>;

// ============ Trip Validators ============

export const CreateTripValidator = z.object({
  bookingId: z.string().uuid(),
  assignedDriverId: z.string().uuid().optional(),
  assignedVehicleId: z.string().uuid().optional(),
});
export type CreateTripRequest = z.infer<typeof CreateTripValidator>;

export const UpdateTripStatusValidator = z.object({
  status: TripStatusEnum,
});
export type UpdateTripStatusRequest = z.infer<typeof UpdateTripStatusValidator>;

// ============ Payment Validators ============

export const CreatePaymentValidator = z.object({
  bookingId: z.string().uuid(),
  amount: z.number().positive(),
  currency: z.string().default('KES'),
  paymentMethod: PaymentMethodEnum,
});
export type CreatePaymentRequest = z.infer<typeof CreatePaymentValidator>;

export const UpdatePaymentStatusValidator = z.object({
  status: z.enum(['pending', 'success', 'failed']),
  providerReference: z.string().optional(),
});
export type UpdatePaymentStatusRequest = z.infer<typeof UpdatePaymentStatusValidator>;

// ============ Profile Validators ============

export const UpdateProfileValidator = z.object({
  fullName: z.string().min(2).optional(),
  phoneNumber: z.string().optional(),
});
export type UpdateProfileRequest = z.infer<typeof UpdateProfileValidator>;

// ============ Storage Validators ============

export const GetSignedUrlValidator = z.object({
  bucket: z.string().min(1),
  path: z.string().min(1),
  expiresIn: z.number().default(3600),
});
export type GetSignedUrlRequest = z.infer<typeof GetSignedUrlValidator>;
