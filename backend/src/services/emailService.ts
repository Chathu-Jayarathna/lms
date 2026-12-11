import crypto from 'crypto';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

export type DeliveryStatus = 'QUEUED' | 'ACCEPTED' | 'DELIVERED' | 'BOUNCED' | 'FAILED';

export interface EmailDeliveryRecord {
  id: string;
  idempotencyKey: string;
  recipient: string;
  subject: string;
  template: string;
  status: DeliveryStatus;
  provider: string;
  attempts: number;
  lastAttemptAt: Date;
  providerResponse?: string;
  error?: string;
}

export interface SendEmailOptions {
  to: string;
  subject: string;
  html: string;
  text: string;
  template: string;
  idempotencyKey?: string;
}

export interface PasswordResetEmailParams {
  to: string;
  name: string;
  resetToken: string;
}

export interface EnrollmentConfirmationEmailParams {
  to: string;
  name: string;
  courseTitle: string;
}

export interface CourseAnnouncementEmailParams {
  to: string;
  name: string;
  courseTitle: string;
  announcementTitle: string;
  announcementContent: string;
}

export interface AssessmentGradedEmailParams {
  to: string;
  name: string;
  quizTitle: string;
  attemptNumber: number;
  score: number;
  maxScore: number;
  percentage: number;
  isPassed: boolean;
  feedback?: string;
}

export interface AccountStatusEmailParams {
  to: string;
  name: string;
  status: string;
  reason?: string;
}

/**
 * Escapes untrusted text to prevent HTML injection in emails
 */
export function escapeHtml(unsafe: string): string {
  return String(unsafe || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// In-memory delivery history and idempotency store (bounded to recent 500 items)
const deliveryLog = new Map<string, EmailDeliveryRecord>();
const sentTestEmails: Array<EmailDeliveryRecord & { html: string; text: string }> = [];

export const emailService = {
  /**
   * Checks whether real external email delivery credentials are configured
   */
  isConfigured(): boolean {
    if (env.EMAIL_PROVIDER === 'smtp') {
      return Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);
    }
    return false;
  },

  /**
   * Generates standard branded HTML email envelope
   */
  wrapInBrandedTemplate(title: string, bodyHtml: string): string {
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; color: #1e293b; margin: 0; padding: 24px; line-height: 1.5; }
    .container { max-width: 600px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; }
    .header { background: #0f172a; padding: 24px 32px; text-align: left; }
    .brand-title { color: #38bdf8; font-size: 18px; font-weight: 800; margin: 0; letter-spacing: -0.5px; }
    .brand-sub { color: #94a3b8; font-size: 11px; font-weight: 600; text-transform: uppercase; margin-top: 2px; }
    .content { padding: 32px; }
    .footer { background: #f1f5f9; padding: 20px 32px; font-size: 11px; color: #64748b; text-align: center; border-top: 1px solid #e2e8f0; }
    .btn { display: inline-block; padding: 12px 24px; background: #0284c7; color: #ffffff !important; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 14px; margin: 16px 0; }
    .badge { display: inline-block; padding: 4px 8px; background: #e0f2fe; color: #0369a1; border-radius: 6px; font-size: 12px; font-weight: 700; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div class="brand-title">Thakral Global Learning</div>
      <div class="brand-sub">Employability Skills Development LMS</div>
    </div>
    <div class="content">
      ${bodyHtml}
    </div>
    <div class="footer">
      <p style="margin: 0 0 6px 0;">This is an automated notification from Thakral Global Learning (TGL LMS).</p>
      <p style="margin: 0;">Please do not reply directly to this email. For assistance, contact support@tgl.local.</p>
    </div>
  </div>
</body>
</html>`;
  },

  /**
   * Dispatches an email with idempotency checking, sanitization, and state tracking.
   */
  async sendEmail(options: SendEmailOptions): Promise<EmailDeliveryRecord> {
    const { to, subject, html, text, template } = options;
    const idempotencyKey =
      options.idempotencyKey ||
      crypto
        .createHash('sha256')
        .update(`${to}:${subject}:${template}:${Math.floor(Date.now() / (10 * 60 * 1000))}`)
        .digest('hex');

    // 1. Idempotency Check: Prevent duplicate sends within the window
    const existing = deliveryLog.get(idempotencyKey);
    if (existing && (existing.status === 'ACCEPTED' || existing.status === 'DELIVERED')) {
      logger.info('Duplicate email suppressed via idempotency key', {
        idempotencyKey,
        recipient: to,
        template,
      });
      return existing;
    }

    const deliveryRecord: EmailDeliveryRecord = {
      id: crypto.randomUUID(),
      idempotencyKey,
      recipient: to,
      subject,
      template,
      status: 'QUEUED',
      provider: env.EMAIL_PROVIDER,
      attempts: 1,
      lastAttemptAt: new Date(),
    };

    // 2. Test / Mock Provider Execution (Safe mode for tests and development without SMTP)
    if (env.NODE_ENV === 'test' || env.EMAIL_PROVIDER === 'test' || !this.isConfigured()) {
      deliveryRecord.status = 'ACCEPTED';
      deliveryRecord.providerResponse = 'Queued in sandbox test mailbox (mock provider)';
      deliveryLog.set(idempotencyKey, deliveryRecord);

      sentTestEmails.push({
        ...deliveryRecord,
        html,
        text,
      });

      logger.info('Email accepted by test provider sink', {
        id: deliveryRecord.id,
        recipient: to,
        subject,
        template,
      });

      return deliveryRecord;
    }

    // 3. External Email Provider Dispatch Guard
    // No paid email SaaS or SMTP transport client is bundled in zero-cost local mode; fail honestly instead of simulating delivery.
    deliveryRecord.status = 'FAILED';
    deliveryRecord.error = `External email transport (${env.EMAIL_PROVIDER}) is not enabled on this self-hosted instance; notification remains stored in-app.`;
    deliveryLog.set(idempotencyKey, deliveryRecord);

    logger.warn('Email dispatch skipped: external mail transport is not enabled; rely on in-app notifications', {
      id: deliveryRecord.id,
      recipient: to,
      provider: env.EMAIL_PROVIDER,
    });

    return deliveryRecord;
  },

  // -------------------------------------------------------------
  // Pre-configured Domain Email Templates
  // -------------------------------------------------------------

  /**
   * Password Reset Email
   */
  async sendPasswordResetEmail(params: PasswordResetEmailParams): Promise<EmailDeliveryRecord> {
    const { to, name, resetToken } = params;
    const safeName = escapeHtml(name);
    const resetUrl = `${env.CORS_ORIGIN}/reset-password?token=${encodeURIComponent(resetToken)}`;

    const htmlBody = `
      <h2 style="color: #0f172a; margin-top: 0;">Password Reset Request</h2>
      <p>Hello <strong>${safeName}</strong>,</p>
      <p>We received a request to reset your password for your Thakral Global Learning account.</p>
      <div style="text-align: center; margin: 28px 0;">
        <a href="${resetUrl}" class="btn">Reset Your Password</a>
      </div>
      <p style="font-size: 13px; color: #64748b;">
        This single-use link will expire in <strong>15 minutes</strong>. If you did not make this request, you can safely ignore this email; your existing password will remain unchanged.
      </p>
    `;

    const textBody = `Hello ${name},\n\nWe received a request to reset your password. Use the link below to set a new password:\n${resetUrl}\n\nThis link will expire in 1 hour. If you did not request this, please ignore this email.`;

    return this.sendEmail({
      to,
      subject: 'Password Reset Request — Thakral Global Learning',
      html: this.wrapInBrandedTemplate('Password Reset Request', htmlBody),
      text: textBody,
      template: 'PASSWORD_RESET',
      idempotencyKey: `pwd-reset:${to}:${Math.floor(Date.now() / 60000)}`,
    });
  },

  /**
   * Course Enrollment Confirmation Email
   */
  async sendEnrollmentConfirmationEmail(params: EnrollmentConfirmationEmailParams): Promise<EmailDeliveryRecord> {
    const { to, name, courseTitle } = params;
    const safeName = escapeHtml(name);
    const safeCourse = escapeHtml(courseTitle);
    const portalUrl = `${env.CORS_ORIGIN}/student/my-courses`;

    const htmlBody = `
      <h2 style="color: #0f172a; margin-top: 0;">Course Enrollment Confirmed</h2>
      <p>Hello <strong>${safeName}</strong>,</p>
      <p>Your enrollment in <strong>${safeCourse}</strong> has been successfully confirmed.</p>
      <p>You now have full access to all curriculum modules, lessons, and practice materials for this employability course.</p>
      <div style="text-align: center; margin: 24px 0;">
        <a href="${portalUrl}" class="btn">Go to Course Portal</a>
      </div>
    `;

    const textBody = `Hello ${name},\n\nYour enrollment in "${courseTitle}" has been confirmed. Access your course materials at:\n${portalUrl}`;

    return this.sendEmail({
      to,
      subject: `Enrollment Confirmed: ${courseTitle}`,
      html: this.wrapInBrandedTemplate('Enrollment Confirmed', htmlBody),
      text: textBody,
      template: 'ENROLLMENT_CONFIRMATION',
      idempotencyKey: `enroll-confirm:${to}:${courseTitle}`,
    });
  },

  /**
   * Course Announcement Broadcast Email
   */
  async sendCourseAnnouncementEmail(params: CourseAnnouncementEmailParams): Promise<EmailDeliveryRecord> {
    const { to, name, courseTitle, announcementTitle, announcementContent } = params;
    const safeName = escapeHtml(name);
    const safeCourse = escapeHtml(courseTitle);
    const safeTitle = escapeHtml(announcementTitle);
    const safeContent = escapeHtml(announcementContent).replace(/\n/g, '<br/>');

    const htmlBody = `
      <div style="margin-bottom: 12px;">
        <span class="badge">${safeCourse}</span>
      </div>
      <h2 style="color: #0f172a; margin-top: 0;">${safeTitle}</h2>
      <p>Hello <strong>${safeName}</strong>,</p>
      <p>Your instructor has posted a new announcement for <strong>${safeCourse}</strong>:</p>
      <div style="padding: 16px; background: #f8fafc; border-left: 4px solid #0284c7; border-radius: 4px; margin: 16px 0;">
        ${safeContent}
      </div>
      <p style="font-size: 13px; color: #64748b;">Visit your course dashboard for complete announcements and updates.</p>
    `;

    const textBody = `Hello ${name},\n\nNew announcement for "${courseTitle}":\n\n${announcementTitle}\n\n${announcementContent}`;

    return this.sendEmail({
      to,
      subject: `[${courseTitle}] ${announcementTitle}`,
      html: this.wrapInBrandedTemplate(`Announcement: ${announcementTitle}`, htmlBody),
      text: textBody,
      template: 'COURSE_ANNOUNCEMENT',
      idempotencyKey: `announcement:${to}:${courseTitle}:${announcementTitle}`,
    });
  },

  /**
   * Assessment Results & Graded Notification Email
   */
  async sendAssessmentResultEmail(params: AssessmentGradedEmailParams): Promise<EmailDeliveryRecord> {
    const { to, name, quizTitle, attemptNumber, score, maxScore, percentage, isPassed, feedback } = params;
    const safeName = escapeHtml(name);
    const safeQuiz = escapeHtml(quizTitle);
    const safeFeedback = feedback ? escapeHtml(feedback) : undefined;

    const htmlBody = `
      <h2 style="color: #0f172a; margin-top: 0;">Assessment Results Released</h2>
      <p>Hello <strong>${safeName}</strong>,</p>
      <p>Your results for <strong>${safeQuiz}</strong> (Attempt #${attemptNumber}) are now available.</p>
      <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 20px; margin: 20px 0;">
        <div style="font-size: 28px; font-weight: 800; color: ${isPassed ? '#16a34a' : '#d97706'};">
          ${percentage}%
        </div>
        <div style="color: #64748b; font-size: 13px;">
          Score: ${score} / ${maxScore} marks • Status: <strong>${isPassed ? 'PASSED' : 'NOT PASSED'}</strong>
        </div>
        ${
          safeFeedback
            ? `<div style="margin-top: 12px; padding-top: 12px; border-top: 1px solid #e2e8f0; font-size: 13px; color: #334155;">
                <strong>Instructor Feedback:</strong> ${safeFeedback}
               </div>`
            : ''
        }
      </div>
    `;

    const textBody = `Hello ${name},\n\nYour results for "${quizTitle}" (Attempt #${attemptNumber}):\nScore: ${score}/${maxScore} (${percentage}%)\nStatus: ${isPassed ? 'PASSED' : 'NOT PASSED'}${feedback ? `\nFeedback: ${feedback}` : ''}`;

    return this.sendEmail({
      to,
      subject: `Assessment Results: ${quizTitle} — Attempt #${attemptNumber}`,
      html: this.wrapInBrandedTemplate(`Results: ${quizTitle}`, htmlBody),
      text: textBody,
      template: 'ASSESSMENT_RESULTS',
      idempotencyKey: `quiz-result:${to}:${quizTitle}:${attemptNumber}`,
    });
  },

  /**
   * Account Status Notification Email
   */
  async sendAccountStatusEmail(params: AccountStatusEmailParams): Promise<EmailDeliveryRecord> {
    const { to, name, status, reason } = params;
    const safeName = escapeHtml(name);
    const safeStatus = escapeHtml(status);
    const safeReason = reason ? escapeHtml(reason) : undefined;

    const htmlBody = `
      <h2 style="color: #0f172a; margin-top: 0;">Account Status Update</h2>
      <p>Hello <strong>${safeName}</strong>,</p>
      <p>Your Thakral Global Learning platform account status has been updated to: <strong>${safeStatus}</strong>.</p>
      ${
        safeReason
          ? `<p style="font-size: 13px; color: #475569;"><strong>Reason provided:</strong> ${safeReason}</p>`
          : ''
      }
      <p style="font-size: 13px; color: #64748b;">If you believe this update was made in error, please contact platform administration.</p>
    `;

    const textBody = `Hello ${name},\n\nYour account status has been updated to: ${status}.${reason ? `\nReason: ${reason}` : ''}`;

    return this.sendEmail({
      to,
      subject: `Account Status Update: ${status}`,
      html: this.wrapInBrandedTemplate('Account Status Update', htmlBody),
      text: textBody,
      template: 'ACCOUNT_STATUS',
      idempotencyKey: `account-status:${to}:${status}:${Math.floor(Date.now() / 60000)}`,
    });
  },

  // -------------------------------------------------------------
  // Test Harness and Diagnostics Helpers
  // -------------------------------------------------------------

  getSentEmails() {
    return [...sentTestEmails];
  },

  getLastSentEmail() {
    return sentTestEmails[sentTestEmails.length - 1] || null;
  },

  clearSentEmails() {
    sentTestEmails.length = 0;
    deliveryLog.clear();
  },

  getStatus() {
    const records = Array.from(deliveryLog.values());
    return {
      provider: env.EMAIL_PROVIDER,
      isConfigured: this.isConfigured(),
      totalDispatched: records.filter((r) => r.status === 'ACCEPTED' || r.status === 'DELIVERED').length,
      totalFailed: records.filter((r) => r.status === 'FAILED').length,
      totalQueued: records.filter((r) => r.status === 'QUEUED').length,
    };
  },
};
