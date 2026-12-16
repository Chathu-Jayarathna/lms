import { Router } from 'express';
import { authenticateUser } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { searchController } from '../controllers/searchController.js';
import {
  globalSearchQuerySchema,
  searchSuggestQuerySchema,
} from '../validations/searchValidation.js';

export const searchRouter = Router();

searchRouter.get(
  '/',
  authenticateUser,
  validate({ query: globalSearchQuerySchema }),
  (req, res, next) => searchController.search(req, res, next)
);

searchRouter.get(
  '/suggest',
  authenticateUser,
  validate({ query: searchSuggestQuerySchema }),
  (req, res, next) => searchController.suggest(req, res, next)
);
