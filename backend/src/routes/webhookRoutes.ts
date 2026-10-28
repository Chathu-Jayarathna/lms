import { Router } from 'express';
import { webhookController } from '../controllers/webhookController.js';

export const webhookRouter = Router();

// Inbound webhook processing endpoint (verifies HMAC signatures and replay timestamps)
webhookRouter.post('/', webhookController.handleInboundWebhook);
