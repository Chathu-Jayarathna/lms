import { describe, it, expect, vi } from 'vitest';
import {
  extractApiList,
  normalizeCourseDetailPayload,
  formatApiErrorDiagnostic,
  makeKeyboardClickableProps,
} from './apiParsers';
import { ApiClientError } from '../types/api';

describe('extractApiList', () => {
  it('returns direct array inputs untouched', () => {
    expect(extractApiList([{ id: '1' }])).toEqual([{ id: '1' }]);
  });

  it('extracts paginated items envelope from backend endpoints', () => {
    const payload = {
      items: [{ id: 'c-1', title: 'Course 1' }],
      pagination: { total: 1, page: 1, limit: 10 },
    };
    expect(extractApiList(payload)).toEqual([{ id: 'c-1', title: 'Course 1' }]);
  });

  it('extracts nested data.items and resource-keyed arrays', () => {
    expect(extractApiList({ data: { items: [{ id: 'a' }] } })).toEqual([{ id: 'a' }]);
    expect(extractApiList({ enrollments: [{ course: { id: 'c2' } }] }, ['enrollments'])).toEqual([
      { course: { id: 'c2' } },
    ]);
  });

  it('returns empty array safely for null or unmatched objects', () => {
    expect(extractApiList(null)).toEqual([]);
    expect(extractApiList({})).toEqual([]);
  });
});

describe('normalizeCourseDetailPayload', () => {
  it('unwraps nested { course, enrollment } backend payloads and calculates totals', () => {
    const payload = {
      course: {
        id: 'd88b5143-c34f-469b-8527-37914feb318d',
        title: 'Professional Communication Skills',
        publicationStatus: 'ARCHIVED',
        isArchived: true,
        modules: [
          {
            id: 'mod-1',
            title: 'Module 1',
            orderIndex: 0,
            lessons: [
              { id: 'les-1', title: 'Lesson 1', contentType: 'ARTICLE', orderIndex: 0, resources: [] },
              { id: 'les-2', title: 'Lesson 2', contentType: 'VIDEO', orderIndex: 1, resources: [] },
            ],
          },
        ],
      },
      enrollment: {
        isEnrolled: true,
        hasContentAccess: true,
        isReadOnlyArchive: true,
        progressPercentage: 50,
        completedLessonsCount: 1,
        totalLessonsCount: 2,
      },
    };

    const normalized = normalizeCourseDetailPayload(payload);
    expect(normalized.id).toBe('d88b5143-c34f-469b-8527-37914feb318d');
    expect(normalized.title).toBe('Professional Communication Skills');
    expect(normalized.isEnrolled).toBe(true);
    expect(normalized.isReadOnlyArchive).toBe(true);
    expect(normalized.totalLessons).toBe(2);
    expect(normalized.enrollment?.progressPercentage).toBe(50);
  });
});

describe('formatApiErrorDiagnostic', () => {
  it('formats ApiClientError status code and backend error code', () => {
    const err = new ApiClientError(403, 'COURSE_ACCESS_DENIED', 'Enrollment required to access course content.');
    expect(formatApiErrorDiagnostic(err, 'Fallback')).toEqual({
      message: 'Enrollment required to access course content.',
      diagnostic: 'HTTP 403 · COURSE_ACCESS_DENIED',
      statusCode: 403,
      code: 'COURSE_ACCESS_DENIED',
    });
  });
});

describe('makeKeyboardClickableProps', () => {
  it('invokes activation callback on click, Enter, and Space', () => {
    const onActivate = vi.fn();
    const props = makeKeyboardClickableProps(onActivate, 'Open course');
    expect(props.role).toBe('link');
    expect(props.tabIndex).toBe(0);
    expect(props['aria-label']).toBe('Open course');

    props.onClick();
    props.onKeyDown({ key: 'Enter', preventDefault: vi.fn() } as any);
    props.onKeyDown({ key: ' ', preventDefault: vi.fn() } as any);
    props.onKeyDown({ key: 'Escape', preventDefault: vi.fn() } as any);
    expect(onActivate).toHaveBeenCalledTimes(3);
  });
});
