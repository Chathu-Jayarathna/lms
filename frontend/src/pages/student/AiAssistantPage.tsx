import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { api } from '../../services/api';
import { Course, AIConversation, PracticeQuizQuestion } from '../../types/lms';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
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
} from 'lucide-react';

type AIMode = 'CHAT' | 'EXPLAIN' | 'SUMMARIZE' | 'PRACTICE';

interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  structuredExplanation?: {
    definition?: string;
    workplaceExample?: string;
    keyTakeaways?: string[];
  };
  structuredSummary?: {
    overview?: string;
    keyPoints?: string[];
    actionableTakeaways?: string[];
  };
  practiceQuestions?: PracticeQuizQuestion[];
}

export const AiAssistantPage: React.FC = () => {
  const location = useLocation();

  // Mode selection
  const [mode, setMode] = useState<AIMode>('CHAT');
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string>('');

  // Conversation history
  const [conversations, setConversations] = useState<AIConversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Chat message stream
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputPrompt, setInputPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Practice quiz interactive answers state: map of qIndex -> selectedOption
  const [practiceAnswers, setPracticeAnswers] = useState<Record<number, string>>({});
  const [showPracticeAnswers, setShowPracticeAnswers] = useState<Record<number, boolean>>({});

  // Deletion modal
  const [convToDelete, setConvToDelete] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Scroll to bottom
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView?.({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isGenerating]);

  // Load context from router state if available
  useEffect(() => {
    const state = location.state as any;
    if (state?.courseId) {
      setSelectedCourseId(state.courseId);
    }
    if (state?.lessonTitle) {
      setInputPrompt(`Help me understand lesson "${state.lessonTitle}".`);
    }
  }, [location.state]);

  // Fetch enrolled courses for context binding
  const fetchEnrolledCourses = async () => {
    try {
      const res = await api.get<any>('/api/v1/student/courses');
      const items = Array.isArray(res) ? res : res?.courses || res?.data || [];
      setCourses(items);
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

      const loadedMessages: ChatMessage[] = (convData.messages || []).map((m) => ({
        id: m.id,
        sender: m.role === 'USER' ? 'user' : 'assistant',
        text: m.content,
        timestamp: m.createdAt,
      }));

      setMessages(loadedMessages);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not load conversation messages.');
    }
  };

  // Start new conversation
  const handleNewConversation = () => {
    setActiveConversationId(null);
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

  // Submit AI Request
  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const prompt = inputPrompt.trim();
    if (!prompt || isGenerating) return;

    setError(null);
    setIsGenerating(true);

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: prompt,
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInputPrompt('');

    try {
      let assistantMsg: ChatMessage;

      if (mode === 'CHAT') {
        // 1. Multi-turn Academic Chat
        const res = await api.post<any>('/api/v1/ai/chat', {
          message: prompt,
          courseId: selectedCourseId || undefined,
          conversationId: activeConversationId || undefined,
        });

        const data = res?.data || res;
        if (data.conversationId) setActiveConversationId(data.conversationId);

        assistantMsg = {
          id: `ai-${Date.now()}`,
          sender: 'assistant',
          text: data.answer || 'I am ready to help with your academic studies.',
          timestamp: new Date().toISOString(),
        };
      } else if (mode === 'EXPLAIN') {
        // 2. Concept Breakdown
        const res = await api.post<any>('/api/v1/ai/explain', {
          concept: prompt,
          courseId: selectedCourseId || undefined,
          conversationId: activeConversationId || undefined,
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
          timestamp: new Date().toISOString(),
        };
      } else if (mode === 'SUMMARIZE') {
        // 3. Summarization
        const res = await api.post<any>('/api/v1/ai/summarize', {
          content: prompt,
          conversationId: activeConversationId || undefined,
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
          text: typeof parsedSummary === 'string' ? parsedSummary : 'Key points and actionable takeaways:',
          structuredSummary: typeof parsedSummary === 'object' ? parsedSummary : undefined,
          timestamp: new Date().toISOString(),
        };
      } else {
        // 4. Practice Quiz Generation
        const res = await api.post<any>('/api/v1/ai/generate-quiz', {
          topic: prompt,
          count: 3,
          courseId: selectedCourseId || undefined,
        });

        const data = res?.data || res;
        const questionsList: PracticeQuizQuestion[] = data.questions || [];

        assistantMsg = {
          id: `ai-${Date.now()}`,
          sender: 'assistant',
          text: `Formative Practice Assessment: "${data.topic || prompt}"`,
          practiceQuestions: questionsList,
          timestamp: new Date().toISOString(),
        };
      }

      setMessages((prev) => [...prev, assistantMsg]);
      fetchConversations();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'The AI assistant encountered an error. Please try again.');
    } finally {
      setIsGenerating(false);
    }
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

      {error && (
        <Alert variant="danger" onClose={() => setError(null)}>
          {error}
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
            </CardContent>
          </Card>

          {/* Course Context Filter */}
          <Card className="border-slate-200">
            <CardHeader className="pb-3">
              <CardTitle className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-2">
                <BookOpen className="w-3.5 h-3.5" />
                Course Grounding
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              <select
                aria-label="Filter course grounding"
                value={selectedCourseId}
                onChange={(e) => setSelectedCourseId(e.target.value)}
                className="w-full text-xs font-medium rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-800 shadow-xs focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500"
              >
                <option value="">General Academic Knowledge</option>
                {courses.map((c: any) => {
                  const id = c.id || c.courseId;
                  const title = c.title || c.courseTitle;
                  return (
                    <option key={id} value={id}>
                      {title}
                    </option>
                  );
                })}
              </select>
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
                  ? 'Reading Summarizer'
                  : 'Formative Practice Assessment'}
              </h2>
            </div>

            {selectedCourseId && (
              <Badge variant="outline" size="sm" className="text-[10px]">
                Course Context Active
              </Badge>
            )}
          </div>

          {/* Chat Messages Body */}
          <div className="flex-1 p-6 overflow-y-auto space-y-6">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto py-12">
                <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center mb-4">
                  <Sparkles className="w-6 h-6" />
                </div>
                <h3 className="text-base font-bold text-slate-900">
                  {mode === 'CHAT'
                    ? 'How can I assist your learning today?'
                    : mode === 'EXPLAIN'
                    ? 'Enter any academic concept to explore'
                    : mode === 'SUMMARIZE'
                    ? 'Paste course materials to generate an overview'
                    : 'Generate practice quiz questions for self-study'}
                </h3>
                <p className="text-xs text-slate-500 mt-2 leading-relaxed">
                  {mode === 'CHAT'
                    ? 'Ask questions about complex theories, practical workplace skills, or exam preparation tips.'
                    : mode === 'EXPLAIN'
                    ? 'Provide a term such as "Confirmation Bias" or "Root Cause Analysis" for clear definitions and workplace applications.'
                    : mode === 'SUMMARIZE'
                    ? 'Submit long textbook passages or lecture notes to extract bulleted summaries and actionable takeaways.'
                    : 'Enter any curriculum topic to produce 3 interactive multiple-choice questions with verified explanations.'}
                </p>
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
                      <p className="whitespace-pre-line font-normal">{m.text}</p>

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
                          {m.structuredSummary.overview && (
                            <div className="p-3 rounded-lg bg-white border border-slate-200">
                              <strong className="text-slate-900 block mb-1">Executive Overview:</strong>
                              <span>{m.structuredSummary.overview}</span>
                            </div>
                          )}

                          {m.structuredSummary.keyPoints && (
                            <div className="p-3 rounded-lg bg-slate-100 border border-slate-200">
                              <strong className="text-slate-900 block mb-1">Key Principles:</strong>
                              <ul className="list-disc list-inside space-y-1">
                                {m.structuredSummary.keyPoints.map((kp, idx) => (
                                  <li key={idx}>{kp}</li>
                                ))}
                              </ul>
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

            {isGenerating && (
              <div className="flex gap-3 justify-start">
                <div className="w-8 h-8 rounded-full bg-purple-100 text-purple-700 flex items-center justify-center shrink-0 text-xs font-bold">
                  AI
                </div>
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                  <LoadingSpinner size="sm" message="Analyzing learning material & reasoning..." />
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Prompt Submission Input Box */}
          <div className="p-4 bg-slate-50 border-t border-slate-200">
            <form onSubmit={handleSubmit} className="flex gap-2">
              <Input
                placeholder={
                  mode === 'CHAT'
                    ? 'Ask an academic question or request guidance...'
                    : mode === 'EXPLAIN'
                    ? 'Enter concept to explain (e.g. Cognitive Biases)...'
                    : mode === 'SUMMARIZE'
                    ? 'Paste reading content or request course summary...'
                    : 'Enter topic for practice questions (e.g. 5 Whys)...'
                }
                value={inputPrompt}
                onChange={(e) => setInputPrompt(e.target.value)}
                disabled={isGenerating}
                fullWidth
              />

              <Button
                type="submit"
                variant="primary"
                size="md"
                isLoading={isGenerating}
                disabled={!inputPrompt.trim() || isGenerating}
                icon={<Send className="w-4 h-4" />}
              >
                Send
              </Button>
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
