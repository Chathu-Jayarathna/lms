import type React from 'react';
import { ApiClientError } from '../types/api';
import { Course } from '../types/lms';

/**
 * Extracts an array payload from standardized TGL LMS backend responses.
 * Supports direct arrays, paginated `{ items, pagination }`, resource-keyed envelopes
 * (`{ courses }`, `{ enrollments }`, `{ programmes }`), and nested `{ data: ... }`.
 */
export function extractApiList<T = any>(
  response: unknown,
  preferredKeys: string[] = ['items', 'courses', 'enrollments', 'programmes', 'quizzes', 'users']
): T[] {
  if (Array.isArray(response)) {
    return response as T[];
  }
  if (!response || typeof response !== 'object') {
    return [];
  }

  const record = response as Record<string, unknown>;
  for (const key of preferredKeys) {
    if (Array.isArray(record[key])) {
      return record[key] as T[];
    }
  }

  if (record.data !== undefined) {
    if (Array.isArray(record.data)) {
      return record.data as T[];
    }
    if (record.data && typeof record.data === 'object') {
      const nested = record.data as Record<string, unknown>;
      for (const key of preferredKeys) {
        if (Array.isArray(nested[key])) {
          return nested[key] as T[];
        }
      }
    }
  }

  return [];
}

/**
 * Normalizes single-course API responses (`{ course }`, `{ data: { course } }`, `{ data }`, or direct Course).
 * Promotes nested `enrollment` state consistently so callers never see stale/undefined fields.
 */
export function normalizeCourseDetailPayload(response: any): Course {
  const unwrapped =
    response?.course ||
    response?.data?.course ||
    response?.data ||
    response;

  const siblingEnrollment =
    unwrapped?.enrollment ||
    response?.enrollment ||
    response?.data?.enrollment;

  const isEnrolled = Boolean(
    unwrapped?.isEnrolled ||
      siblingEnrollment?.isEnrolled ||
      (siblingEnrollment?.status && siblingEnrollment.status !== 'DROPPED')
  );

  const hasContentAccess = Boolean(
    siblingEnrollment?.hasContentAccess ?? isEnrolled
  );

  const isReadOnlyArchive = Boolean(
    unwrapped?.isReadOnlyArchive ||
      siblingEnrollment?.isReadOnlyArchive ||
      unwrapped?.publicationStatus === 'ARCHIVED'
  );

  const modules = Array.isArray(unwrapped?.modules) ? unwrapped.modules : [];
  const computedLessons = modules.reduce(
    (sum: number, m: any) => sum + (Array.isArray(m?.lessons) ? m.lessons.length : 0),
    0
  );

  return {
    ...unwrapped,
    modules,
    isEnrolled,
    isReadOnlyArchive,
    totalLessons:
      unwrapped?.totalLessons ??
      siblingEnrollment?.totalLessonsCount ??
      computedLessons,
    enrollment: {
      ...(siblingEnrollment || {}),
      isEnrolled,
      hasContentAccess,
      isReadOnlyArchive,
      progressPercentage: siblingEnrollment?.progressPercentage ?? 0,
      completedLessonsCount: siblingEnrollment?.completedLessonsCount ?? 0,
      totalLessonsCount:
        siblingEnrollment?.totalLessonsCount ?? computedLessons,
    },
  } as Course;
}

/**
 * Formats an API/runtime error into a clear message plus diagnostic code/status details.
 */
export function formatApiErrorDiagnostic(
  err: unknown,
  fallbackMessage: string
): { message: string; diagnostic?: string; statusCode?: number; code?: string } {
  if (err instanceof ApiClientError) {
    return {
      message: err.message || fallbackMessage,
      diagnostic: `HTTP ${err.statusCode} · ${err.code}`,
      statusCode: err.statusCode,
      code: err.code,
    };
  }
  if (err instanceof Error) {
    return { message: err.message || fallbackMessage };
  }
  return { message: fallbackMessage };
}

/**
 * Returns accessible link-style props so course card headers respond cleanly to mouse and keyboard
 * without nesting interactive button controls inside interactive elements.
 */
export function makeKeyboardClickableProps(onActivate: () => void, label?: string) {
  return {
    role: 'link' as const,
    tabIndex: 0,
    ...(label ? { 'aria-label': label } : {}),
    onClick: onActivate,
    onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onActivate();
      }
    },
  };
}

/**
 * Splits trailing Suggested Follow-up Questions out of persisted AI assistant prose turns.
 */
export function extractFollowUpQuestionsFromText(rawText: string): {
  displayText: string;
  followUps: string[];
} {
  if (!rawText) return { displayText: '', followUps: [] };
  const markerRegex =
    /(?:###?\s*)?(?:Suggested\s+)?(?:Follow-?up\s+(?:Questions?|Inquiries?|Topics?)|Next\s+Steps?):?/i;
  const match = rawText.match(markerRegex);
  if (!match || match.index === undefined) {
    return { displayText: rawText, followUps: [] };
  }

  const displayText = rawText.slice(0, match.index).trim();
  const block = rawText.slice(match.index + match[0].length);
  const followUps: string[] = [];

  for (const line of block.split('\n')) {
    const itemMatch = line.trim().match(/^(?:[-*•]|\d+[.)])\s*(.+)$/);
    if (itemMatch && itemMatch[1]) {
      const cleaned = itemMatch[1].trim().replace(/^["']|["']$/g, '');
      if (cleaned.length > 5 && !cleaned.toLowerCase().startsWith('suggested')) {
        followUps.push(cleaned);
      }
    }
  }

  return { displayText: displayText || rawText, followUps: followUps.slice(0, 3) };
}

/**
 * Produces clear, non-technical student messages from AI error codes without leaking stack traces.
 */
export function formatFriendlyAiError(code?: string, rawMessage?: string): string {
  switch (code) {
    case 'AI_PROVIDER_UNREACHABLE':
      return (
        rawMessage ||
        'Local Ollama service is offline. Start Ollama locally to resume (no paid API fallback is used).'
      );
    case 'AI_MODEL_NOT_FOUND':
      return (
        rawMessage ||
        'The selected local AI model is not installed in Ollama. Select an installed Qwen model or pull it locally.'
      );
    case 'AI_REQUEST_TIMEOUT':
      return 'The local AI model took longer than expected to respond. Retry or switch to the faster qwen2.5:3b model.';
    case 'AI_DUPLICATE_REQUEST':
      return 'Please wait for the active AI response to finish (or click Stop) before sending another question.';
    case 'AI_LOCAL_BUSY':
      return 'The local AI engine is busy handling another request. Please try again in a few seconds.';
    case 'RATE_LIMIT_EXCEEDED':
      return 'You have sent several AI requests quickly. Please pause for a few seconds and retry.';
    case 'AI_MALFORMED_OUTPUT':
      return 'The AI response formatting was incomplete. Click Retry to generate a clean answer.';
    default:
      if (!rawMessage || /Error:|at\s+\w+\s*\(/.test(rawMessage)) {
        return 'Unable to complete the AI Tutor request right now. Please try again.';
      }
      return rawMessage;
  }
}
