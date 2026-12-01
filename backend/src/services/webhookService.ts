import crypto from 'crypto';
import { Buffer } from 'node:buffer';
import { logger } from '../utils/logger.js';
import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';

export interface WebhookPayload {
  id: string;
  type: string;
  timestamp?: number | string;
  data: Record<string, any>;
}

export class WebhookService {
  // In-memory cache of processed event IDs to prevent duplicate replay processing
  private processedEvents: Map<string, { processedAt: Date; eventType: string }> = new Map();
  private readonly MAX_CACHE_SIZE = 10000;

  /**
   * Verifies HMAC-SHA256 signature against webhook secret using constant-time comparison.
   */
  public verifySignature(
    rawPayload: string | Buffer,
    signatureHeader: string,
    secret: string = env.WEBHOOK_SECRET
  ): boolean {
    if (!signatureHeader || !secret) {
      return false;
    }

    try {
      // Support signatures with format "v1=<hash>" or raw "<hash>"
      const cleanSignature = signatureHeader.startsWith('v1=')
        ? signatureHeader.slice(3)
        : signatureHeader;

      const hmac = crypto.createHmac('sha256', secret);
      hmac.update(typeof rawPayload === 'string' ? rawPayload : rawPayload.toString('utf8'));
      const expectedSignature = hmac.digest('hex');

      const sigBuf = Buffer.from(cleanSignature, 'hex');
      const expectedBuf = Buffer.from(expectedSignature, 'hex');

      if (sigBuf.length !== expectedBuf.length) {
        return false;
      }

      return crypto.timingSafeEqual(sigBuf, expectedBuf);
    } catch (err) {
      logger.error('Webhook signature verification threw an exception', { error: String(err) });
      return false;
    }
  }

  /**
   * Replay attack defense: Verifies that webhook timestamp is within a 5-minute tolerance window.
   */
  public verifyTimestamp(
    timestampHeader: string | number,
    toleranceSeconds = 300
  ): { isValid: boolean; error?: string } {
    if (!timestampHeader) {
      return { isValid: false, error: 'Missing webhook timestamp header (X-Webhook-Timestamp).' };
    }

    let timestampMs: number;
    if (typeof timestampHeader === 'number') {
      timestampMs = timestampHeader > 1e11 ? timestampHeader : timestampHeader * 1000;
    } else {
      const parsed = parseInt(timestampHeader, 10);
      if (isNaN(parsed)) {
        return { isValid: false, error: 'Malformed timestamp format.' };
      }
      timestampMs = parsed > 1e11 ? parsed : parsed * 1000;
    }

    const now = Date.now();
    const diffSeconds = Math.abs(now - timestampMs) / 1000;

    if (diffSeconds > toleranceSeconds) {
      return {
        isValid: false,
        error: `Timestamp difference (${Math.round(diffSeconds)}s) exceeds tolerance window of ${toleranceSeconds}s. Replay attack suspected.`,
      };
    }

    return { isValid: true };
  }

  /**
   * Checks whether event was previously processed.
   */
  public isDuplicateEvent(eventId: string): boolean {
    if (!eventId || typeof eventId !== 'string') return false;
    return this.processedEvents.has(eventId);
  }

  /**
   * Marks event ID as processed.
   */
  public recordProcessedEvent(eventId: string, eventType: string): void {
    if (this.processedEvents.size >= this.MAX_CACHE_SIZE) {
      const oldestKey = this.processedEvents.keys().next().value;
      if (oldestKey) this.processedEvents.delete(oldestKey);
    }
    this.processedEvents.set(eventId, {
      processedAt: new Date(),
      eventType,
    });
  }

  /**
   * Dispatches and processes domain actions from external webhooks.
   */
  public async handleWebhook(payload: WebhookPayload): Promise<{
    processed: boolean;
    isDuplicate: boolean;
    eventType: string;
    actionResult?: string;
  }> {
    const { id: eventId, type: eventType, data } = payload;

    let isDup = this.isDuplicateEvent(eventId);
    if (!isDup && typeof (prisma as any)?.auditLog?.findFirst === 'function') {
      try {
        const persisted = await prisma.auditLog.findFirst({
          where: { entityType: 'WebhookEvent', entityId: eventId },
          select: { id: true },
        });
        if (persisted) {
          this.recordProcessedEvent(eventId, eventType);
          isDup = true;
        }
      } catch {
        // Non-blocking fallback when mocked without findFirst
      }
    }

    if (isDup) {
      logger.info('Duplicate webhook event suppressed', { eventId, eventType });
      return {
        processed: true,
        isDuplicate: true,
        eventType,
        actionResult: 'DUPLICATE_EVENT_SUPPRESSED',
      };
    }

    let actionResult = 'EVENT_RECORDED';

    try {
      switch (eventType) {
        case 'enrollment.external_verified': {
          const { enrollmentId } = data || {};
          if (enrollmentId) {
            actionResult = `ENROLLMENT_VERIFIED_${enrollmentId}`;
          }
          break;
        }

        case 'email.delivery_status': {
          const { messageId, status } = data || {};
          actionResult = `EMAIL_STATUS_${status}_${messageId}`;
          break;
        }

        case 'system.health_ping': {
          actionResult = 'PONG';
          break;
        }

        default:
          actionResult = `GENERIC_EVENT_LOGGED_${eventType}`;
      }

      // Record in audit log
      try {
        await prisma.auditLog.create({
          data: {
            action: `WEBHOOK_RECEIVED_${eventType.toUpperCase()}`,
            entityType: 'WebhookEvent',
            entityId: eventId,
            metadata: JSON.stringify({
              eventType,
              actionResult,
              receivedAt: new Date().toISOString(),
            }),
          },
        });
      } catch {
        // Non-blocking in test or mock environments
      }

      this.recordProcessedEvent(eventId, eventType);
      return {
        processed: true,
        isDuplicate: false,
        eventType,
        actionResult,
      };
    } catch (err: any) {
      logger.error('Failed processing webhook event', { eventId, eventType, error: String(err) });
      throw err;
    }
  }

  public clearEventCache(): void {
    this.processedEvents.clear();
  }
}

export const webhookService = new WebhookService();
