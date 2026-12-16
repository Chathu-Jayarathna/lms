import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { App } from '../../App';

const studentUser = {
  id: 'stud-search-1',
  name: 'Sam Searcher',
  email: 'sam.search@tgl.local',
  role: 'STUDENT',
  accountStatus: 'ACTIVE',
};

const adminUser = {
  id: 'admin-search-1',
  name: 'Alex Admin',
  email: 'admin.search@tgl.local',
  role: 'ADMIN',
  accountStatus: 'ACTIVE',
};

describe('Global AI-Powered LMS Search UI Suite', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('renders GlobalSearchBar in header across portals, shows autocomplete suggestions, and navigates to SearchResultsPage on Enter', async () => {
    localStorage.setItem('tgl_lms_token', 'search-student-jwt');
    localStorage.setItem('tgl_lms_user', JSON.stringify(studentUser));

    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (input: RequestInfo | URL) => {
        const url = typeof input === 'string' ? input : input.toString();
        if (url.includes('/api/v1/auth/me')) {
          return { ok: true, status: 200, json: async () => ({ success: true, data: { user: studentUser } }) };
        }
        if (url.includes('/api/v1/notifications')) {
          return { ok: true, status: 200, json: async () => ({ success: true, data: { items: [], unreadCount: 0 } }) };
        }
        if (url.includes('/api/v1/search/suggest')) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                suggestions: [
                  {
                    id: 'course-ab900',
                    type: 'COURSE',
                    title: 'AB-900: Copilot & Agent Administration',
                    category: 'AI Business Solutions',
                    url: '/student/learn/course-ab900',
                    subtitle: 'AI Business Solutions — Fundamentals',
                  },
                ],
                intentHint: 'Intent: COURSE',
                tookMs: 8,
              },
            }),
          };
        }
        if (url.includes('/api/v1/search?')) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                query: 'copilot',
                intent: {
                  originalQuery: 'copilot',
                  cleanedQuery: 'copilot',
                  keywords: ['copilot'],
                  expandedTerms: ['copilot', 'ab-900'],
                  intentTypes: ['COURSE'],
                  aiEnhanced: url.includes('ai=true'),
                  aiSummaryHint: url.includes('ai=true') ? 'Copilot course modules' : undefined,
                },
                results: [
                  {
                    id: 'course-ab900',
                    type: 'COURSE',
                    title: 'AB-900: Copilot & Agent Administration',
                    description: 'Learn Copilot architecture and Microsoft Graph grounding.',
                    category: 'AI Business Solutions',
                    badge: 'AB-900',
                    url: '/student/learn/course-ab900',
                    matchedReason: 'Aligned to AB-900',
                    score: 38,
                  },
                  {
                    id: 'les-1',
                    type: 'LESSON',
                    title: 'Lesson 1.1: Copilot Architecture',
                    description: 'Graph semantic retrieval.',
                    category: 'Lesson',
                    badge: 'ARTICLE',
                    url: '/student/learn/course-ab900/lessons/les-1',
                    matchedReason: 'Lesson in Module 1',
                    score: 30,
                  },
                ],
                total: 2,
                countsByType: { COURSE: 1, LESSON: 1 },
                tookMs: 12,
                cached: false,
              },
            }),
          };
        }
        if (url.includes('/api/v1/student/dashboard')) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                summary: {
                  enrolledCoursesCount: 1,
                  completedCoursesCount: 0,
                  inProgressCoursesCount: 1,
                  overallCompletionRate: 0,
                  quizzesAttemptedCount: 0,
                  averageQuizScorePercentage: 0,
                },
                courses: [],
                upcomingAssignments: [],
                upcomingAssessments: [],
                recentNotifications: [],
                recentAnnouncements: [],
                bookmarks: [],
                studyHistory: [],
              },
            }),
          };
        }
        return { ok: true, status: 200, json: async () => ({ success: true, data: {} }) };
      })
    );

    render(<App initialEntries={['/student/dashboard']} />);

    const searchInput = await screen.findByLabelText(/Global LMS Search/i);
    expect(searchInput).toBeInTheDocument();

    fireEvent.focus(searchInput);
    fireEvent.change(searchInput, { target: { value: 'copilot' } });

    await waitFor(() => {
      expect(screen.getByText(/AB-900: Copilot & Agent Administration/i)).toBeInTheDocument();
      expect(screen.getByText(/Intent: COURSE/i)).toBeInTheDocument();
    });

    // Submit Enter to open full SearchResultsPage
    fireEvent.keyDown(searchInput, { key: 'Enter' });

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Search Everything You're Authorized to Access/i })).toBeInTheDocument();
      expect(screen.getByText(/Lesson 1.1: Copilot Architecture/i)).toBeInTheDocument();
    });

    // Category filter pill works
    fireEvent.click(screen.getByRole('button', { name: /Courses \(1\)/i }));
    expect(screen.getByRole('button', { name: /Courses \(1\)/i })).toBeInTheDocument();
  });

  it('renders GlobalSearchBar in Admin Portal and supports /admin/search', async () => {
    localStorage.setItem('tgl_lms_token', 'search-admin-jwt');
    localStorage.setItem('tgl_lms_user', JSON.stringify(adminUser));

    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (input: RequestInfo | URL) => {
        const url = typeof input === 'string' ? input : input.toString();
        if (url.includes('/api/v1/auth/me')) {
          return { ok: true, status: 200, json: async () => ({ success: true, data: { user: adminUser } }) };
        }
        if (url.includes('/api/v1/notifications')) {
          return { ok: true, status: 200, json: async () => ({ success: true, data: { items: [], unreadCount: 0 } }) };
        }
        if (url.includes('/api/v1/search?')) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              success: true,
              data: {
                query: 'jordan',
                intent: {
                  originalQuery: 'jordan',
                  cleanedQuery: 'jordan',
                  keywords: ['jordan'],
                  expandedTerms: ['jordan'],
                  intentTypes: ['USER'],
                  aiEnhanced: false,
                },
                results: [
                  {
                    id: 'u-jordan',
                    type: 'USER',
                    title: 'Jordan Lee',
                    description: 'student@tgl.local · ACTIVE',
                    category: 'User Account',
                    badge: 'STUDENT',
                    url: '/admin/users/u-jordan',
                    matchedReason: 'Matches user name or email',
                    score: 38,
                  },
                ],
                total: 1,
                countsByType: { USER: 1 },
                tookMs: 5,
                cached: false,
              },
            }),
          };
        }
        return { ok: true, status: 200, json: async () => ({ success: true, data: {} }) };
      })
    );

    render(<App initialEntries={['/admin/search?q=jordan']} />);

    await waitFor(() => {
      expect(screen.getByLabelText(/Global LMS Search/i)).toBeInTheDocument();
      expect(screen.getByText(/Jordan Lee/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Users \(1\)/i })).toBeInTheDocument();
    });
  });
});
