import { config } from '../config/index.js';
import { supabaseAdmin } from './supabase.service.js';

export class OtpService {
  async sendOtp(userId: string, phoneNumber: string) {
    // Validate phone number format
    const formattedPhone = phoneNumber.startsWith('+')
      ? phoneNumber
      : `+254${phoneNumber.replace(/^0/, '')}`;

    // Generate 6-digit OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString(); // 10 minutes

    // Check Twilio configuration
    if (!config.twilio.accountSid || !config.twilio.authToken || !config.twilio.messagingServiceSid) {
      throw new Error('SMS service not configured');
    }

    // Send SMS via Twilio
    const twilioUrl = `https://api.twilio.com/2010-04-01/Accounts/${config.twilio.accountSid}/Messages.json`;
    const credentials = Buffer.from(
      `${config.twilio.accountSid}:${config.twilio.authToken}`
    ).toString('base64');

    const formData = new URLSearchParams();
    formData.append('To', formattedPhone);
    formData.append('MessagingServiceSid', config.twilio.messagingServiceSid);
    formData.append(
      'Body',
      `Your VG Global Logistics verification code is: ${otp}. This code expires in 10 minutes.`
    );

    const twilioResponse = await fetch(twilioUrl, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${credentials}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: formData.toString(),
    });

    const twilioData = await twilioResponse.json();

    if (!twilioResponse.ok) {
      throw new Error(twilioData.message || 'Failed to send SMS');
    }

    // Store OTP in database
    const { error: dbError } = await supabaseAdmin.from('phone_verifications').upsert(
      {
        user_id: userId,
        phone_number: formattedPhone,
        otp_code: otp,
        otp_expires_at: expiresAt,
        verified: false,
      },
      { onConflict: 'user_id' }
    );

    if (dbError) {
      throw new Error('Failed to store verification code');
    }

    return { success: true, message: 'OTP sent successfully' };
  }

  async verifyOtp(userId: string, otpCode: string) {
    // Get verification record
    const { data: verification, error: fetchError } = await supabaseAdmin
      .from('phone_verifications')
      .select('*')
      .eq('user_id', userId)
      .single();

    if (fetchError || !verification) {
      throw new Error('No verification request found');
    }

    // Check if already verified
    if (verification.verified) {
      return { success: true, message: 'Phone already verified' };
    }

    // Check if OTP expired
    if (new Date(verification.otp_expires_at) < new Date()) {
      throw new Error('Verification code has expired. Please request a new one.');
    }

    // Verify OTP
    if (verification.otp_code !== otpCode) {
      throw new Error('Invalid verification code');
    }

    // Mark as verified
    const { error: updateError } = await supabaseAdmin
      .from('phone_verifications')
      .update({ verified: true })
      .eq('user_id', userId);

    if (updateError) {
      throw new Error('Failed to update verification status');
    }

    // Update profile
    const { error: profileError } = await supabaseAdmin
      .from('profiles')
      .update({
        phone_verified: true,
        phone_number: verification.phone_number,
      })
      .eq('id', userId);

    if (profileError) {
      console.error('Failed to update profile:', profileError);
    }

    return { success: true, message: 'Phone verified successfully' };
  }
}

export const otpService = new OtpService();
