import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AiAssistantPage } from './AiAssistantPage';

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'student-1', name: 'Sam Learner', email: 'sam@tgl.local', role: 'STUDENT' },
    isAuthenticated: true,
    isLoading: false,
    login: vi.fn(),
    logout: vi.fn(),
  }),
}));

describe('Phase 7 Student AI Tutor Streaming, Lesson Context & Error Recovery UI', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('loads installed local Qwen models, binds lesson focus from course navigation state, streams tokens, and recovers with retry on error', async () => {
    const encoder = new TextEncoder();
    let failNextStream = false;

    vi.spyOn(window, 'fetch').mockImplementation(async (input: RequestInfo | URL) => {
      const url = typeof input === 'string' ? input : input instanceof Request ? input.url : String(input);

      if (url.includes('/api/v1/ai/status')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: {
              status: 'operational',
              provider: 'ollama',
              model: 'qwen2.5:7b',
              installedModels: ['qwen2.5:7b', 'qwen2.5:3b'],
              isConfigured: true,
              message: 'Local Ollama AI Assistant (qwen2.5:7b) is online.',
            },
          }),
        } as Response);
      }

      if (url.includes('/api/v1/student/courses')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: [
              {
                course: {
                  id: 'course-az900',
                  title: 'AZ-900: Azure Fundamentals Preparation',
                },
              },
            ],
          }),
        } as Response);
      }

      if (url.includes('/api/v1/courses/course-az900')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            success: true,
            data: {
              course: {
                id: 'course-az900',
                title: 'AZ-900: Azure Fundamentals Preparation',
                modules: [
                  {
                    id: 'mod-1',
                    title: 'Module 1: Cloud Concepts',
                    lessons: [{ id: 'lesson-1', title: 'Shared Responsibility Matrix' }],
                  },
                ],
              },
            },
          }),
        } as Response);
      }

      if (url.includes('/api/v1/ai/conversations')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ success: true, data: { conversations: [] } }),
        } as Response);
      }

      if (url.includes('/api/v1/ai/chat/stream')) {
        if (failNextStream) {
          return Promise.resolve({
            ok: false,
            status: 503,
            headers: new Headers({ 'Content-Type': 'application/json' }),
            json: async () => ({
              success: false,
              error: { message: 'Local Ollama server is not reachable.' },
            }),
          } as Response);
        }

        const ssePayload = [
          'event: status\ndata: {"stage":"generating","message":"Generating with qwen2.5:3b...","provider":"ollama","model":"qwen2.5:3b","sources":[{"title":"Shared Responsibility Matrix","ref":"Module 1: Cloud Concepts"}]}\n\n',
          'event: delta\ndata: {"token":"In SaaS, Microsoft manages infrastructure while you manage data access."}\n\n',
          'event: done\ndata: {"answer":"In SaaS, Microsoft manages infrastructure while you manage data access.","conversationId":"conv-stream-1","provider":"ollama","model":"qwen2.5:3b","latencyMs":1850,"metrics":{"ttftMs":420,"cacheHit":true},"isGroundedInCourseMaterial":true,"sources":[{"title":"Shared Responsibility Matrix","ref":"Module 1: Cloud Concepts"}],"suggestedFollowUps":["How does IaaS differ from SaaS?"]}\n\n',
        ];
        const stream = new ReadableStream({
          start(controller) {
            for (const chunk of ssePayload) {
              controller.enqueue(encoder.encode(chunk));
            }
            controller.close();
          },
        });
        return new Response(stream, {
          status: 200,
          headers: { 'Content-Type': 'text/event-stream; charset=utf-8' },
        });
      }

      return Promise.resolve({ ok: true, status: 200, json: async () => ({ success: true, data: {} }) } as Response);
    });

    render(
      <MemoryRouter
        initialEntries={[
          {
            pathname: '/student/ai',
            state: {
              courseId: 'course-az900',
              lessonId: 'lesson-1',
              lessonTitle: 'Shared Responsibility Matrix',
            },
          },
        ]}
      >
        <Routes>
          <Route path="/student/ai" element={<AiAssistantPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByLabelText('Select local Ollama model')).toBeInTheDocument();
      expect(screen.getByText('Course Context Active')).toBeInTheDocument();
      expect(screen.getByText('Lesson Focus Active')).toBeInTheDocument();
    });

    // Switch local model to lighter fallback qwen2.5:3b
    fireEvent.change(screen.getByLabelText('Select local Ollama model'), {
      target: { value: 'qwen2.5:3b' },
    });

    // Submit pre-filled question and verify SSE streaming response & metrics
    fireEvent.click(screen.getByRole('button', { name: /Send/i }));

    await waitFor(() => {
      expect(
        screen.getByText('In SaaS, Microsoft manages infrastructure while you manage data access.')
      ).toBeInTheDocument();
      expect(screen.getByText(/First token: 0\.4s/)).toBeInTheDocument();
      expect(screen.getByText(/Cached Context/)).toBeInTheDocument();
      expect(screen.getByText('How does IaaS differ from SaaS?')).toBeInTheDocument();
    });

    // Simulate unavailable local model error and verify Retry button appears cleanly
    failNextStream = true;
    fireEvent.click(screen.getByText('How does IaaS differ from SaaS?'));

    await waitFor(() => {
      expect(screen.getByText('Local Ollama server is not reachable.')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Retry Question/i })).toBeInTheDocument();
    });
  });
});
