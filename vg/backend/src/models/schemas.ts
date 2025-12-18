import { z } from 'zod';

// ============ Enums ============
export const UserRoleEnum = z.enum(['admin', 'customer', 'agent', 'business_customer']);
export type UserRole = z.infer<typeof UserRoleEnum>;

export const UserStatusEnum = z.enum(['pending_verification', 'active', 'disabled']);
export type UserStatus = z.infer<typeof UserStatusEnum>;

export const CompanyTypeEnum = z.enum(['customer', 'agent', 'internal', 'business_customer']);
export type CompanyType = z.infer<typeof CompanyTypeEnum>;

export const DriverStatusEnum = z.enum(['pending_verification', 'approved', 'rejected']);
export type DriverStatus = z.infer<typeof DriverStatusEnum>;

export const VehicleStatusEnum = z.enum(['pending_verification', 'approved', 'rejected']);
export type VehicleStatus = z.infer<typeof VehicleStatusEnum>;

export const VehicleTypeEnum = z.enum(['bike', 'van', 'truck', 'trailer']);
export type VehicleType = z.infer<typeof VehicleTypeEnum>;

export const OwnershipTypeEnum = z.enum(['vg_owned', 'contracted']);
export type OwnershipType = z.infer<typeof OwnershipTypeEnum>;

export const BookingStatusEnum = z.enum([
  'pending_review',
  'rejected',
  'approved',
  'assigned',
  'in_progress',
  'completed',
  'cancelled',
]);
export type BookingStatus = z.infer<typeof BookingStatusEnum>;

export const PaymentMethodEnum = z.enum(['cash', 'mpesa', 'credit']);
export type PaymentMethod = z.infer<typeof PaymentMethodEnum>;

export const PaymentStatusEnum = z.enum(['pending', 'success', 'failed']);
export type PaymentStatus = z.infer<typeof PaymentStatusEnum>;

export const TripStatusEnum = z.enum([
  'assigned',
  'driver_enroute_pickup',
  'at_pickup',
  'in_transit',
  'at_dropoff',
  'completed',
  'cancelled',
]);
export type TripStatus = z.infer<typeof TripStatusEnum>;

export const VerificationEntityTypeEnum = z.enum([
  'vehicle',
  'driver',
  'customer',
  'agent',
  'business_customer',
]);
export type VerificationEntityType = z.infer<typeof VerificationEntityTypeEnum>;

export const VerificationStatusEnum = z.enum(['pending', 'approved', 'rejected']);
export type VerificationStatus = z.infer<typeof VerificationStatusEnum>;

// ============ Schemas ============

// Profile
export const ProfileSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  full_name: z.string().nullable(),
  company_id: z.string().uuid().nullable(),
  status: UserStatusEnum,
  phone_number: z.string().nullable().optional(),
  phone_verified: z.boolean().nullable().optional(),
  created_at: z.string(),
  updated_at: z.string(),
});
export type Profile = z.infer<typeof ProfileSchema>;

// Company
export const CompanySchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  type: CompanyTypeEnum,
  created_at: z.string(),
});
export type Company = z.infer<typeof CompanySchema>;

// User Role
export const UserRoleRecordSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  role: UserRoleEnum,
});
export type UserRoleRecord = z.infer<typeof UserRoleRecordSchema>;

// Driver
export const DriverSchema = z.object({
  id: z.string().uuid(),
  full_name: z.string(),
  phone: z.string().nullable(),
  status: DriverStatusEnum,
  company_id: z.string().uuid().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});
export type Driver = z.infer<typeof DriverSchema>;

// Vehicle
export const VehicleSchema = z.object({
  id: z.string().uuid(),
  plate_number: z.string(),
  make: z.string().nullable(),
  model: z.string().nullable(),
  year: z.number().nullable(),
  type: VehicleTypeEnum,
  ownership_type: OwnershipTypeEnum,
  status: VehicleStatusEnum,
  company_id: z.string().uuid().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});
export type Vehicle = z.infer<typeof VehicleSchema>;

// Booking
export const BookingSchema = z.object({
  id: z.string().uuid(),
  customer_id: z.string().uuid(),
  company_id: z.string().uuid().nullable(),
  created_by_user_id: z.string().uuid(),
  pickup_address: z.string(),
  pickup_lat: z.number().nullable(),
  pickup_lng: z.number().nullable(),
  dropoff_address: z.string(),
  dropoff_lat: z.number().nullable(),
  dropoff_lng: z.number().nullable(),
  cargo_description: z.string().nullable(),
  vehicle_type: VehicleTypeEnum,
  status: BookingStatusEnum,
  payment_method: PaymentMethodEnum,
  quoted_price: z.number().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});
export type Booking = z.infer<typeof BookingSchema>;

// Trip
export const TripSchema = z.object({
  id: z.string().uuid(),
  booking_id: z.string().uuid(),
  assigned_driver_id: z.string().uuid().nullable(),
  assigned_vehicle_id: z.string().uuid().nullable(),
  status: TripStatusEnum,
  started_at: z.string().nullable(),
  completed_at: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});
export type Trip = z.infer<typeof TripSchema>;

// Payment
export const PaymentSchema = z.object({
  id: z.string().uuid(),
  booking_id: z.string().uuid(),
  company_id: z.string().uuid().nullable(),
  amount: z.number(),
  currency: z.string(),
  payment_method: PaymentMethodEnum,
  status: PaymentStatusEnum,
  provider_reference: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});
export type Payment = z.infer<typeof PaymentSchema>;

// Verification Request
export const VerificationRequestSchema = z.object({
  id: z.string().uuid(),
  entity_type: VerificationEntityTypeEnum,
  entity_id: z.string().uuid(),
  status: VerificationStatusEnum,
  notes: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});
export type VerificationRequest = z.infer<typeof VerificationRequestSchema>;

// Document
export const DocumentSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid().nullable(),
  entity_type: VerificationEntityTypeEnum,
  entity_id: z.string().uuid(),
  document_type: z.string(),
  document_category: z.string().nullable().optional(),
  file_name: z.string(),
  file_url: z.string(),
  status: VerificationStatusEnum,
  created_at: z.string(),
  updated_at: z.string(),
});
export type Document = z.infer<typeof DocumentSchema>;

// Phone Verification
export const PhoneVerificationSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  phone_number: z.string(),
  otp_code: z.string().nullable().optional(),
  otp_expires_at: z.string().nullable().optional(),
  verified: z.boolean().nullable(),
  created_at: z.string().nullable(),
  updated_at: z.string().nullable(),
});
export type PhoneVerification = z.infer<typeof PhoneVerificationSchema>;
