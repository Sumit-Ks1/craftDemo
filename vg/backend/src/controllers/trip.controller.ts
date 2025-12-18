import { Request, Response } from 'express';
import { tripService } from '../services/trip.service.js';
import { CreateTripValidator, UpdateTripStatusValidator } from '../models/index.js';

export class TripController {
  async getAll(req: Request, res: Response) {
    const data = await tripService.getAll();
    res.json(data);
  }

  async getById(req: Request, res: Response) {
    const { id } = req.params;
    const data = await tripService.getById(id);
    res.json(data);
  }

  async getByBooking(req: Request, res: Response) {
    const { bookingId } = req.params;
    const data = await tripService.getByBooking(bookingId);
    res.json(data);
  }

  async getByDriver(req: Request, res: Response) {
    const { driverId } = req.params;
    const data = await tripService.getByDriver(driverId);
    res.json(data);
  }

  async create(req: Request, res: Response) {
    const requestData = CreateTripValidator.parse(req.body);
    const data = await tripService.create(requestData);
    res.status(201).json(data);
  }

  async updateStatus(req: Request, res: Response) {
    const { id } = req.params;
    const requestData = UpdateTripStatusValidator.parse(req.body);
    const data = await tripService.updateStatus(id, requestData);
    res.json(data);
  }

  async assignDriver(req: Request, res: Response) {
    const { id } = req.params;
    const { driverId, vehicleId } = req.body;
    const data = await tripService.assignDriver(id, driverId, vehicleId);
    res.json(data);
  }

  async delete(req: Request, res: Response) {
    const { id } = req.params;
    await tripService.delete(id);
    res.status(204).send();
  }
}

export const tripController = new TripController();
