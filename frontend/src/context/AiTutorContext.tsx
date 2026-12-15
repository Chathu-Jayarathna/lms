import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext';
import { api, tokenStorage } from '../services/api';
import { AIConversation } from '../types/lms';
import { extractFollowUpQuestionsFromText, formatFriendlyAiError, normalizeCourseDetailPayload } from '../utils/apiParsers';

export interface FloatingChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  provider?: string;
  model?: string;
  latencyMs?: number;
  ttftMs?: number | null;
  sources?: Array<{ title: string; ref: string }>;
  isStreaming?: boolean;
  wasInterrupted?: boolean;
  suggestedFollowUps?: string[];
}

export interface EnrolledCourseOption {
  id: string;
  title: string;
  programmeTitle?: string | null;
}

interface AiTutorContextValue {
  isOpen: boolean;
  openDrawer: (initialPrompt?: string) => void;
  closeDrawer: () => void;
  toggleDrawer: () => void;
  messages: FloatingChatMessage[];
  activeConversationId: string | null;
  conversations: AIConversation[];
  selectedCourseId: string;
  setSelectedCourseId: (courseId: string) => void;
  selectedLessonId: string;
  setSelectedLessonId: (lessonId: string) => void;
  enrolledCourses: EnrolledCourseOption[];
  courseLessons: Array<{ id: string; title: string; moduleTitle: string }>;
  installedModels: string[];
  recommendedFastModel?: string;
  selectedModel: string;
  setSelectedModel: (model: string) => void;
  elapsedMs: number;
  pageContextLabel: string;
  providerHealth: { isHealthy: boolean | null; provider?: string; model?: string; message?: string };
  isGenerating: boolean;
  streamStatusText: string | null;
  error: string | null;
  clearError: () => void;
  sendMessage: (promptText: string) => Promise<void>;
  stopGeneration: () => void;
  retryLastFailed: () => Promise<void>;
  lastFailedPrompt: string | null;
  startNewConversation: () => void;
  selectConversation: (convId: string) => Promise<void>;
  refreshHealth: () => Promise<void>;
}

const AiTutorContext = createContext<AiTutorContextValue | undefined>(undefined);

const STORAGE_PREFIX = 'tgl_student_ai_drawer_v1:';

function describeStudentRoute(pathname: string): {
  label: string;
  courseId?: string;
  lessonId?: string;
} {
  const learnLessonMatch = pathname.match(/^\/student\/learn\/([^/]+)\/lessons\/([^/]+)/);
  if (learnLessonMatch) {
    return {
      label: 'Course Learning Hub (Viewing Lesson)',
      courseId: learnLessonMatch[1],
      lessonId: learnLessonMatch[2],
    };
  }
  const learnCourseMatch = pathname.match(/^\/student\/learn\/([^/]+)/);
  if (learnCourseMatch) {
    return { label: 'Course Learning Hub', courseId: learnCourseMatch[1] };
  }
  const courseMatch = pathname.match(/^\/student\/courses\/([^/]+)/);
  if (courseMatch) {
    return { label: 'Course Overview & Syllabus', courseId: courseMatch[1] };
  }
  if (pathname.startsWith('/student/programmes/')) {
    return { label: 'Programme Detail & Enrollment Status' };
  }
  if (pathname.startsWith('/student/programmes')) {
    return { label: 'Microsoft Certification Programmes Listing' };
  }
  if (pathname.startsWith('/student/my-courses')) {
    return { label: 'My Enrolled Courses' };
  }
  if (pathname.startsWith('/student/courses')) {
    return { label: 'Course Catalogue' };
  }
  if (pathname.startsWith('/student/quizzes')) {
    return { label: 'Assessment & Quiz Workspace' };
  }
  if (pathname.startsWith('/student/progress')) {
    return { label: 'Grades, Employability Competencies & Progress' };
  }
  if (pathname.startsWith('/student/notifications')) {
    return { label: 'Notifications Centre' };
  }
  if (pathname.startsWith('/student/profile')) {
    return { label: 'Profile & Account Settings' };
  }
  return { label: 'Student Dashboard' };
}

export const AiTutorProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const location = useLocation();
  const routeInfo = describeStudentRoute(location.pathname);

  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<FloatingChatMessage[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [conversations, setConversations] = useState<AIConversation[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string>('');
  const [selectedLessonId, setSelectedLessonId] = useState<string>('');
  const [installedModels, setInstalledModels] = useState<string[]>([]);
  const [recommendedFastModel, setRecommendedFastModel] = useState<string | undefined>(undefined);
  const [selectedModel, setSelectedModel] = useState<string>('');
  const [elapsedMs, setElapsedMs] = useState<number>(0);
  const [enrolledCourses, setEnrolledCourses] = useState<EnrolledCourseOption[]>([]);
  const [courseLessons, setCourseLessons] = useState<Array<{ id: string; title: string; moduleTitle: string }>>([]);
  const [providerHealth, setProviderHealth] = useState<{
    isHealthy: boolean | null;
    provider?: string;
    model?: string;
    message?: string;
  }>({ isHealthy: null });
  const [isGenerating, setIsGenerating] = useState(false);
  const [streamStatusText, setStreamStatusText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const sendingRef = useRef(false);
  const warmedModelsRef = useRef<Set<string>>(new Set());
  const hydratedUserRef = useRef<string | null>(null);

  // Hydrate conversation state for current student on navigation/login
  useEffect(() => {
    if (!user?.id) {
      hydratedUserRef.current = null;
      setMessages([]);
      setActiveConversationId(null);
      return;
    }
    if (hydratedUserRef.current === user.id) return;
    hydratedUserRef.current = user.id;

    try {
      const raw = window.sessionStorage.getItem(`${STORAGE_PREFIX}${user.id}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.messages)) setMessages(parsed.messages);
        if (typeof parsed.activeConversationId === 'string') {
          setActiveConversationId(parsed.activeConversationId);
        }
        if (typeof parsed.selectedCourseId === 'string') {
          setSelectedCourseId(parsed.selectedCourseId);
        }
        if (typeof parsed.selectedLessonId === 'string') {
          setSelectedLessonId(parsed.selectedLessonId);
        }
        if (typeof parsed.selectedModel === 'string') {
          setSelectedModel(parsed.selectedModel);
        }
      }
    } catch {
      // Ignore corrupt sessionStorage
    }
  }, [user?.id]);

  // Persist conversation across student portal page switches
  useEffect(() => {
    if (!user?.id) return;
    try {
      const stableMessages = messages.map((m) => ({ ...m, isStreaming: false }));
      window.sessionStorage.setItem(
        `${STORAGE_PREFIX}${user.id}`,
        JSON.stringify({
          activeConversationId,
          selectedCourseId,
          selectedLessonId,
          selectedModel,
          messages: stableMessages.slice(-24),
        })
      );
    } catch {
      // Non-fatal
    }
  }, [user?.id, activeConversationId, selectedCourseId, selectedLessonId, selectedModel, messages]);

  // Auto-bind course/lesson context when navigating to a course or lesson page
  useEffect(() => {
    if (routeInfo.courseId) {
      const isEnrolledCourse =
        enrolledCourses.length === 0 || enrolledCourses.some((c) => c.id === routeInfo.courseId);
      if (isEnrolledCourse) {
        setSelectedCourseId(routeInfo.courseId);
        if (routeInfo.lessonId) {
          setSelectedLessonId(routeInfo.lessonId);
        } else {
          setSelectedLessonId('');
        }
      }
    }
  }, [routeInfo.courseId, routeInfo.lessonId, enrolledCourses]);

  // Live elapsed timer during active streaming generation
  useEffect(() => {
    if (!isGenerating) {
      setElapsedMs(0);
      return;
    }
    const started = Date.now();
    const timer = window.setInterval(() => setElapsedMs(Date.now() - started), 250);
    return () => window.clearInterval(timer);
  }, [isGenerating]);

  const warmModelOnce = useCallback(async (modelName?: string) => {
    const key = modelName || '__default__';
    if (warmedModelsRef.current.has(key)) return;
    warmedModelsRef.current.add(key);
    try {
      await api.post('/api/v1/ai/warmup', modelName ? { model: modelName } : {});
    } catch {
      warmedModelsRef.current.delete(key);
    }
  }, []);

  const refreshHealth = useCallback(async () => {
    try {
      const res = await api.get<any>('/api/v1/ai/status');
      const data = res?.data || res;
      const healthy = Boolean(data?.isHealthy ?? data?.isConfigured);
      const installed = Array.isArray(data?.installedModels) ? (data.installedModels as string[]) : [];
      const fastModel: string = String(data?.recommendedFastModel || data?.model || '');

      setInstalledModels(installed);
      setRecommendedFastModel(fastModel || undefined);
      let nextChosenModel = fastModel;
      setSelectedModel((prev) => {
        if (prev && (installed.length === 0 || installed.includes(prev))) {
          nextChosenModel = prev;
          return prev;
        }
        nextChosenModel = fastModel;
        return nextChosenModel;
      });
      setProviderHealth({
        isHealthy: healthy,
        provider: data?.provider,
        model: data?.model,
        message: data?.message,
      });

      if (healthy && data?.provider === 'ollama') {
        void warmModelOnce(nextChosenModel || fastModel || data?.model);
      }
    } catch {
      setProviderHealth({
        isHealthy: false,
        message: 'Unable to check AI Tutor service availability.',
      });
    }
  }, [warmModelOnce]);

  // Load enrolled courses and conversation list when drawer opens for the first time
  useEffect(() => {
    if (!isOpen || !user?.id) return;
    let active = true;

    const initDrawerData = async () => {
      try {
        const [coursesRes, convRes] = await Promise.all([
          api.get<any>('/api/v1/student/courses').catch(() => null),
          api.get<any>('/api/v1/ai/conversations').catch(() => null),
        ]);
        if (!active) return;

        const rawList = coursesRes?.enrollments || coursesRes?.data?.enrollments || [];
        if (Array.isArray(rawList)) {
          const opts: EnrolledCourseOption[] = rawList
            .filter((item: any) => item?.course?.id || item?.courseId)
            .map((item: any) => ({
              id: item.course?.id || item.courseId,
              title: item.course?.title || item.courseTitle || 'Enrolled Course',
              programmeTitle: item.programmeTitle || item.course?.programme?.title || null,
            }));
          setEnrolledCourses(opts);
        }

        const convList = convRes?.conversations || convRes?.data?.conversations || [];
        if (Array.isArray(convList)) {
          setConversations(convList);
        }
      } catch {
        // non-fatal
      }
      await refreshHealth();
    };

    void initDrawerData();
    return () => {
      active = false;
    };
  }, [isOpen, user?.id, refreshHealth]);

  // Populate lessons whenever a valid enrolled course is chosen
  useEffect(() => {
    if (!isOpen || !selectedCourseId) {
      setCourseLessons([]);
      return;
    }
    let active = true;
    const loadLessons = async () => {
      try {
        const res = await api.get<any>(`/api/v1/courses/${selectedCourseId}`);
        const normalized = normalizeCourseDetailPayload(res);
        if (!active || normalized?.programmeApprovalRequired || !normalized?.isEnrolled) {
          if (active) setCourseLessons([]);
          return;
        }
        const extracted: Array<{ id: string; title: string; moduleTitle: string }> = [];
        for (const mod of normalized?.modules || []) {
          for (const les of mod?.lessons || []) {
            if (les?.id && les?.title) {
              extracted.push({ id: les.id, title: les.title, moduleTitle: mod.title || 'Module' });
            }
          }
        }
        if (active) setCourseLessons(extracted);
      } catch {
        if (active) setCourseLessons([]);
      }
    };
    void loadLessons();
    return () => {
      active = false;
    };
  }, [isOpen, selectedCourseId]);

  const startNewConversation = useCallback(() => {
    abortRef.current?.abort();
    setActiveConversationId(null);
    setMessages([]);
    setError(null);
    setLastFailedPrompt(null);
    setStreamStatusText(null);
  }, []);

  const selectConversation = useCallback(async (convId: string) => {
    setError(null);
    try {
      const res = await api.get<any>(`/api/v1/ai/conversations/${convId}`);
      const conv = res?.conversation || res?.data?.conversation;
      if (conv) {
        setActiveConversationId(conv.id);
        if (conv.courseId) setSelectedCourseId(conv.courseId);
        const mapped: FloatingChatMessage[] = Array.isArray(conv.messages)
          ? conv.messages.map((m: any) => {
              const isAssistant = m.role !== 'USER';
              const parsed = isAssistant
                ? extractFollowUpQuestionsFromText(String(m.content || ''))
                : { displayText: String(m.content || ''), followUps: [] };
              return {
                id: m.id,
                sender: isAssistant ? 'assistant' : 'user',
                text: parsed.displayText,
                timestamp: m.createdAt || new Date().toISOString(),
                provider: m.provider,
                model: m.model,
                latencyMs: typeof m.latencyMs === 'number' ? m.latencyMs : undefined,
                suggestedFollowUps: parsed.followUps,
              };
            })
          : [];
        setMessages(mapped);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load conversation.');
    }
  }, []);

  const stopGeneration = useCallback(() => {
    abortRef.current?.abort();
    sendingRef.current = false;
    setIsGenerating(false);
    setStreamStatusText(null);
  }, []);

  const sendMessage = useCallback(
    async (rawPrompt: string) => {
      const promptText = rawPrompt.trim();
      if (!promptText || isGenerating || sendingRef.current) return;
      sendingRef.current = true;

      setError(null);
      setLastFailedPrompt(null);

      const userMsgId = `u-${Date.now()}`;
      const assistantMsgId = `a-${Date.now() + 1}`;
      const nowIso = new Date().toISOString();

      setMessages((prev) => [
        ...prev,
        { id: userMsgId, sender: 'user', text: promptText, timestamp: nowIso },
        {
          id: assistantMsgId,
          sender: 'assistant',
          text: '',
          timestamp: nowIso,
          isStreaming: true,
        },
      ]);

      setIsGenerating(true);
      setStreamStatusText('Preparing authorized LMS & course context...');

      const controller = new AbortController();
      abortRef.current = controller;

      // Only send courseId if user is actually enrolled (prevents 403 when hovering public courses)
      const validEnrolledCourseId =
        selectedCourseId &&
        (enrolledCourses.length === 0 || enrolledCourses.some((c) => c.id === selectedCourseId))
          ? selectedCourseId
          : undefined;

      try {
        const token = tokenStorage.get();
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (token) headers.Authorization = `Bearer ${token}`;

        const res = await fetch('/api/v1/ai/chat/stream', {
          method: 'POST',
          headers,
          credentials: 'include',
          signal: controller.signal,
          body: JSON.stringify({
            message: promptText,
            courseId: validEnrolledCourseId,
            lessonId: validEnrolledCourseId && selectedLessonId ? selectedLessonId : undefined,
            conversationId: activeConversationId || undefined,
            model: selectedModel || undefined,
            pageContext: routeInfo.label,
          }),
        });

        if (!res.ok) {
          let errMsg = `AI service returned HTTP ${res.status}.`;
          let errCode: string | undefined;
          try {
            const errJson = await res.json();
            errMsg = errJson?.error?.message || errJson?.message || errMsg;
            errCode = errJson?.error?.code || errJson?.code;
          } catch {
            // ignore non-json
          }
          throw new Error(formatFriendlyAiError(errCode, errMsg));
        }

        if (!res.body) {
          throw new Error('Streaming response body unavailable from server.');
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let accumulatedText = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const events = buffer.split('\n\n');
          buffer = events.pop() || '';

          for (const rawEvent of events) {
            const lines = rawEvent.split('\n');
            let eventType = 'message';
            let dataStr = '';
            for (const line of lines) {
              if (line.startsWith('event:')) eventType = line.slice(6).trim();
              else if (line.startsWith('data:')) dataStr += line.slice(5).trim();
            }
            if (!dataStr) continue;

            try {
              const payload = JSON.parse(dataStr);
              if (eventType === 'status') {
                setStreamStatusText(payload.message || 'Generating response...');
              } else if (eventType === 'delta' && payload.token) {
                accumulatedText += payload.token;
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantMsgId ? { ...m, text: accumulatedText, isStreaming: true } : m
                  )
                );
              } else if (eventType === 'done') {
                if (payload.conversationId) {
                  setActiveConversationId(payload.conversationId);
                }
                const resolvedLatency =
                  typeof payload.latencyMs === 'number'
                    ? payload.latencyMs
                    : typeof payload.metrics?.totalMs === 'number'
                    ? payload.metrics.totalMs
                    : payload.telemetry?.totalMs;
                const resolvedTtft =
                  typeof payload.metrics?.ttftMs === 'number'
                    ? payload.metrics.ttftMs
                    : payload.telemetry?.ttftMs ?? null;
                const resolvedProvider = payload.provider || payload.telemetry?.provider;
                const resolvedModel = payload.model || payload.telemetry?.model;

                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantMsgId
                      ? {
                          ...m,
                          text: payload.answer || accumulatedText,
                          isStreaming: false,
                          provider: resolvedProvider,
                          model: resolvedModel,
                          latencyMs: resolvedLatency,
                          ttftMs: resolvedTtft,
                          sources: payload.sources,
                          suggestedFollowUps: payload.suggestedFollowUps,
                        }
                      : m
                  )
                );
                api
                  .get<any>('/api/v1/ai/conversations')
                  .then((convRes) => {
                    const convList = convRes?.conversations || convRes?.data?.conversations || [];
                    if (Array.isArray(convList)) setConversations(convList);
                  })
                  .catch(() => {});
              } else if (eventType === 'error') {
                throw new Error(
                  formatFriendlyAiError(
                    payload.code,
                    payload.message || 'AI Tutor could not complete your request.'
                  )
                );
              }
            } catch (parseErr) {
              if (parseErr instanceof Error && eventType === 'error') {
                throw parseErr;
              }
            }
          }
        }
      } catch (err: unknown) {
        if ((err as any)?.name === 'AbortError') {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMsgId ? { ...m, isStreaming: false, wasInterrupted: true } : m
            )
          );
          return;
        }
        const message =
          err instanceof Error
            ? err.message
            : 'Local AI Tutor is currently unavailable. Please verify Ollama is running.';
        setError(message);
        setLastFailedPrompt(promptText);
        setMessages((prev) => prev.filter((m) => m.id !== assistantMsgId));
      } finally {
        abortRef.current = null;
        sendingRef.current = false;
        setIsGenerating(false);
        setStreamStatusText(null);
      }
    },
    [
      isGenerating,
      selectedCourseId,
      selectedLessonId,
      activeConversationId,
      selectedModel,
      enrolledCourses,
      routeInfo.label,
    ]
  );

  const retryLastFailed = useCallback(async () => {
    if (!lastFailedPrompt) return;
    await sendMessage(lastFailedPrompt);
  }, [lastFailedPrompt, sendMessage]);

  const openDrawer = useCallback(
    (initialPrompt?: string) => {
      setIsOpen(true);
      if (initialPrompt && !isGenerating) {
        void sendMessage(initialPrompt);
      }
    },
    [isGenerating, sendMessage]
  );

  const closeDrawer = useCallback(() => setIsOpen(false), []);
  const toggleDrawer = useCallback(() => setIsOpen((prev) => !prev), []);

  return (
    <AiTutorContext.Provider
      value={{
        isOpen,
        openDrawer,
        closeDrawer,
        toggleDrawer,
        messages,
        activeConversationId,
        conversations,
        selectedCourseId,
        setSelectedCourseId,
        selectedLessonId,
        setSelectedLessonId,
        enrolledCourses,
        courseLessons,
        installedModels,
        recommendedFastModel,
        selectedModel,
        setSelectedModel: (model: string) => {
          setSelectedModel(model);
          if (providerHealth.isHealthy && providerHealth.provider === 'ollama') {
            void warmModelOnce(model);
          }
        },
        elapsedMs,
        pageContextLabel: routeInfo.label,
        providerHealth,
        isGenerating,
        streamStatusText,
        error,
        clearError: () => setError(null),
        sendMessage,
        stopGeneration,
        retryLastFailed,
        lastFailedPrompt,
        startNewConversation,
        selectConversation,
        refreshHealth,
      }}
    >
      {children}
    </AiTutorContext.Provider>
  );
};

export function useAiTutorDrawer(): AiTutorContextValue {
  const ctx = useContext(AiTutorContext);
  if (!ctx) {
    throw new Error('useAiTutorDrawer must be used inside AiTutorProvider');
  }
  return ctx;
}
