import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { api, tokenStorage } from '../../services/api';
import { extractApiList, extractFollowUpQuestionsFromText, formatFriendlyAiError, normalizeCourseDetailPayload } from '../../utils/apiParsers';
import { Course, AIConversation, PracticeQuizQuestion } from '../../types/lms';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Select } from '../../components/ui/Select';
import { Badge } from '../../components/ui/Badge';
import { Alert } from '../../components/ui/Alert';
import { Modal } from '../../components/ui/Modal';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import {
  Sparkles,
  Send,
  BookOpen,
  MessageSquare,
  HelpCircle,
  FileText,
  Award,
  Trash2,
  Plus,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Info,
  Layers,
  Briefcase,
  Users,
  Lightbulb,
  GraduationCap,
  ArrowRight,
  Square,
  Cpu,
  Clock,
  Copy,
  Check,
} from 'lucide-react';

type AIMode =
  | 'CHAT'
  | 'EXPLAIN'
  | 'SUMMARIZE'
  | 'PRACTICE'
  | 'STUDY_PLAN'
  | 'REVISION_QUESTIONS'
  | 'GAP_ANALYSIS'
  | 'PERFORMANCE_EXPLANATION'
  | 'COMPETENCY_GUIDANCE'
  | 'RECOMMENDATIONS';

interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  provider?: string;
  model?: string;
  latencyMs?: number;
  ttftMs?: number | null;
  cacheHit?: boolean;
  isStreaming?: boolean;
  wasInterrupted?: boolean;
  sources?: Array<{ title: string; ref: string }>;
  isGroundedInCourseMaterial?: boolean;
  suggestedFollowUps?: string[];
  structuredExplanation?: {
    concept?: string;
    definition?: string;
    workplaceExample?: string;
    practicalExercise?: string;
    keyTakeaways?: string[];
  };
  structuredSummary?: {
    summary?: string;
    overview?: string;
    keyPoints?: string[];
    recommendedPractice?: string;
    actionableTakeaways?: string[];
  };
  practiceQuestions?: PracticeQuizQuestion[];
}

export const AiAssistantPage: React.FC = () => {
  const location = useLocation();

  // Mode selection
  const initialRouteState = (location.state as any) || {};
  const [mode, setMode] = useState<AIMode>('CHAT');
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string>(initialRouteState.courseId || '');
  const [courseLessons, setCourseLessons] = useState<Array<{ id: string; title: string; moduleTitle: string }>>([]);
  const [selectedLessonId, setSelectedLessonId] = useState<string>(initialRouteState.lessonId || '');

  // Conversation history
  const [conversations, setConversations] = useState<AIConversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Provider configuration status
  const [providerConfigured, setProviderConfigured] = useState<boolean | null>(null);
  const [providerStatusMessage, setProviderStatusMessage] = useState<string | null>(null);
  const [providerInfo, setProviderInfo] = useState<{
    provider?: string;
    model?: string;
    installedModels?: string[];
  }>({});
  const [selectedModel, setSelectedModel] = useState<string>(initialRouteState.model || '');
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);
  const [elapsedMs, setElapsedMs] = useState<number>(0);

  // Chat message stream
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputPrompt, setInputPrompt] = useState(
    initialRouteState.lessonTitle ? `Help me understand lesson "${initialRouteState.lessonTitle}".` : ''
  );
  const [isGenerating, setIsGenerating] = useState(false);
  const [streamStatusText, setStreamStatusText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const activeAbortRef = useRef<AbortController | null>(null);
  const sendingRef = useRef<boolean>(false);
  const warmedModelsRef = useRef<Set<string>>(new Set());

  // Practice quiz interactive answers state: map of qIndex -> selectedOption
  const [practiceAnswers, setPracticeAnswers] = useState<Record<number, string>>({});
  const [showPracticeAnswers, setShowPracticeAnswers] = useState<Record<number, boolean>>({});

  // Deletion modal
  const [convToDelete, setConvToDelete] = useState<string | null>(null);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Scroll to bottom
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView?.({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isGenerating]);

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

  // Load context from router state if available
  useEffect(() => {
    const state = location.state as any;
    if (state?.courseId) {
      setSelectedCourseId(state.courseId);
    }
    if (state?.lessonId) {
      setSelectedLessonId(state.lessonId);
    }
    if (state?.model) {
      setSelectedModel(state.model);
    }
    if (state?.lessonTitle) {
      setInputPrompt(`Help me understand lesson "${state.lessonTitle}".`);
    }
    if (state?.conversationId) {
      void handleSelectConversation(state.conversationId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.state]);

  // Populate selectable lessons when a grounded course is selected
  useEffect(() => {
    let mounted = true;
    if (!selectedCourseId) {
      setCourseLessons([]);
      return;
    }

    const loadCourseLessons = async () => {
      try {
        const res = await api.get<any>(`/api/v1/courses/${selectedCourseId}`);
        const normalized = normalizeCourseDetailPayload(res);
        const extracted: Array<{ id: string; title: string; moduleTitle: string }> = [];
        for (const mod of normalized?.modules || []) {
          for (const les of mod?.lessons || []) {
            if (les?.id && les?.title) {
              extracted.push({ id: les.id, title: les.title, moduleTitle: mod.title || 'Module' });
            }
          }
        }
        if (mounted) {
          setCourseLessons(extracted);
          setSelectedLessonId((prev) => (extracted.some((l) => l.id === prev) ? prev : ''));
        }
      } catch {
        if (mounted) setCourseLessons([]);
      }
    };
    void loadCourseLessons();
    return () => {
      mounted = false;
    };
  }, [selectedCourseId]);

  const checkProviderStatus = async () => {
    try {
      const res = await api.get<any>('/api/v1/ai/status');
      const payload = res?.data || res;
      const isConfig = payload?.isConfigured;
      const msg = payload?.message;
      if (typeof isConfig === 'boolean') {
        setProviderConfigured(isConfig);
      }
      if (typeof msg === 'string') {
        setProviderStatusMessage(msg);
      }
      if (payload?.provider || payload?.model || Array.isArray(payload?.installedModels)) {
        setProviderInfo({
          provider: payload.provider,
          model: payload.model,
          installedModels: Array.isArray(payload.installedModels) ? payload.installedModels : [],
        });
        const preferred = payload?.recommendedFastModel || payload?.model;
        if (preferred) {
          setSelectedModel((prev) => prev || preferred);
        }
        if (isConfig && payload.provider === 'ollama') {
          void warmModelOnce(selectedModel || preferred);
        }
      }
    } catch {
      // non-fatal
    }
  };

  // Fetch enrolled courses for context binding
  const fetchEnrolledCourses = async () => {
    try {
      const res = await api.get<any>('/api/v1/student/courses');
      const rawItems = extractApiList<any>(res, ['enrollments', 'courses', 'items']);
      // Backend /student/courses returns enrollments with nested `.course`; normalize safely
      const normalizedCourses = rawItems
        .filter((item) => item?.status !== 'DROPPED')
        .map((item) => item?.course || item)
        .filter((c) => Boolean(c && (c.id || c.courseId) && (c.title || c.courseTitle)));
      setCourses(normalizedCourses);
    } catch {
      // non-fatal
    }
  };

  // Fetch conversations
  const fetchConversations = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const res = await api.get<any>('/api/v1/ai/conversations');
      const convList: AIConversation[] = Array.isArray(res)
        ? res
        : res?.conversations || res?.data || [];
      setConversations(convList);
    } catch {
      // non-fatal
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    checkProviderStatus();
    fetchEnrolledCourses();
    fetchConversations();
  }, [fetchConversations]);

  // Select a conversation from history
  const handleSelectConversation = async (convId: string) => {
    setError(null);
    setActiveConversationId(convId);
    try {
      const res = await api.get<any>(`/api/v1/ai/conversations/${convId}`);
      const convData: AIConversation = res?.conversation || res?.data || res;

      const loadedMessages: ChatMessage[] = (convData.messages || []).map((m: any) => {
        const isAssistant = m.role === 'ASSISTANT';
        const parsed = isAssistant
          ? extractFollowUpQuestionsFromText(m.content || '')
          : { displayText: m.content || '', followUps: [] };

        return {
          id: m.id,
          sender: isAssistant ? 'assistant' : 'user',
          text: parsed.displayText || m.content,
          timestamp: m.createdAt,
          provider: m.provider || undefined,
          model: m.model || undefined,
          latencyMs: typeof m.latencyMs === 'number' ? m.latencyMs : undefined,
          suggestedFollowUps: parsed.followUps,
        };
      });

      setMessages(loadedMessages);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not load conversation messages.');
    }
  };

  // Start new conversation
  const handleNewConversation = () => {
    activeAbortRef.current?.abort();
    activeAbortRef.current = null;
    setIsGenerating(false);
    setStreamStatusText(null);
    setActiveConversationId(null);
    setMessages([]);
    setInputPrompt('');
    setError(null);
  };

  // Stop / cancel in-flight streaming generation while keeping partial text safely
  const handleCancelGeneration = () => {
    if (!activeAbortRef.current) return;
    activeAbortRef.current.abort();
    activeAbortRef.current = null;
    setMessages((prev) =>
      prev.map((m) =>
        m.isStreaming
          ? {
              ...m,
              isStreaming: false,
              wasInterrupted: true,
              text: m.text || 'Generation stopped before completion.',
            }
          : m
      )
    );
    setIsGenerating(false);
    setStreamStatusText(null);
  };

  // Clear current view messages
  const handleClearMessages = () => {
    activeAbortRef.current?.abort();
    activeAbortRef.current = null;
    setIsGenerating(false);
    setStreamStatusText(null);
    setMessages([]);
    setInputPrompt('');
    setError(null);
  };

  // Delete conversation
  const handleDeleteConversation = async () => {
    if (!convToDelete) return;
    try {
      await api.delete(`/api/v1/ai/conversations/${convToDelete}`);
      setConversations((prev) => prev.filter((c) => c.id !== convToDelete));
      if (activeConversationId === convToDelete) {
        handleNewConversation();
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete conversation.');
    } finally {
      setConvToDelete(null);
    }
  };

  // Submit AI Request (supports optional overridePrompt for quick-starters or follow-ups)
  const isCoachMode =
    mode === 'STUDY_PLAN' ||
    mode === 'REVISION_QUESTIONS' ||
    mode === 'GAP_ANALYSIS' ||
    mode === 'PERFORMANCE_EXPLANATION' ||
    mode === 'COMPETENCY_GUIDANCE' ||
    mode === 'RECOMMENDATIONS';

  const handleSubmit = async (e?: React.FormEvent, overridePrompt?: string) => {
    if (e) e.preventDefault();
    const rawPrompt = (overridePrompt !== undefined ? overridePrompt : inputPrompt).trim();
    const defaultCoachPrompt =
      mode === 'RECOMMENDATIONS'
        ? 'Generate personalized next-step learning recommendations based on my progress and competencies.'
        : mode === 'STUDY_PLAN'
        ? 'Create a personalized study plan for my active learning goals.'
        : mode === 'REVISION_QUESTIONS'
        ? 'Generate revision questions targeting my weak areas.'
        : mode === 'GAP_ANALYSIS'
        ? 'Analyze my knowledge gaps using my real assessment results and feedback.'
        : mode === 'PERFORMANCE_EXPLANATION'
        ? 'Explain my recent assessment performance and recommended improvements.'
        : 'Provide employability skill-development guidance grounded in my competency profile.';
    const prompt = rawPrompt || (isCoachMode ? defaultCoachPrompt : '');
    if (!prompt || isGenerating || sendingRef.current) return;
    sendingRef.current = true;

    setError(null);
    setIsGenerating(true);
    setStreamStatusText('Preparing authorized course & lesson context...');

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: prompt,
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInputPrompt('');
    setLastFailedPrompt(prompt);

    const modelPayload =
      providerInfo.provider === 'ollama' && selectedModel ? selectedModel : undefined;

    try {
      let assistantMsg: ChatMessage | null = null;

      if (mode === 'CHAT') {
        // 1. Streaming Multi-turn Academic Chat (SSE with graceful JSON fallback)
        const streamMsgId = `ai-stream-${Date.now()}`;
        const abortController = new AbortController();
        activeAbortRef.current = abortController;

        setMessages((prev) => [
          ...prev,
          {
            id: streamMsgId,
            sender: 'assistant',
            text: '',
            timestamp: new Date().toISOString(),
            isStreaming: true,
            provider: providerInfo.provider,
            model: modelPayload || providerInfo.model,
          },
        ]);

        const token = tokenStorage.get();
        const response = await fetch('/api/v1/ai/chat/stream', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          credentials: 'include',
          signal: abortController.signal,
          body: JSON.stringify({
            message: prompt,
            courseId: selectedCourseId || undefined,
            lessonId: selectedLessonId || undefined,
            conversationId: activeConversationId || undefined,
            model: modelPayload,
            pageContext: 'AI Tutor Full Workspace',
          }),
        });

        const contentType = response.headers?.get?.('content-type') || '';

        if (!response.ok) {
          let errMsg = `AI service request failed (HTTP ${response.status}).`;
          let errCode: string | undefined;
          try {
            const errJson = await response.json();
            errMsg = errJson?.error?.message || errJson?.message || errMsg;
            errCode = errJson?.error?.code || errJson?.code;
          } catch {
            // ignore JSON parse failure
          }
          setMessages((prev) => prev.filter((m) => m.id !== streamMsgId));
          throw new Error(formatFriendlyAiError(errCode, errMsg));
        }

        if (contentType.includes('text/event-stream') && response.body) {
          const reader = response.body.getReader();
          const decoder = new TextDecoder();
          let sseBuffer = '';
          let doneReceived = false;

          const processEvent = (eventType: string, rawData: string) => {
            if (!rawData) return;
            let payload: any;
            try {
              payload = JSON.parse(rawData);
            } catch {
              return;
            }

            if (eventType === 'status') {
              setStreamStatusText(payload.message || 'Generating response...');
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === streamMsgId
                    ? {
                        ...m,
                        provider: payload.provider || m.provider,
                        model: payload.model || m.model,
                        sources: payload.sources || m.sources,
                      }
                    : m
                )
              );
            } else if (eventType === 'delta') {
              const deltaText = typeof payload.token === 'string' ? payload.token : '';
              if (deltaText) {
                setStreamStatusText(null);
                setMessages((prev) =>
                  prev.map((m) => (m.id === streamMsgId ? { ...m, text: m.text + deltaText } : m))
                );
              }
            } else if (eventType === 'done') {
              doneReceived = true;
              if (payload.conversationId) setActiveConversationId(payload.conversationId);
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === streamMsgId
                    ? {
                        ...m,
                        text: payload.answer || m.text || 'I am ready to help with your academic studies.',
                        isStreaming: false,
                        wasInterrupted: false,
                        provider: payload.provider,
                        model: payload.model,
                        latencyMs: payload.latencyMs,
                        ttftMs: payload.metrics?.ttftMs ?? null,
                        cacheHit: payload.metrics?.cacheHit,
                        sources: payload.sources || [],
                        isGroundedInCourseMaterial: payload.isGroundedInCourseMaterial,
                        suggestedFollowUps: payload.suggestedFollowUps || [],
                      }
                    : m
                )
              );
            } else if (eventType === 'error') {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === streamMsgId
                    ? {
                        ...m,
                        isStreaming: false,
                        wasInterrupted: Boolean(m.text),
                      }
                    : m
                )
              );
              throw new Error(
                formatFriendlyAiError(
                  payload.code,
                  payload.message || 'Streaming error from local AI provider.'
                )
              );
            }
          };

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            sseBuffer += decoder.decode(value, { stream: true });
            const blocks = sseBuffer.split('\n\n');
            sseBuffer = blocks.pop() ?? '';
            for (const block of blocks) {
              const lines = block.split('\n');
              let ev = 'message';
              let dataStr = '';
              for (const line of lines) {
                if (line.startsWith('event:')) ev = line.slice(6).trim();
                else if (line.startsWith('data:')) dataStr += line.slice(5).trim();
              }
              processEvent(ev, dataStr);
            }
          }

          if (!doneReceived && !abortController.signal.aborted) {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === streamMsgId
                  ? {
                      ...m,
                      isStreaming: false,
                      wasInterrupted: Boolean(m.text),
                      text: m.text || 'Connection closed unexpectedly before completion.',
                    }
                  : m
              )
            );
          }
        } else {
          // JSON fallback response (e.g. non-streaming proxies or test harnesses)
          const resJson = await response.json();
          const data = resJson?.data || resJson;
          if (data.conversationId) setActiveConversationId(data.conversationId);
          setMessages((prev) =>
            prev.map((m) =>
              m.id === streamMsgId
                ? {
                    ...m,
                    text: data.answer || data.reply || data.fullAnswer || 'I am ready to help with your academic studies.',
                    isStreaming: false,
                    provider: data.provider,
                    model: data.model,
                    latencyMs: data.latencyMs,
                    ttftMs: data.metrics?.ttftMs ?? null,
                    cacheHit: data.metrics?.cacheHit,
                    sources: data.sources || [],
                    isGroundedInCourseMaterial: data.isGroundedInCourseMaterial,
                    suggestedFollowUps: data.suggestedFollowUps || [],
                  }
                : m
            )
          );
        }
        activeAbortRef.current = null;
      } else if (mode === 'EXPLAIN') {
        // 2. Concept Breakdown
        const res = await api.post<any>('/api/v1/ai/explain', {
          concept: prompt,
          courseId: selectedCourseId || undefined,
          lessonId: selectedLessonId || undefined,
          conversationId: activeConversationId || undefined,
          model: modelPayload,
        });

        const data = res?.data || res;
        if (data.conversationId) setActiveConversationId(data.conversationId);

        let parsedExplanation = data.explanation;
        if (typeof parsedExplanation === 'string') {
          try {
            parsedExplanation = JSON.parse(parsedExplanation);
          } catch {
            // keep as text
          }
        }

        assistantMsg = {
          id: `ai-${Date.now()}`,
          sender: 'assistant',
          text: typeof parsedExplanation === 'string' ? parsedExplanation : `Explanation for: ${prompt}`,
          structuredExplanation: typeof parsedExplanation === 'object' ? parsedExplanation : undefined,
          provider: data.provider,
          model: data.model,
          latencyMs: data.latencyMs,
          timestamp: new Date().toISOString(),
          sources: data.sources || [],
        };
      } else if (mode === 'SUMMARIZE') {
        // 3. Summarization
        const res = await api.post<any>('/api/v1/ai/summarize', {
          content: prompt || undefined,
          courseId: selectedCourseId || undefined,
          lessonId: selectedLessonId || undefined,
          conversationId: activeConversationId || undefined,
          model: modelPayload,
        });

        const data = res?.data || res;
        if (data.conversationId) setActiveConversationId(data.conversationId);

        let parsedSummary = data.summary;
        if (typeof parsedSummary === 'string') {
          try {
            parsedSummary = JSON.parse(parsedSummary);
          } catch {
            // keep as text
          }
        }

        assistantMsg = {
          id: `ai-${Date.now()}`,
          sender: 'assistant',
          text: typeof parsedSummary === 'string' ? parsedSummary : 'Executive Summary & Learning Takeaways:',
          structuredSummary: typeof parsedSummary === 'object' ? parsedSummary : undefined,
          provider: data.provider,
          model: data.model,
          latencyMs: data.latencyMs,
          timestamp: new Date().toISOString(),
          sources: data.sources || [],
        };
      } else if (mode === 'PRACTICE') {
        // 4. Practice Quiz Generation
        const res = await api.post<any>('/api/v1/ai/generate-quiz', {
          topic: prompt,
          count: 3,
          courseId: selectedCourseId || undefined,
          lessonId: selectedLessonId || undefined,
          model: modelPayload,
        });

        const data = res?.data || res;
        const questionsList: PracticeQuizQuestion[] = data.questions || [];

        assistantMsg = {
          id: `ai-${Date.now()}`,
          sender: 'assistant',
          text: `Formative Practice Assessment: "${data.topic || prompt}"`,
          practiceQuestions: questionsList,
          provider: data.provider,
          model: data.model,
          latencyMs: data.latencyMs,
          sources: data.sources || [],
          timestamp: new Date().toISOString(),
        };
      } else {
        // 5. Guided Zero-Cost Learning Intelligence Coach
        const res = await api.post<any>('/api/v1/ai/coach', {
          mode,
          prompt: prompt || undefined,
          courseId: selectedCourseId || undefined,
          lessonId: selectedLessonId || undefined,
          conversationId: activeConversationId || undefined,
          count: 3,
          model: modelPayload,
        });

        const data = res?.data || res;
        if (data.conversationId) setActiveConversationId(data.conversationId);

        assistantMsg = {
          id: `ai-${Date.now()}`,
          sender: 'assistant',
          text: data.answer || 'Coaching analysis ready.',
          suggestedFollowUps: data.suggestedFollowUps || [],
          practiceQuestions: Array.isArray(data.questions) ? data.questions : undefined,
          isGroundedInCourseMaterial: data.isGroundedInCourseMaterial,
          provider: data.provider,
          model: data.model,
          latencyMs: data.latencyMs,
          sources: data.sources || [],
          timestamp: new Date().toISOString(),
        };
      }

      setLastFailedPrompt(null);
      if (assistantMsg) {
        setMessages((prev) => [...prev, assistantMsg!]);
      }
      fetchConversations();
    } catch (err: unknown) {
      if ((err as any)?.name === 'AbortError') {
        return;
      }
      setError(err instanceof Error ? err.message : 'The AI assistant encountered an error. Please try again.');
    } finally {
      activeAbortRef.current = null;
      sendingRef.current = false;
      setStreamStatusText(null);
      setIsGenerating(false);
    }
  };

  // Follow-up question one-click submission
  const handleFollowUpClick = (questionText: string) => {
    if (isGenerating) return;
    setInputPrompt(questionText);
    handleSubmit(undefined, questionText);
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-purple-900 via-indigo-900 to-slate-900 rounded-2xl p-6 sm:p-8 text-white shadow-md">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Badge variant="info" size="sm" className="bg-purple-500/30 text-purple-200 border-purple-400/30">
                <Sparkles className="w-3.5 h-3.5 mr-1" />
                24/7 AI Learning Assistant
              </Badge>
              <span className="text-xs text-slate-300">
                Grounded in Curriculum
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Academic AI Tutor
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-2xl">
              Ask academic questions, request deep concept breakdowns, summarize course readings, or generate formative practice tests.
            </p>
          </div>

          <Button
            variant="outline"
            size="sm"
            className="bg-white/10 text-white border-white/20 hover:bg-white/20 self-start md:self-auto"
            icon={<Plus className="w-4 h-4" />}
            onClick={handleNewConversation}
          >
            New Session
          </Button>
        </div>
      </div>

      {providerConfigured === false && (
        <Alert variant="warning" title="Local AI Service Unavailable">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span>
              {providerStatusMessage ||
                'The local Ollama AI Assistant is currently unavailable. Please start Ollama locally (no paid API fallback is used).'}
            </span>
            <Button
              size="xs"
              variant="outline"
              onClick={() => void checkProviderStatus()}
              className="shrink-0"
            >
              <RefreshCw className="w-3 h-3 mr-1" />
              Retry Connection
            </Button>
          </div>
        </Alert>
      )}

      {error && (
        <Alert variant="danger" onClose={() => setError(null)}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span>{error}</span>
            {lastFailedPrompt && (
              <Button
                size="sm"
                variant="outline"
                className="border-red-300 text-red-700 hover:bg-red-50 text-xs shrink-0 self-start sm:self-auto"
                onClick={() => {
                  setError(null);
                  void handleSubmit(undefined, lastFailedPrompt);
                }}
              >
                <RefreshCw className="w-3 h-3 mr-1" />
                Retry Question
              </Button>
            )}
          </div>
        </Alert>
      )}

      {/* Main Grid: Left Conversation History & Controls (4 cols), Right Chat Stream (8 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Mode Selector, Course Scope & Past Conversations (4 cols) */}
        <div className="lg:col-span-4 space-y-4">
          {/* Capability Mode Pills */}
          <Card className="border-slate-200">
            <CardHeader className="pb-3">
              <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-2">
                <Layers className="w-3.5 h-3.5" />
                Select Capability
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-1.5 pt-0">
              <button
                type="button"
                onClick={() => setMode('CHAT')}
                className={`w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-3 transition-colors ${
                  mode === 'CHAT'
                    ? 'bg-sky-600 text-white shadow-xs'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <MessageSquare className="w-4 h-4 shrink-0" />
                <div>
                  <p className="leading-tight">Academic Q&A</p>
                  <span className="text-[10px] opacity-80 font-normal">Multi-turn tutoring</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setMode('EXPLAIN')}
                className={`w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-3 transition-colors ${
                  mode === 'EXPLAIN'
                    ? 'bg-sky-600 text-white shadow-xs'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <HelpCircle className="w-4 h-4 shrink-0" />
                <div>
                  <p className="leading-tight">Explain Concept</p>
                  <span className="text-[10px] opacity-80 font-normal">Workplace examples</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setMode('SUMMARIZE')}
                className={`w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-3 transition-colors ${
                  mode === 'SUMMARIZE'
                    ? 'bg-sky-600 text-white shadow-xs'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <FileText className="w-4 h-4 shrink-0" />
                <div>
                  <p className="leading-tight">Summarize Content</p>
                  <span className="text-[10px] opacity-80 font-normal">Key takeaways & points</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setMode('PRACTICE')}
                className={`w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-3 transition-colors ${
                  mode === 'PRACTICE'
                    ? 'bg-sky-600 text-white shadow-xs'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Award className="w-4 h-4 shrink-0" />
                <div>
                  <p className="leading-tight">Practice Quiz Generator</p>
                  <span className="text-[10px] opacity-80 font-normal">Formative self-testing</span>
                </div>
              </button>

              <div className="pt-2 pb-1 border-t border-slate-100">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-1 mb-1">
                  Personal Intelligence Coach
                </p>
                {[
                  { id: 'STUDY_PLAN' as AIMode, label: 'Study Plan', sub: 'Personalized schedule & steps' },
                  { id: 'REVISION_QUESTIONS' as AIMode, label: 'Revision Questions', sub: 'Focused weak-area review' },
                  { id: 'GAP_ANALYSIS' as AIMode, label: 'Knowledge-Gap Analysis', sub: 'Based on real scores & feedback' },
                  { id: 'PERFORMANCE_EXPLANATION' as AIMode, label: 'Performance Review', sub: 'Why scores occurred & next fix' },
                  { id: 'COMPETENCY_GUIDANCE' as AIMode, label: 'Employability Guidance', sub: 'Skill behaviors & evidence' },
                  { id: 'RECOMMENDATIONS' as AIMode, label: 'Learning Recommendations', sub: 'Personalized next steps & priorities' },
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setMode(item.id)}
                    className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-3 transition-colors ${
                      mode === item.id
                        ? 'bg-purple-600 text-white shadow-xs'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <GraduationCap className="w-4 h-4 shrink-0" />
                    <div>
                      <p className="leading-tight">{item.label}</p>
                      <span className="text-[10px] opacity-80 font-normal">{item.sub}</span>
                    </div>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Course & Lesson Grounding Context */}
          <Card className="border-slate-200">
            <CardHeader className="pb-3">
              <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-2">
                <BookOpen className="w-3.5 h-3.5" />
                Course &amp; Lesson Context
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0 space-y-3">
              <Select
                aria-label="Filter course grounding"
                value={selectedCourseId}
                onChange={(e) => {
                  setSelectedCourseId(e.target.value);
                  setSelectedLessonId('');
                }}
                options={[
                  { value: '', label: 'General Academic Knowledge' },
                  ...courses.map((c: any) => ({
                    value: c.id || c.courseId,
                    label: c.title || c.courseTitle,
                  })),
                ]}
              />

              {selectedCourseId && courseLessons.length > 0 && (
                <Select
                  aria-label="Focus specific lesson"
                  value={selectedLessonId}
                  onChange={(e) => setSelectedLessonId(e.target.value)}
                  options={[
                    { value: '', label: 'All Modules (Smart Retrieval)' },
                    ...courseLessons.map((l) => ({
                      value: l.id,
                      label: `${l.moduleTitle} — ${l.title}`,
                    })),
                  ]}
                />
              )}

              {providerInfo.provider === 'ollama' &&
                providerInfo.installedModels &&
                providerInfo.installedModels.length > 1 && (
                  <div className="pt-2 border-t border-slate-100">
                    <label className="text-[11px] font-semibold text-slate-600 flex items-center gap-1.5 mb-1">
                      <Cpu className="w-3.5 h-3.5 text-purple-600" />
                      Local Model (Zero-Cost Ollama)
                    </label>
                    <Select
                      aria-label="Select local Ollama model"
                      value={selectedModel || providerInfo.model || ''}
                      onChange={(e) => {
                        setSelectedModel(e.target.value);
                        if (providerConfigured) {
                          void warmModelOnce(e.target.value);
                        }
                      }}
                      options={providerInfo.installedModels.map((m) => ({
                        value: m,
                        label: m.includes('3b')
                          ? `${m} (Recommended Fast)`
                          : m.includes('7b')
                          ? `${m} (Deep Analysis 7B)`
                          : m,
                      }))}
                    />
                  </div>
                )}
            </CardContent>
          </Card>

          {/* Past Conversation History */}
          <Card className="border-slate-200">
            <CardHeader className="pb-3 flex flex-row items-center justify-between">
              <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Session History
              </CardTitle>
              <Button
                variant="ghost"
                size="xs"
                onClick={fetchConversations}
                disabled={historyLoading}
                aria-label="Refresh conversations"
              >
                <RefreshCw className={`w-3 h-3 ${historyLoading ? 'animate-spin' : ''}`} />
              </Button>
            </CardHeader>
            <CardContent className="pt-0 space-y-1 max-h-[360px] overflow-y-auto">
              {conversations.length === 0 ? (
                <p className="text-xs text-slate-400 py-3 text-center italic">
                  No previous sessions saved.
                </p>
              ) : (
                conversations.map((c) => {
                  const isActive = activeConversationId === c.id;

                  return (
                    <div
                      key={c.id}
                      className={`group flex items-center justify-between px-3 py-2 rounded-lg text-xs transition-colors ${
                        isActive
                          ? 'bg-sky-50 text-sky-800 font-bold border border-sky-200'
                          : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectConversation(c.id)}
                        className="truncate text-left flex-1 mr-2"
                      >
                        <p className="truncate leading-snug">{c.title}</p>
                        <span className="text-[10px] text-slate-400 block font-normal">
                          {new Date(c.updatedAt).toLocaleDateString()}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setConvToDelete(c.id)}
                        className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-rose-600 transition"
                        aria-label={`Delete conversation ${c.title}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Chat Material Viewport (8 cols) */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl shadow-xs flex flex-col h-[750px] overflow-hidden">
          {/* Header of Active Stream */}
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-purple-600" />
              <h2 className="text-xs sm:text-sm font-bold text-slate-800">
                {mode === 'CHAT'
                  ? 'Academic Q&A Interaction'
                  : mode === 'EXPLAIN'
                  ? 'Concept Deep-Dive'
                  : mode === 'SUMMARIZE'
                  ? 'Reading & Curriculum Summarizer'
                  : mode === 'PRACTICE'
                  ? 'Formative Practice Assessment'
                  : mode.replace(/_/g, ' ')}
              </h2>
            </div>

            <div className="flex items-center gap-2 flex-wrap justify-end">
              {providerConfigured && (selectedModel || providerInfo.model) && (
                <Badge variant="success" size="sm" className="text-[10px] font-medium">
                  {(providerInfo.provider || 'ollama').toUpperCase()} · {selectedModel || providerInfo.model}
                </Badge>
              )}
              {selectedLessonId && (
                <Badge variant="info" size="sm" className="text-[10px]">
                  Lesson Focus Active
                </Badge>
              )}
              {messages.length > 0 && (
                <Button
                  variant="ghost"
                  size="xs"
                  onClick={handleClearMessages}
                  className="text-slate-500 hover:text-slate-800 text-[11px]"
                  aria-label="Clear active messages"
                >
                  Clear Screen
                </Button>
              )}
              {selectedCourseId && (
                <Badge variant="outline" size="sm" className="text-[10px]">
                  Course Context Active
                </Badge>
              )}
            </div>
          </div>

          {/* Chat Messages Body */}
          <div className="flex-1 p-6 overflow-y-auto space-y-6">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col justify-start max-w-2xl mx-auto py-4 space-y-6">
                <div className="text-center">
                  <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center mb-3 mx-auto">
                    <Sparkles className="w-6 h-6" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900">
                    {mode === 'CHAT'
                      ? 'Academic & Employability AI Assistant'
                      : mode === 'EXPLAIN'
                      ? 'Enter any academic concept to explore'
                      : mode === 'SUMMARIZE'
                      ? 'Course Reading & Curriculum Summarizer'
                      : 'Formative Practice Assessment Generator'}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 max-w-lg mx-auto leading-relaxed">
                    {mode === 'CHAT'
                      ? 'Select an area of focus below or ask any question about employability, communication, problem-solving, or your enrolled course.'
                      : mode === 'EXPLAIN'
                      ? 'Enter any concept (e.g. "Root Cause Analysis", "Active Listening") to receive simple definitions and workplace applications.'
                      : mode === 'SUMMARIZE'
                      ? 'Select an enrolled course to summarize its syllabus, or paste text to generate key points and recommended practices.'
                      : mode === 'PRACTICE'
                      ? 'Enter any topic to generate 3 multiple-choice practice questions with verified explanations.'
                      : 'Runs strictly against your local zero-cost Ollama model using your real enrolled courses, quiz scores, and competencies.'}
                  </p>
                  {!['CHAT', 'EXPLAIN', 'SUMMARIZE', 'PRACTICE'].includes(mode) && (
                    <div className="mt-4">
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        isLoading={isGenerating}
                        onClick={() =>
                          void handleSubmit(
                            undefined,
                            `Run ${mode.replace(/_/g, ' ').toLowerCase()} based on my verified LMS progress and courses.`
                          )
                        }
                      >
                        Run {mode.replace(/_/g, ' ')}
                      </Button>
                    </div>
                  )}
                </div>

                {mode === 'CHAT' && (() => {
                  const currentCourse = courses.find((c: any) => (c.id || c.courseId) === selectedCourseId);
                  const currentLesson = courseLessons.find((l) => l.id === selectedLessonId);
                  if (currentCourse) {
                    const cTitle = (currentCourse as any).title || (currentCourse as any).courseTitle || 'my course';
                    const lTitle = currentLesson?.title;
                    return (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            handleFollowUpClick(
                              lTitle
                                ? `Explain "${lTitle}" in "${cTitle}" clearly step by step with one workplace example.`
                                : `Summarise the main modules and key learning outcomes of "${cTitle}".`
                            )
                          }
                          className="text-left p-3 rounded-xl border border-slate-200 hover:border-purple-300 hover:bg-purple-50/50 transition group cursor-pointer"
                        >
                          <div className="flex items-center gap-2 mb-1">
                            <BookOpen className="w-4 h-4 text-sky-600" />
                            <span className="text-xs font-bold text-slate-800 group-hover:text-sky-700">
                              {lTitle ? 'Explain Current Lesson' : 'Course Syllabus Overview'}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 line-clamp-2">
                            {lTitle
                              ? `Step-by-step breakdown of ${lTitle}.`
                              : `Overview of modules and outcomes for ${cTitle}.`}
                          </p>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            handleFollowUpClick(
                              lTitle
                                ? 'Summarise the current module and explain how the lessons connect.'
                                : `What are the core practical takeaways and assessment priorities for "${cTitle}"?`
                            )
                          }
                          className="text-left p-3 rounded-xl border border-slate-200 hover:border-purple-300 hover:bg-purple-50/50 transition group cursor-pointer"
                        >
                          <div className="flex items-center gap-2 mb-1">
                            <Layers className="w-4 h-4 text-purple-600" />
                            <span className="text-xs font-bold text-slate-800 group-hover:text-purple-700">
                              {lTitle ? 'Module Summary' : 'Assessment Readiness'}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 line-clamp-2">
                            {lTitle
                              ? 'Review sibling lessons and module goals together.'
                              : 'Key exam concepts and practical focus areas.'}
                          </p>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            handleFollowUpClick(
                              lTitle
                                ? `Give me a practical real-world scenario applying "${lTitle}".`
                                : `Give me a practical workplace example related to "${cTitle}".`
                            )
                          }
                          className="text-left p-3 rounded-xl border border-slate-200 hover:border-purple-300 hover:bg-purple-50/50 transition group cursor-pointer"
                        >
                          <div className="flex items-center gap-2 mb-1">
                            <Lightbulb className="w-4 h-4 text-amber-600" />
                            <span className="text-xs font-bold text-slate-800 group-hover:text-amber-700">
                              Practical Workplace Example
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 line-clamp-2">
                            See how these concepts work in an organizational scenario.
                          </p>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            handleFollowUpClick(
                              lTitle
                                ? `Test my understanding of "${lTitle}" with 3 short practice questions.`
                                : `Generate 3 formative practice questions with explanations for "${cTitle}".`
                            )
                          }
                          className="text-left p-3 rounded-xl border border-slate-200 hover:border-purple-300 hover:bg-purple-50/50 transition group cursor-pointer"
                        >
                          <div className="flex items-center gap-2 mb-1">
                            <GraduationCap className="w-4 h-4 text-emerald-600" />
                            <span className="text-xs font-bold text-slate-800 group-hover:text-emerald-700">
                              Quick Self-Check Quiz
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 line-clamp-2">
                            Check your comprehension before taking module quizzes.
                          </p>
                        </button>
                      </div>
                    );
                  }
                  return (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        handleFollowUpClick(
                          'Help me prepare a strong answer using the STAR method (Situation, Task, Action, Result) for the interview question: "Tell me about a time you handled a difficult project conflict."'
                        )
                      }
                      className="text-left p-3 rounded-xl border border-slate-200 hover:border-purple-300 hover:bg-purple-50/50 transition group cursor-pointer"
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <Briefcase className="w-4 h-4 text-purple-600" />
                        <span className="text-xs font-bold text-slate-800 group-hover:text-purple-700">
                          Interview Prep (STAR)
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 line-clamp-2">
                        Practice answering behavioral interview questions using the STAR framework.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        handleFollowUpClick(
                          'How can I rewrite my problem-solving bullet points on my CV to showcase measurable impact and active verbs?'
                        )
                      }
                      className="text-left p-3 rounded-xl border border-slate-200 hover:border-purple-300 hover:bg-purple-50/50 transition group cursor-pointer"
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <Award className="w-4 h-4 text-indigo-600" />
                        <span className="text-xs font-bold text-slate-800 group-hover:text-indigo-700">
                          CV & Career Guidance
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 line-clamp-2">
                        Formulate impact-driven resume bullet points with quantifiable achievements.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        handleFollowUpClick(
                          'How can I communicate assertively with stakeholders about unrealistic deadlines without sounding defensive?'
                        )
                      }
                      className="text-left p-3 rounded-xl border border-slate-200 hover:border-purple-300 hover:bg-purple-50/50 transition group cursor-pointer"
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <MessageSquare className="w-4 h-4 text-sky-600" />
                        <span className="text-xs font-bold text-slate-800 group-hover:text-sky-700">
                          Communication Skills
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 line-clamp-2">
                        Master assertive workplace communication, active listening, and difficult conversations.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        handleFollowUpClick(
                          'Explain Tuckman\'s stages of team development (Forming, Storming, Norming, Performing) and how a team leader can resolve the Storming phase.'
                        )
                      }
                      className="text-left p-3 rounded-xl border border-slate-200 hover:border-purple-300 hover:bg-purple-50/50 transition group cursor-pointer"
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <Users className="w-4 h-4 text-emerald-600" />
                        <span className="text-xs font-bold text-slate-800 group-hover:text-emerald-700">
                          Teamwork & Leadership
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 line-clamp-2">
                        Explore psychological safety, cross-functional collaboration, and team dynamics.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        handleFollowUpClick(
                          'Walk me through using the 5 Whys root cause analysis to diagnose an operational failure in a corporate team.'
                        )
                      }
                      className="text-left p-3 rounded-xl border border-slate-200 hover:border-purple-300 hover:bg-purple-50/50 transition group cursor-pointer"
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <Lightbulb className="w-4 h-4 text-amber-600" />
                        <span className="text-xs font-bold text-slate-800 group-hover:text-amber-700">
                          Problem-Solving (5 Whys)
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 line-clamp-2">
                        Apply root cause analysis, hypothesis testing, and systematic problem resolution.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        handleFollowUpClick(
                          'Explain cognitive biases (confirmation bias and sunk cost fallacy) with simple everyday analogies and workplace examples.'
                        )
                      }
                      className="text-left p-3 rounded-xl border border-slate-200 hover:border-purple-300 hover:bg-purple-50/50 transition group cursor-pointer"
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <HelpCircle className="w-4 h-4 text-teal-600" />
                        <span className="text-xs font-bold text-slate-800 group-hover:text-teal-700">
                          Difficult Concept Simplifier
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 line-clamp-2">
                        Break down complex theoretical models using plain language and analogies.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        handleFollowUpClick(
                          'Generate a focused 4-point revision checklist for my enrolled course modules and critical thinking principles.'
                        )
                      }
                      className="text-left p-3 rounded-xl border border-slate-200 hover:border-purple-300 hover:bg-purple-50/50 transition group cursor-pointer"
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <GraduationCap className="w-4 h-4 text-rose-600" />
                        <span className="text-xs font-bold text-slate-800 group-hover:text-rose-700">
                          Revision Assistance
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 line-clamp-2">
                        Rapid review checklists, key concepts recap, and formative self-assessments.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        handleFollowUpClick(
                          selectedCourseId
                            ? 'Summarize the main themes, modules, and key learning outcomes of my currently enrolled course.'
                            : 'What are the foundational employability habits and professional behaviors expected in modern workplaces?'
                        )
                      }
                      className="text-left p-3 rounded-xl border border-slate-200 hover:border-purple-300 hover:bg-purple-50/50 transition group cursor-pointer"
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <BookOpen className="w-4 h-4 text-blue-600" />
                        <span className="text-xs font-bold text-slate-800 group-hover:text-blue-700">
                          {selectedCourseId ? 'Course Curriculum Summary' : 'Employability Guidance'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 line-clamp-2">
                        {selectedCourseId
                          ? 'Review grounded syllabus content from the LMS database.'
                          : 'Explore core vocational competencies and professional growth.'}
                      </p>
                    </button>
                  </div>
                  );
                })()}
              </div>
            ) : (
              messages.map((m) => {
                const isUser = m.sender === 'user';

                return (
                  <div
                    key={m.id}
                    className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
                  >
                    {!isUser && (
                      <div className="w-8 h-8 rounded-full bg-purple-100 text-purple-700 flex items-center justify-center shrink-0 text-xs font-bold">
                        AI
                      </div>
                    )}

                    <div
                      className={`max-w-[85%] rounded-2xl px-5 py-4 text-xs sm:text-sm leading-relaxed ${
                        isUser
                          ? 'bg-sky-600 text-white rounded-br-xs'
                          : 'bg-slate-50 border border-slate-200 text-slate-800 rounded-bl-xs'
                      }`}
                    >
                      {/* Safe Plain Text Render (No Executable HTML) */}
                      <p className="whitespace-pre-line font-normal">
                        {m.text || (m.isStreaming ? 'Connecting to tutor...' : '')}
                        {m.isStreaming && (
                          <span className="inline-block w-1.5 h-4 ml-1 bg-purple-600 align-middle animate-pulse" />
                        )}
                      </p>

                      {!isUser && m.wasInterrupted && (
                        <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                          <span>Stream stopped early — partial response preserved.</span>
                          {lastFailedPrompt && (
                            <Button
                              size="xs"
                              variant="outline"
                              onClick={() => void handleSubmit(undefined, lastFailedPrompt)}
                            >
                              Retry
                            </Button>
                          )}
                        </div>
                      )}

                      {!isUser && !m.isStreaming && (
                        <div className="mt-2 pt-2 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-500">
                          <div className="flex flex-wrap items-center gap-2">
                            {(m.ttftMs || m.latencyMs) && (
                              <span className="inline-flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                {m.ttftMs ? `First token: ${(m.ttftMs / 1000).toFixed(1)}s · ` : ''}
                                Total: {((m.latencyMs || 0) / 1000).toFixed(1)}s
                              </span>
                            )}
                            {m.model && <span>· {m.model}</span>}
                            {m.cacheHit && <span>· Cached Context</span>}
                            {m.timestamp && (
                              <span>
                                ·{' '}
                                {new Date(m.timestamp).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            )}
                          </div>
                          {m.text && (
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard?.writeText?.(m.text).catch(() => {});
                                setCopiedMsgId(m.id);
                                window.setTimeout(() => setCopiedMsgId(null), 1800);
                              }}
                              className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-sky-700"
                              aria-label="Copy response"
                            >
                              {copiedMsgId === m.id ? (
                                <>
                                  <Check className="w-3 h-3 text-emerald-600" />
                                  Copied
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3" />
                                  Copy
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      )}

                      {/* Render Structured Explanation Card */}
                      {m.structuredExplanation && (
                        <div className="mt-4 pt-4 border-t border-slate-200 space-y-3 text-xs">
                          {m.structuredExplanation.definition && (
                            <div className="p-3 rounded-lg bg-white border border-slate-200">
                              <strong className="text-slate-900 block mb-1">Definition:</strong>
                              <span className="text-slate-700 leading-relaxed">
                                {m.structuredExplanation.definition}
                              </span>
                            </div>
                          )}

                          {m.structuredExplanation.workplaceExample && (
                            <div className="p-3 rounded-lg bg-amber-50/70 border border-amber-200 text-amber-950">
                              <strong className="block mb-1 text-amber-900">Workplace Application:</strong>
                              <span className="leading-relaxed">
                                {m.structuredExplanation.workplaceExample}
                              </span>
                            </div>
                          )}

                          {m.structuredExplanation.practicalExercise && (
                            <div className="p-3 rounded-lg bg-emerald-50/70 border border-emerald-200 text-emerald-950">
                              <strong className="block mb-1 text-emerald-900">Practical Exercise:</strong>
                              <span className="leading-relaxed">
                                {m.structuredExplanation.practicalExercise}
                              </span>
                            </div>
                          )}

                          {m.structuredExplanation.keyTakeaways && (
                            <div className="p-3 rounded-lg bg-sky-50/70 border border-sky-200 text-sky-950">
                              <strong className="block mb-1 text-sky-900">Key Takeaways:</strong>
                              <ul className="list-disc list-inside space-y-1">
                                {m.structuredExplanation.keyTakeaways.map((t, idx) => (
                                  <li key={idx}>{t}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Render Structured Summary Card */}
                      {m.structuredSummary && (
                        <div className="mt-4 pt-4 border-t border-slate-200 space-y-3 text-xs">
                          {(m.structuredSummary.summary || m.structuredSummary.overview) && (
                            <div className="p-3 rounded-lg bg-white border border-slate-200">
                              <strong className="text-slate-900 block mb-1">Executive Summary:</strong>
                              <span className="text-slate-700 leading-relaxed">
                                {m.structuredSummary.summary || m.structuredSummary.overview}
                              </span>
                            </div>
                          )}

                          {m.structuredSummary.keyPoints && m.structuredSummary.keyPoints.length > 0 && (
                            <div className="p-3 rounded-lg bg-slate-100 border border-slate-200">
                              <strong className="text-slate-900 block mb-1">Key Principles & Takeaways:</strong>
                              <ul className="list-disc list-inside space-y-1 text-slate-700">
                                {m.structuredSummary.keyPoints.map((kp, idx) => (
                                  <li key={idx}>{kp}</li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {(m.structuredSummary.recommendedPractice || m.structuredSummary.actionableTakeaways) && (
                            <div className="p-3 rounded-lg bg-emerald-50/70 border border-emerald-200 text-emerald-950">
                              <strong className="block mb-1 text-emerald-900">Recommended Action Item:</strong>
                              <span className="leading-relaxed">
                                {typeof m.structuredSummary.recommendedPractice === 'string'
                                  ? m.structuredSummary.recommendedPractice
                                  : Array.isArray(m.structuredSummary.actionableTakeaways)
                                  ? m.structuredSummary.actionableTakeaways.join(', ')
                                  : ''}
                              </span>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Render Practice Questions clearly labeled */}
                      {m.practiceQuestions && m.practiceQuestions.length > 0 && (
                        <div className="mt-4 pt-4 border-t border-slate-200 space-y-4">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-amber-700 bg-amber-50 p-2 rounded-lg border border-amber-200">
                            <Info className="w-4 h-4 shrink-0" />
                            <span>AI Formative Self-Study Questions (Not Graded)</span>
                          </div>

                          {m.practiceQuestions.map((pq, qIdx) => {
                            const selected = practiceAnswers[qIdx];
                            const revealed = showPracticeAnswers[qIdx];

                            return (
                              <div
                                key={qIdx}
                                className="p-4 rounded-xl border border-slate-200 bg-white space-y-3 text-xs"
                              >
                                <p className="font-bold text-slate-900 text-xs sm:text-sm">
                                  {qIdx + 1}. {pq.questionText}
                                </p>

                                <div className="space-y-1.5">
                                  {pq.options.map((opt, oIdx) => {
                                    const isChosen = selected === opt;
                                    const isCorrect = opt === pq.correctAnswer;

                                    let optionStyle =
                                      'border-slate-200 hover:bg-slate-50 text-slate-800';
                                    if (revealed) {
                                      if (isCorrect) {
                                        optionStyle =
                                          'bg-emerald-50 border-emerald-400 text-emerald-950 font-bold';
                                      } else if (isChosen) {
                                        optionStyle =
                                          'bg-rose-50 border-rose-300 text-rose-950';
                                      }
                                    } else if (isChosen) {
                                      optionStyle =
                                        'bg-sky-50 border-sky-400 text-sky-950 font-semibold';
                                    }

                                    return (
                                      <button
                                        key={oIdx}
                                        type="button"
                                        onClick={() => {
                                          setPracticeAnswers((prev) => ({
                                            ...prev,
                                            [qIdx]: opt,
                                          }));
                                        }}
                                        className={`w-full text-left p-2.5 rounded-lg border flex items-center justify-between text-xs transition-colors ${optionStyle}`}
                                      >
                                        <span>{opt}</span>
                                        {revealed && isCorrect && (
                                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                        )}
                                        {revealed && isChosen && !isCorrect && (
                                          <XCircle className="w-3.5 h-3.5 text-rose-500" />
                                        )}
                                      </button>
                                    );
                                  })}
                                </div>

                                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                                  <Button
                                    variant="ghost"
                                    size="xs"
                                    onClick={() => {
                                      setShowPracticeAnswers((prev) => ({
                                        ...prev,
                                        [qIdx]: !prev[qIdx],
                                      }));
                                    }}
                                  >
                                    {revealed ? 'Hide Explanation' : 'Check Answer & Explanation'}
                                  </Button>
                                </div>

                                {revealed && (
                                  <div className="p-3 rounded-lg bg-sky-50 border border-sky-100 text-[11px] text-sky-900 leading-relaxed">
                                    <strong className="block mb-0.5">Verified Explanation:</strong>
                                    {pq.explanation}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* Render Citations / Course References */}
                      {!isUser && m.sources && m.sources.length > 0 && (
                        <div className="mt-3 pt-3 border-t border-slate-200 text-xs">
                          <div className="flex items-center gap-1.5 font-semibold text-slate-700 mb-1.5">
                            <BookOpen className="w-3.5 h-3.5 text-purple-600" />
                            <span>Referenced Course Materials:</span>
                          </div>
                          <ul className="list-disc list-inside space-y-1 text-slate-600 pl-1">
                            {m.sources.map((src, sIdx) => (
                              <li key={sIdx}>
                                <span className="font-medium text-slate-800">{src.title}</span>
                                {src.ref && <span className="text-slate-500 text-[11px] ml-1.5">({src.ref})</span>}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {!isUser && m.isGroundedInCourseMaterial === false && (
                        <div className="mt-2 text-[11px] text-slate-500 italic">
                          This response is based on general vocational knowledge rather than specific verified course materials.
                        </div>
                      )}

                      {/* Render Suggested Follow-up Questions (Feature 13) */}
                      {!isUser && m.suggestedFollowUps && m.suggestedFollowUps.length > 0 && (
                        <div className="mt-4 pt-3 border-t border-slate-200">
                          <span className="text-[11px] font-bold text-purple-800 flex items-center gap-1.5 mb-2">
                            <Sparkles className="w-3.5 h-3.5 text-purple-600" />
                            Suggested Follow-up Questions (Click to continue):
                          </span>
                          <div className="flex flex-col sm:flex-row flex-wrap gap-2">
                            {m.suggestedFollowUps.map((q, qIdx) => (
                              <button
                                key={qIdx}
                                type="button"
                                disabled={isGenerating}
                                onClick={() => handleFollowUpClick(q)}
                                className="text-left text-xs bg-purple-50/90 hover:bg-purple-100 text-purple-900 border border-purple-200 rounded-xl px-3 py-2 transition flex items-center justify-between gap-2 group cursor-pointer shadow-2xs"
                              >
                                <span>{q}</span>
                                <ArrowRight className="w-3 h-3 text-purple-400 group-hover:text-purple-700 shrink-0" />
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {isUser && (
                      <div className="w-8 h-8 rounded-full bg-sky-100 text-sky-700 flex items-center justify-center shrink-0 text-xs font-bold">
                        Me
                      </div>
                    )}
                  </div>
                );
              })
            )}

            {isGenerating && (Boolean(streamStatusText) || mode !== 'CHAT') && (
              <div className="flex gap-3 justify-start">
                <div className="w-8 h-8 rounded-full bg-purple-100 text-purple-700 flex items-center justify-center shrink-0 text-xs font-bold">
                  AI
                </div>
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center gap-3">
                  <LoadingSpinner
                    size="sm"
                    message={`${
                      streamStatusText ||
                      'Analyzing authorized learning material & streaming response...'
                    }${elapsedMs > 0 ? ` (${(elapsedMs / 1000).toFixed(1)}s)` : ''}`}
                  />
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Prompt Submission Input Box */}
          <div className="p-4 bg-slate-50 border-t border-slate-200">
            <form onSubmit={handleSubmit} className="space-y-1.5">
              <div className="flex items-end gap-2">
                <textarea
                  rows={inputPrompt.includes('\n') || inputPrompt.length > 90 ? 3 : 2}
                  maxLength={4000}
                  aria-label="Academic AI Tutor prompt input"
                  placeholder={
                    mode === 'CHAT'
                      ? 'Ask an academic question or request guidance, examples, or hints... (Enter to send, Shift+Enter for new line)'
                      : mode === 'EXPLAIN'
                      ? 'Enter concept to explain (e.g. Shared Responsibility Model)...'
                      : mode === 'SUMMARIZE'
                      ? 'Paste reading content or request lesson/course summary...'
                      : mode === 'PRACTICE'
                      ? 'Enter topic for practice questions (e.g. Azure Identity)...'
                      : 'Optional custom focus (or click Send to analyze your real LMS records)...'
                  }
                  value={inputPrompt}
                  onChange={(e) => setInputPrompt(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      if ((inputPrompt.trim() || isCoachMode) && !isGenerating) {
                        void handleSubmit();
                      }
                    }
                  }}
                  disabled={isGenerating}
                  className="flex-1 resize-none rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500 disabled:opacity-60"
                />

                {isGenerating && mode === 'CHAT' ? (
                  <Button
                    type="button"
                    variant="danger"
                    size="md"
                    onClick={handleCancelGeneration}
                    icon={<Square className="w-3.5 h-3.5" />}
                    className="shrink-0"
                  >
                    Stop
                  </Button>
                ) : (
                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    isLoading={isGenerating}
                    disabled={(!inputPrompt.trim() && !isCoachMode) || isGenerating}
                    icon={<Send className="w-4 h-4" />}
                    className="shrink-0"
                  >
                    Send
                  </Button>
                )}
              </div>
              {inputPrompt.length > 600 && (
                <p className="text-[11px] text-slate-400 text-right">
                  {inputPrompt.length}/4000 characters
                </p>
              )}
            </form>
          </div>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(convToDelete)}
        onClose={() => setConvToDelete(null)}
        title="Delete Session History"
        description="Are you sure you want to delete this interaction session? This cannot be undone."
        size="sm"
      >
        <div className="flex items-center justify-end gap-2 pt-4">
          <Button variant="outline" size="sm" onClick={() => setConvToDelete(null)}>
            Cancel
          </Button>
          <Button variant="danger" size="sm" onClick={handleDeleteConversation}>
            Delete Session
          </Button>
        </div>
      </Modal>
    </div>
  );
};
