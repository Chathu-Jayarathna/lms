import { Request, Response, NextFunction } from 'express';
import { ApiResponse } from '../utils/apiResponse.js';
import { searchService } from '../services/searchService.js';
import { SearchEntityType } from '../validations/searchValidation.js';

export const searchController = {
  async search(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user!;
      const q = String(req.query.q || '').trim();
      const type = ((req.query.type as SearchEntityType) || 'ALL');
      const limit = Number(req.query.limit) || 24;
      const ai = Boolean(req.query.ai);

      const data = await searchService.executeSearch(
        { id: user.id, role: user.role },
        { q, type, limit, ai }
      );

      ApiResponse.success(res, data);
    } catch (err) {
      next(err);
    }
  },

  async suggest(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user!;
      const q = String(req.query.q || '').trim();
      const limit = Number(req.query.limit) || 8;

      const data = await searchService.suggest(
        { id: user.id, role: user.role },
        { q, limit }
      );

      ApiResponse.success(res, data);
    } catch (err) {
      next(err);
    }
  },
};
