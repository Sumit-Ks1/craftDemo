import { Request, Response } from 'express';
import { paymentService } from '../services/payment.service.js';
import { CreatePaymentValidator, UpdatePaymentStatusValidator } from '../models/index.js';

export class PaymentController {
  async getAll(req: Request, res: Response) {
    const data = await paymentService.getAll();
    res.json(data);
  }

  async getById(req: Request, res: Response) {
    const { id } = req.params;
    const data = await paymentService.getById(id);
    res.json(data);
  }

  async getByBooking(req: Request, res: Response) {
    const { bookingId } = req.params;
    const data = await paymentService.getByBooking(bookingId);
    res.json(data);
  }

  async getByCompany(req: Request, res: Response) {
    const { companyId } = req.params;
    const data = await paymentService.getByCompany(companyId);
    res.json(data);
  }

  async create(req: Request, res: Response) {
    const requestData = CreatePaymentValidator.parse(req.body);
    const data = await paymentService.create(requestData);
    res.status(201).json(data);
  }

  async updateStatus(req: Request, res: Response) {
    const { id } = req.params;
    const requestData = UpdatePaymentStatusValidator.parse(req.body);
    const data = await paymentService.updateStatus(id, requestData);
    res.json(data);
  }

  async delete(req: Request, res: Response) {
    const { id } = req.params;
    await paymentService.delete(id);
    res.status(204).send();
  }
}

export const paymentController = new PaymentController();
