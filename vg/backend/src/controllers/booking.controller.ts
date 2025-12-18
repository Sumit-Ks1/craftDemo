import { Request, Response } from 'express';
import { bookingService } from '../services/booking.service.js';
import { CreateBookingValidator, UpdateBookingStatusValidator } from '../models/index.js';

export class BookingController {
  async getAll(req: Request, res: Response) {
    const data = await bookingService.getAll(req.accessToken!);
    res.json(data);
  }

  async getMyBookings(req: Request, res: Response) {
    const data = await bookingService.getByCustomer(req.user!.id, req.accessToken!);
    res.json(data);
  }

  async getById(req: Request, res: Response) {
    const { id } = req.params;
    const data = await bookingService.getById(id, req.accessToken!);
    res.json(data);
  }

  async create(req: Request, res: Response) {
    const requestData = CreateBookingValidator.parse(req.body);
    const data = await bookingService.create(req.user!.id, requestData, req.accessToken!);
    res.status(201).json(data);
  }

  async updateStatus(req: Request, res: Response) {
    const { id } = req.params;
    const requestData = UpdateBookingStatusValidator.parse(req.body);
    const data = await bookingService.updateStatus(id, requestData);
    res.json(data);
  }

  async delete(req: Request, res: Response) {
    const { id } = req.params;
    await bookingService.delete(id);
    res.status(204).send();
  }
}

export const bookingController = new BookingController();
