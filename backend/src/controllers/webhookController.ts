import { Request, Response, NextFunction } from 'express';
import { webhookService } from '../services/webhookService.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';

export const webhookController = {
  async handleInboundWebhook(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const signatureHeader =
        (req.headers['x-webhook-signature'] as string) ||
        (req.headers['x-hub-signature-256'] as string);

      if (!signatureHeader) {
        throw ApiError.unauthorized('Missing required webhook signature header (X-Webhook-Signature).');
      }

      // Replay attack defense
      const timestampHeader =
        (req.headers['x-webhook-timestamp'] as string) ||
        (req.headers['x-timestamp'] as string);

      if (timestampHeader) {
        const timeCheck = webhookService.verifyTimestamp(timestampHeader);
        if (!timeCheck.isValid) {
          throw ApiError.badRequest(timeCheck.error || 'Webhook timestamp validation failed.', 'REPLAY_DETECTED');
        }
      }

      // Verify HMAC-SHA256 signature
      const rawBody = (req as any).rawBody || JSON.stringify(req.body);
      const isSignatureValid = webhookService.verifySignature(rawBody, signatureHeader);

      if (!isSignatureValid) {
        throw ApiError.unauthorized('Invalid webhook signature. Request rejected.', 'INVALID_SIGNATURE');
      }

      const payload = req.body;
      if (!payload || !payload.id || !payload.type) {
        throw ApiError.badRequest('Malformed webhook payload: missing event "id" or "type".');
      }

      const result = await webhookService.handleWebhook(payload);

      ApiResponse.success(
        res,
        result,
        result.isDuplicate ? 'Webhook event previously processed' : 'Webhook event processed successfully',
        200
      );
    } catch (err) {
      next(err);
    }
  },
};
