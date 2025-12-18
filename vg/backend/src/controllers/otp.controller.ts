import { Request, Response } from 'express';
import { otpService } from '../services/otp.service.js';
import { SendOtpValidator, VerifyOtpValidator } from '../models/index.js';

export class OtpController {
  async sendOtp(req: Request, res: Response) {
    const { phoneNumber } = SendOtpValidator.parse(req.body);
    const result = await otpService.sendOtp(req.user!.id, phoneNumber);
    res.json(result);
  }

  async verifyOtp(req: Request, res: Response) {
    const { otpCode } = VerifyOtpValidator.parse(req.body);
    const result = await otpService.verifyOtp(req.user!.id, otpCode);
    res.json(result);
  }
}

export const otpController = new OtpController();
