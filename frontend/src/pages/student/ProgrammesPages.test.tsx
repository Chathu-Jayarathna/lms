import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent, cleanup } from '@testing-library/react';
import App from '../../App';

const mockStudentUser = {
  id: 'student-user-1',
  name: 'Jordan Lee (Student Learner)',
  email: 'student@tgl.local',
  role: 'STUDENT',
  accountStatus: 'ACTIVE',
};

const mockAdminUser = {
  id: 'admin-user-1',
  name: 'Platform Administrator',
  email: 'admin@tgl.local',
  role: 'ADMIN',
  accountStatus: 'ACTIVE',
};

const mockInstructorUser = {
  id: 'inst-1',
  name: 'Dr. Marcus Vance',
  email: 'marcus@tgl.local',
  role: 'INSTRUCTOR',
  accountStatus: 'ACTIVE',
  trainerApprovalStatus: 'APPROVED',
};

const mockProgrammesList = [
  {
    id: '90000000-0000-4000-8000-000000000101',
    code: 'MS-CLOUD-AI-FUND',
    title: 'Cloud & AI Platforms — Fundamentals',
    shortDescription: 'Master Azure cloud, AI, and data fundamentals.',
    description: 'Full overview of Cloud & AI Platforms Fundamentals.',
    programmeType: 'PROFESSIONAL',
    certificationCategory: 'Cloud & AI Platforms',
    certificationLevel: 'Fundamentals',
    targetRole: 'IT Beginners & Cloud Starters',
    learningObjectives: ['Explain core Azure services', 'Apply Responsible AI principles'],
    skillsCovered: ['Azure Core Architecture', 'Azure AI Literacy'],
    prerequisitesSummary: 'No prerequisites required.',
    estimatedDurationHours: 45,
    iconName: 'Cloud',
    displayOrder: 1,
    status: 'ACTIVE',
    visibleCourseCount: 1,
    createdAt: '2026-12-15T00:00:00Z',
    updatedAt: '2026-12-15T00:00:00Z',
    createdBy: { id: 'admin-user-1', name: 'Platform Administrator' },
    certifications: [
      {
        id: 'cert-1',
        programmeId: '90000000-0000-4000-8000-000000000101',
        examCode: 'AZ-900',
        title: 'Azure Fundamentals',
        certificationType: 'Microsoft technical',
        level: 'Fundamentals',
        isExpert: false,
        hasPrerequisites: false,
        isNew: false,
        displayOrder: 1,
      },
      {
        id: 'cert-2',
        programmeId: '90000000-0000-4000-8000-000000000101',
        examCode: 'AI-901',
        title: 'Azure AI Fundamentals',
        certificationType: 'Microsoft technical',
        level: 'Fundamentals',
        isExpert: false,
        hasPrerequisites: false,
        isNew: false,
        displayOrder: 2,
      },
    ],
    requiredPrerequisites: [],
    prerequisiteFor: [
      {
        id: 'rel-1',
        programmeId: '90000000-0000-4000-8000-000000000102',
        prerequisiteProgrammeId: '90000000-0000-4000-8000-000000000101',
        relationType: 'RECOMMENDED',
        programme: {
          id: '90000000-0000-4000-8000-000000000102',
          code: 'MS-CLOUD-AI-ROLE',
          title: 'Cloud & AI Platforms — Role-based',
          certificationCategory: 'Cloud & AI Platforms',
          certificationLevel: 'Role-based',
          status: 'ACTIVE',
        },
      },
    ],
    courses: [
      {
        id: 'course-az900',
        title: 'AZ-900: Azure Fundamentals Preparation',
        description: 'Independent preparation for Azure Fundamentals.',
        category: 'Fundamentals',
        difficultyLevel: 'BEGINNER',
        estimatedDurationMinutes: 600,
        publicationStatus: 'PUBLISHED',
        instructor: { id: 'inst-1', name: 'Dr. Marcus Vance' },
        _count: { modules: 6, enrollments: 12 },
      },
    ],
    _count: { courses: 1, cohorts: 0, trainerAssignments: 0, certifications: 2 },
  },
  {
    id: '90000000-0000-4000-8000-000000000107',
    code: 'MS-SEC-FUND',
    title: 'Security — Fundamentals',
    shortDescription: 'Master Zero Trust, Entra identity, Defender, and Purview basics.',
    description: 'Security Fundamentals pathway description.',
    programmeType: 'PROFESSIONAL',
    certificationCategory: 'Security',
    certificationLevel: 'Fundamentals',
    targetRole: 'Security Starters',
    learningObjectives: ['Explain Zero Trust principles'],
    skillsCovered: ['Zero Trust Security'],
    estimatedDurationHours: 18,
    iconName: 'Shield',
    displayOrder: 7,
    status: 'ACTIVE',
    visibleCourseCount: 0,
    createdAt: '2026-12-15T00:00:00Z',
    updatedAt: '2026-12-15T00:00:00Z',
    certifications: [
      {
        id: 'cert-3',
        programmeId: '90000000-0000-4000-8000-000000000107',
        examCode: 'SC-900',
        title: 'Security, Compliance, and Identity Fundamentals',
        certificationType: 'Microsoft technical',
        level: 'Fundamentals',
        isExpert: false,
        hasPrerequisites: false,
        isNew: false,
        displayOrder: 1,
      },
    ],
    courses: [],
    _count: { courses: 0, cohorts: 0, trainerAssignments: 0, certifications: 1 },
  },
];

describe('Phase 2 Microsoft Certification Programmes UI Workflows', () => {
  let currentUser: any = null;
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.clearAllMocks();
    currentUser = null;
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.clear();
    }

    fetchMock = vi.fn().mockImplementation((url: string, options?: any) => {
      const method = (options?.method || 'GET').toUpperCase();

      if (url.includes('/api/v1/auth/me')) {
        if (!currentUser) {
          return Promise.resolve({
            ok: false,
            status: 401,
            json: async () => ({ success: false, error: { message: 'Unauthenticated' } }),
          });
        }
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: { user: currentUser } }),
        });
      }

      if (url.includes('/api/v1/programmes/filters')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: {
              categories: [
                { name: 'Cloud & AI Platforms', count: 1 },
                { name: 'Security', count: 1 },
              ],
              levels: [{ name: 'Fundamentals', count: 2 }],
            },
          }),
        });
      }

      if (url.includes('/api/v1/programmes/') && url.includes('/publish') && method === 'POST') {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: { programme: { ...mockProgrammesList[0], status: 'ACTIVE' } } }),
        });
      }

      if (url.includes('/api/v1/programmes/') && url.includes('/archive') && method === 'POST') {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: { programme: { ...mockProgrammesList[0], status: 'ARCHIVED' } } }),
        });
      }

      if (url.includes('/api/v1/programmes/') && url.includes('/courses') && method === 'PUT') {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: { programme: mockProgrammesList[0] } }),
        });
      }

      if (url.match(/\/api\/v1\/programmes\/[^/?]+$/) && method === 'GET') {
        const id = url.split('/api/v1/programmes/')[1];
        const found = mockProgrammesList.find((p) => p.id === id) || mockProgrammesList[0];
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: { programme: found } }),
        });
      }

      if (url.includes('/api/v1/programmes') && method === 'GET') {
        const parsed = new URL(url, 'http://localhost');
        const cat = parsed.searchParams.get('certificationCategory');
        const q = parsed.searchParams.get('search')?.toLowerCase();
        const filtered = mockProgrammesList.filter((p) => {
          const catOk = !cat || p.certificationCategory === cat;
          const qOk =
            !q ||
            p.title.toLowerCase().includes(q) ||
            p.certifications.some((c) => c.examCode.toLowerCase().includes(q));
          return catOk && qOk;
        });
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: {
              programmes: filtered,
              total: filtered.length,
              pagination: { page: 1, limit: 6, total: filtered.length, totalPages: 1 },
            },
          }),
        });
      }

      if (url.includes('/api/v1/programmes') && method === 'POST') {
        const body = JSON.parse(options.body || '{}');
        return Promise.resolve({
          ok: true,
          status: 201,
          json: async () => ({
            success: true,
            data: { programme: { ...mockProgrammesList[0], id: 'created-prog-1', ...body } },
          }),
        });
      }

      if (url.match(/\/api\/v1\/courses\/[^/?]+$/) && method === 'GET') {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: {
              course: {
                id: 'course-az900',
                code: 'AZ-900',
                examCode: 'AZ-900',
                certificationTitle: 'Azure Fundamentals',
                certificationType: 'Microsoft technical',
                certificationLevel: 'Fundamentals',
                isMicrosoftAligned: true,
                title: 'AZ-900: Azure Fundamentals Preparation',
                description: 'Independent preparation aligned with AZ-900 exam domains.',
                category: 'Cloud & AI Platforms',
                difficultyLevel: 'BEGINNER',
                estimatedDurationMinutes: 600,
                publicationStatus: 'PUBLISHED',
                approvalStatus: 'APPROVED',
                learningObjectives: ['Explain core Azure services', 'Describe cloud concepts'],
                skillsCovered: ['Cloud Concepts', 'Azure Architecture'],
                prerequisites: 'No prerequisites required.',
                programme: { id: '90000000-0000-4000-8000-000000000101', title: 'Cloud & AI Platforms — Fundamentals' },
                instructor: { id: 'inst-1', name: 'Dr. Marcus Vance', email: 'marcus@tgl.local' },
                modules: [
                  {
                    id: 'mod-1',
                    title: 'Module 1: Cloud Concepts & Shared Responsibility',
                    description: 'Cloud service tiers and CapEx vs OpEx trade-offs.',
                    learningObjectives: ['Contrast IaaS, PaaS, and SaaS boundaries cleanly'],
                    estimatedDurationMinutes: 90,
                    ordering: 1,
                    lessons: [
                      {
                        id: 'les-1',
                        title: 'Lesson 1.1: Shared Responsibility Matrix',
                        description: 'Where Microsoft ownership stops across IaaS, PaaS, and SaaS.',
                        activityType: 'READING',
                        contentType: 'ARTICLE',
                        durationMinutes: 45,
                        ordering: 1,
                      },
                    ],
                  },
                  {
                    id: 'mod-2',
                    title: 'Module 2: Core Azure Architecture',
                    ordering: 2,
                    estimatedDurationMinutes: 90,
                    lessons: [],
                  },
                ],
                quizzes: [
                  {
                    id: 'quiz-az900-1',
                    title: 'AZ-900 Modules 1–3 Checkpoint',
                    passingPercentage: 70,
                    assessmentType: 'PRACTICE',
                    timeLimitMinutes: 20,
                    _count: { questions: 4 },
                  },
                ],
                assignments: [
                  {
                    id: 'assign-az900-1',
                    title: 'Practical Cloud Architecture Proposal',
                    maxScore: 100,
                    assignmentCategory: 'PRACTICAL',
                    status: 'PUBLISHED',
                  },
                ],
                competencyMappings: [
                  {
                    id: 'cm-1',
                    targetWeight: 2,
                    competency: { id: 'comp-1', code: 'COMP-DIGI', name: 'Digital Literacy' },
                  },
                ],
                _count: { modules: 6 },
              },
            },
          }),
        });
      }

      if (url.includes('/api/v1/courses/categories')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: { categories: [{ name: 'Cloud & AI Platforms', courseCount: 1 }] },
          }),
        });
      }

      if (url.includes('/api/v1/courses')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: {
              items: [
                {
                  id: 'course-az900',
                  code: 'AZ-900',
                  examCode: 'AZ-900',
                  certificationTitle: 'Azure Fundamentals',
                  certificationType: 'Microsoft technical',
                  certificationLevel: 'Fundamentals',
                  isMicrosoftAligned: true,
                  title: 'AZ-900: Azure Fundamentals Preparation',
                  description: 'Independent preparation aligned with AZ-900 exam domains.',
                  category: 'Cloud & AI Platforms',
                  difficultyLevel: 'BEGINNER',
                  estimatedDurationMinutes: 600,
                  publicationStatus: 'PUBLISHED',
                  approvalStatus: 'APPROVED',
                  learningObjectives: ['Explain core Azure services'],
                  skillsCovered: ['Cloud Concepts', 'Azure Architecture'],
                  programme: { id: '90000000-0000-4000-8000-000000000101', title: 'Cloud & AI Platforms — Fundamentals' },
                  instructor: { id: 'inst-1', name: 'Dr. Marcus Vance' },
                  _count: { modules: 6 },
                  totalLessons: 12,
                },
              ],
              pagination: { page: 1, limit: 9, total: 1, totalPages: 1 },
            },
          }),
        });
      }

      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => ({ success: true, data: { departments: [], items: [] } }),
      });
    });

    vi.stubGlobal('fetch', fetchMock);
  });

  it('renders public Programmes Listing page, supports poster filters, and opens Programme Detail page', async () => {
    render(<App initialEntries={['/programmes']} />);

    await waitFor(() => {
      expect(screen.getByText('Cloud & AI Platforms — Fundamentals')).toBeInTheDocument();
      expect(screen.getByText('Security — Fundamentals')).toBeInTheDocument();
    });

    // Verify poster exam codes render
    expect(screen.getByText('AZ-900')).toBeInTheDocument();
    expect(screen.getByText('SC-900')).toBeInTheDocument();

    // Filter by Security category
    fireEvent.change(screen.getByLabelText('Filter by poster category'), {
      target: { value: 'Security' },
    });

    await waitFor(() => {
      expect(screen.queryByText('Cloud & AI Platforms — Fundamentals')).not.toBeInTheDocument();
      expect(screen.getByText('Security — Fundamentals')).toBeInTheDocument();
    });

    // Open Programme Detail page
    fireEvent.click(screen.getByText('Explore Pathway'));

    await waitFor(() => {
      expect(screen.getByText(/Certifications Included in This Pathway/i)).toBeInTheDocument();
      expect(screen.getByText('Security, Compliance, and Identity Fundamentals')).toBeInTheDocument();
      expect(screen.getByText('Explain Zero Trust principles')).toBeInTheDocument();
    });
  });

  it('renders student Programme Detail page with related database courses and progression links', async () => {
    currentUser = mockStudentUser;
    render(<App initialEntries={['/student/programmes/90000000-0000-4000-8000-000000000101']} />);

    await waitFor(() => {
      expect(screen.getByText('Cloud & AI Platforms — Fundamentals')).toBeInTheDocument();
      expect(screen.getByText('AZ-900: Azure Fundamentals Preparation')).toBeInTheDocument();
      expect(screen.getByText('Cloud & AI Platforms — Role-based')).toBeInTheDocument();
      expect(screen.getByText('Explain core Azure services')).toBeInTheDocument();
    });
  });

  it('allows Admin on ProgrammeManagementPage to open Create modal, Assign Courses modal, and Archive confirmation modal', async () => {
    currentUser = mockAdminUser;
    render(<App initialEntries={['/admin/programmes']} />);

    await waitFor(() => {
      expect(screen.getByText('Programme Management')).toBeInTheDocument();
      expect(screen.getByText('Cloud & AI Platforms — Fundamentals')).toBeInTheDocument();
    });

    // Open Create Programme modal and submit
    fireEvent.click(screen.getByText('Add Programme'));
    expect(screen.getByText('Create Certification Programme')).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText('e.g. Cloud & AI Platforms — Fundamentals'), {
      target: { value: 'Security — Custom Track' },
    });
    fireEvent.change(
      screen.getByPlaceholderText('Comprehensive programme overview, scope, and certification coverage...'),
      { target: { value: 'Detailed description for custom security pathway track.' } }
    );
    fireEvent.click(screen.getByText('Create Programme'));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/api/v1/programmes'),
        expect.objectContaining({ method: 'POST' })
      );
    });

    // Open Assign Courses modal and save
    const assignBtns = screen.getAllByText('Assign Courses');
    fireEvent.click(assignBtns[0]!);
    await waitFor(() => {
      expect(screen.getByText(/Save Course Assignments/i)).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('Save Course Assignments'));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/courses'),
        expect.objectContaining({ method: 'PUT' })
      );
    });

    // Open Archive confirmation modal and confirm
    const archiveBtns = screen.getAllByText('Archive');
    fireEvent.click(archiveBtns[0]!);
    await waitFor(() => {
      expect(screen.getByText('Confirm Archive')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('Confirm Archive'));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/archive'),
        expect.objectContaining({ method: 'POST' })
      );
    });
  });

  it('renders Microsoft Certification Course Catalogue with approvedOnly filtering, metadata, and detail view navigation', async () => {
    currentUser = mockStudentUser;
    render(<App initialEntries={['/student/courses']} />);

    await waitFor(() => {
      expect(screen.getByText('AZ-900: Azure Fundamentals Preparation')).toBeInTheDocument();
    });

    expect(screen.getByText('Microsoft Certification Catalogue')).toBeInTheDocument();
    expect(screen.getByText('AZ-900')).toBeInTheDocument();
    expect(screen.getByText(/Aligns to: Azure Fundamentals/i)).toBeInTheDocument();
    expect(screen.getByText('Explain core Azure services')).toBeInTheDocument();
    expect(screen.getByText('Cloud Concepts')).toBeInTheDocument();
    expect(screen.getByText(/6 mods · 12 lessons/i)).toBeInTheDocument();
    expect(screen.getByText('10h')).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('approvedOnly=true'),
      expect.anything()
    );

    fireEvent.click(screen.getByLabelText('View details for AZ-900: Azure Fundamentals Preparation'));

    await waitFor(() => {
      expect(screen.getByText('Skill Outcomes & Competencies')).toBeInTheDocument();
      expect(screen.getByText('Digital Literacy')).toBeInTheDocument();
      expect(screen.getByText('Certification Alignment & Prerequisites (AZ-900)')).toBeInTheDocument();
      expect(screen.getByText('Practical Cloud Architecture Proposal')).toBeInTheDocument();
    });
  });

  it('enforces Phase 5 governance on Trainer CourseEditor and Admin CourseOversight inspection modal', async () => {
    currentUser = mockInstructorUser;
    render(<App initialEntries={['/instructor/courses/new']} />);

    await waitFor(() => {
      expect(screen.getByLabelText(/Course Title/i)).toBeInTheDocument();
      expect(screen.getByText(/Certification Alignment/i)).toBeInTheDocument();
    });

    // Trainers cannot self-publish from the editor
    expect(screen.queryByRole('button', { name: /Save & Publish/i })).toBeNull();
    expect(screen.getByRole('button', { name: /Save as Draft/i })).toBeInTheDocument();

    // Unmount trainer view cleanly before switching to Admin Course Oversight
    cleanup();
    currentUser = mockAdminUser;
    render(<App initialEntries={['/admin/courses']} />);

    await waitFor(() => {
      expect(screen.getByText('Curriculum & Course Oversight')).toBeInTheDocument();
      expect(screen.getByText('AZ-900: Azure Fundamentals Preparation')).toBeInTheDocument();
      expect(screen.getByLabelText('Filter by Certification')).toBeInTheDocument();
      expect(screen.getByLabelText('Filter by Trainer')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Needs Revision/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Approved \(Ready\)/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /^Review$/i }));

    await waitFor(() => {
      expect(screen.getByText(/Inspect & Review Course:/i)).toBeInTheDocument();
      expect(screen.getByText(/Module 1: Cloud Concepts & Shared Responsibility/i)).toBeInTheDocument();
      expect(screen.getByText(/Lesson 1\.1: Shared Responsibility Matrix/i)).toBeInTheDocument();
    });
  });
});
