import { Request, Response } from 'express';
import { profileService } from '../services/profile.service.js';
import { UpdateProfileValidator } from '../models/index.js';

export class ProfileController {
  async getAll(req: Request, res: Response) {
    const data = await profileService.getAll();
    res.json(data);
  }

  async getById(req: Request, res: Response) {
    const { id } = req.params;
    const data = await profileService.getById(id);
    res.json(data);
  }

  async getMyProfile(req: Request, res: Response) {
    const data = await profileService.getById(req.user!.id);
    res.json(data);
  }

  async update(req: Request, res: Response) {
    const { id } = req.params;
    const requestData = UpdateProfileValidator.parse(req.body);
    const data = await profileService.update(id, requestData, req.accessToken!);
    res.json(data);
  }

  async updateMyProfile(req: Request, res: Response) {
    const requestData = UpdateProfileValidator.parse(req.body);
    const data = await profileService.update(req.user!.id, requestData, req.accessToken!);
    res.json(data);
  }

  async updateStatus(req: Request, res: Response) {
    const { id } = req.params;
    const { status } = req.body;
    const data = await profileService.updateStatus(id, status);
    res.json(data);
  }
}

export const profileController = new ProfileController();
