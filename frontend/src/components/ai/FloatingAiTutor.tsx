import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAiTutorDrawer } from '../../context/AiTutorContext';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import {
  Sparkles,
  X,
  Send,
  Square,
  Plus,
  Copy,
  Check,
  RefreshCw,
  ExternalLink,
  BookOpen,
  Cpu,
  AlertCircle,
  MessageSquare,
} from 'lucide-react';

const QUICK_PROMPTS_LMS = [
  'How do I submit my assignment?',
  'Where can I see my course progress?',
  'How does programme enrollment approval work?',
  'Give me study guidance for my enrolled courses.',
];

export const FloatingAiTutor: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    isOpen,
    openDrawer,
    closeDrawer,
    messages,
    conversations,
    activeConversationId,
    selectedCourseId,
    setSelectedCourseId,
    selectedLessonId,
    setSelectedLessonId,
    enrolledCourses,
    courseLessons,
    installedModels,
    selectedModel,
    setSelectedModel,
    elapsedMs,
    pageContextLabel,
    providerHealth,
    isGenerating,
    streamStatusText,
    error,
    clearError,
    sendMessage,
    stopGeneration,
    retryLastFailed,
    lastFailedPrompt,
    startNewConversation,
    selectConversation,
  } = useAiTutorDrawer();

  const [draft, setDraft] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView?.({ behavior: 'smooth' });
    }
  }, [isOpen, messages, isGenerating]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeDrawer();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 80);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.clearTimeout(focusTimer);
    };
  }, [isOpen, closeDrawer]);

  // Do not clutter the dedicated full-page AI Assistant route
  if (location.pathname.startsWith('/student/ai')) {
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || isGenerating) return;
    const text = draft.trim();
    setDraft('');
    await sendMessage(text);
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard fallback ignored cleanly
    }
  };

  const activeCourseTitle = enrolledCourses.find((c) => c.id === selectedCourseId)?.title;
  const activeLessonTitle = courseLessons.find((l) => l.id === selectedLessonId)?.title;

  const quickPrompts = activeLessonTitle
    ? [
        `Explain "${activeLessonTitle}" step by step.`,
        'Summarise this module clearly.',
        `Give me a practical workplace example of "${activeLessonTitle}".`,
        'Quiz me with 3 practice questions on this lesson.',
      ]
    : activeCourseTitle
    ? [
        `Summarise the key modules in "${activeCourseTitle}".`,
        `Explain an important certification concept in "${activeCourseTitle}" with an example.`,
        `Give me 3 practice questions for "${activeCourseTitle}".`,
        'How should I prepare for assessments in this course?',
      ]
    : QUICK_PROMPTS_LMS;

  return (
    <>
      {/* Floating Circular Trigger Button (Bottom-Right) */}
      {!isOpen && (
        <div className="fixed bottom-5 right-5 sm:bottom-6 sm:right-6 z-40 group">
          <span
            role="tooltip"
            className="pointer-events-none absolute right-16 top-1/2 -translate-y-1/2 whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white shadow-md opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-150"
          >
            Ask AI Tutor
          </span>
          <button
            type="button"
            onClick={() => openDrawer()}
            aria-label="Ask AI Tutor"
            title="Ask AI Tutor"
            className="w-14 h-14 rounded-full bg-gradient-to-br from-sky-600 via-indigo-600 to-purple-600 text-white shadow-lg shadow-indigo-600/30 hover:shadow-xl hover:scale-105 active:scale-95 transition-all duration-150 flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-sky-500"
          >
            <Sparkles className="w-6 h-6" />
          </button>
        </div>
      )}

      {/* Responsive Slide-Over Chat Panel / Drawer */}
      {isOpen && (
        <aside
          aria-label="TGL AI Tutor Assistant"
          role="dialog"
          aria-modal="false"
          className="fixed bottom-3 right-3 left-3 sm:left-auto sm:bottom-5 sm:right-5 sm:w-[430px] max-h-[84vh] h-[640px] z-50 bg-white rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="bg-gradient-to-r from-slate-900 via-sky-950 to-indigo-950 text-white px-4 py-3 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-full bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4 text-sky-300" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-bold truncate">TGL AI Tutor</h2>
                  <span
                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold ${
                      providerHealth.isHealthy === false
                        ? 'bg-rose-500/20 text-rose-200 border border-rose-400/30'
                        : 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/30'
                    }`}
                  >
                    <Cpu className="w-2.5 h-2.5" />
                    {selectedModel || providerHealth.model || 'Local AI'}
                  </span>
                </div>
                <p className="text-[11px] text-sky-200/90 truncate" title={pageContextLabel}>
                  Context: {pageContextLabel}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={startNewConversation}
                title="New Conversation"
                aria-label="Start new AI Tutor conversation"
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
              >
                <Plus className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  closeDrawer();
                  navigate('/student/ai', {
                    state: {
                      courseId: selectedCourseId || undefined,
                      lessonId: selectedLessonId || undefined,
                      conversationId: activeConversationId || undefined,
                      model: selectedModel || undefined,
                    },
                  });
                }}
                title="Open Full AI Workspace"
                aria-label="Open full AI Tutor page"
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
              >
                <ExternalLink className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={closeDrawer}
                title="Close AI Tutor"
                aria-label="Close AI Tutor"
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Grounded Course / Lesson / History Bar */}
          <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 space-y-2 shrink-0">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select
                aria-label="Select course context for AI Tutor"
                value={selectedCourseId}
                onChange={(e) => {
                  setSelectedCourseId(e.target.value);
                  setSelectedLessonId('');
                }}
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                <option value="">General LMS &amp; Study Help</option>
                {enrolledCourses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>

              {selectedCourseId && courseLessons.length > 0 && (
                <select
                  aria-label="Select lesson context for AI Tutor"
                  value={selectedLessonId}
                  onChange={(e) => setSelectedLessonId(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                  <option value="">All Course Lessons</option>
                  {courseLessons.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.title}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select
                aria-label="Recent AI Tutor conversations"
                value={activeConversationId || ''}
                onChange={(e) => {
                  if (e.target.value) {
                    void selectConversation(e.target.value);
                  } else {
                    startNewConversation();
                  }
                }}
                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                <option value="">New Conversation</option>
                {conversations.slice(0, 10).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>

              {providerHealth.provider === 'ollama' && installedModels.length > 1 && (
                <select
                  aria-label="Select AI Tutor model"
                  value={selectedModel || providerHealth.model || ''}
                  onChange={(e) => setSelectedModel(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                  {installedModels.map((m) => (
                    <option key={m} value={m}>
                      {m.includes('3b')
                        ? `${m} (Fast)`
                        : m.includes('7b')
                        ? `${m} (Deep)`
                        : m}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {/* Messages Area */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-white">
            {providerHealth.isHealthy === false && (
              <div className="p-2.5 rounded-xl border border-amber-200 bg-amber-50 text-amber-900 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  {providerHealth.message ||
                    'Local Ollama service is unavailable. No paid API fallback is used.'}
                </span>
              </div>
            )}

            {error && (
              <div className="p-3 rounded-xl border border-rose-200 bg-rose-50 text-rose-900 text-xs space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <span>{error}</span>
                  <button
                    type="button"
                    onClick={clearError}
                    className="text-rose-500 hover:text-rose-700"
                    aria-label="Dismiss error"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                {lastFailedPrompt && (
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    icon={<RefreshCw className="w-3 h-3" />}
                    onClick={() => void retryLastFailed()}
                  >
                    Retry Last Question
                  </Button>
                )}
              </div>
            )}

            {messages.length === 0 ? (
              <div className="py-4 space-y-4">
                <div className="text-center space-y-1.5 px-2">
                  <div className="w-11 h-11 rounded-2xl bg-sky-50 text-sky-600 border border-sky-100 mx-auto flex items-center justify-center">
                    <MessageSquare className="w-5 h-5" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Ask About Courses, Assessments, or LMS Usage
                  </h3>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    I use your authorized enrolled course content, learning progress, and TGL portal guide to help you study without exposing protected answer keys.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-1">
                    Quick Prompts
                  </p>
                  {quickPrompts.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => void sendMessage(q)}
                      disabled={isGenerating}
                      className="w-full text-left px-3 py-2 rounded-xl border border-slate-200 hover:border-sky-300 hover:bg-sky-50/50 text-xs font-medium text-slate-700 transition-colors flex items-center gap-2"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                      <span>{q}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                      msg.sender === 'user'
                        ? 'bg-sky-600 text-white rounded-br-sm'
                        : 'bg-slate-100 text-slate-800 border border-slate-200 rounded-bl-sm'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3 mb-1 text-[10px] opacity-80">
                      <span className="font-bold uppercase tracking-wider">
                        {msg.sender === 'user' ? 'You' : 'AI Tutor'}
                      </span>
                      <span>
                        {new Date(msg.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>

                    <div className="whitespace-pre-line break-words">
                      {msg.text || (msg.isStreaming ? 'Thinking...' : '')}
                    </div>

                    {msg.wasInterrupted && (
                      <p className="mt-1.5 text-[10px] italic text-amber-700">
                        Generation stopped by user.
                      </p>
                    )}

                    {msg.sender === 'assistant' && !msg.isStreaming && msg.text && (
                      <div className="mt-2 pt-2 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-500">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {msg.model && (
                            <Badge variant="outline" size="sm" className="text-[10px] py-0">
                              {msg.model}
                            </Badge>
                          )}
                          {typeof msg.latencyMs === 'number' && (
                            <span>{(msg.latencyMs / 1000).toFixed(1)}s</span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleCopy(msg.id, msg.text)}
                          className="inline-flex items-center gap-1 text-slate-600 hover:text-sky-700 font-semibold"
                          aria-label="Copy AI response"
                        >
                          {copiedId === msg.id ? (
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
                      </div>
                    )}

                    {msg.suggestedFollowUps && msg.suggestedFollowUps.length > 0 && !msg.isStreaming && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {msg.suggestedFollowUps.map((f, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => void sendMessage(f)}
                            className="text-[11px] text-left px-2 py-1 rounded-lg bg-white border border-sky-200 text-sky-800 hover:bg-sky-50 transition-colors"
                          >
                            {f}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Streaming Status & Composer */}
          <form
            onSubmit={handleSubmit}
            className="p-3 bg-slate-50 border-t border-slate-200 space-y-2 shrink-0"
          >
            {isGenerating && (
              <div className="flex items-center justify-between gap-2 text-[11px] text-sky-700 px-1">
                <span className="truncate">
                  {streamStatusText || 'Streaming local response...'}
                  {elapsedMs > 0 ? ` (${(elapsedMs / 1000).toFixed(1)}s)` : ''}
                </span>
                <button
                  type="button"
                  onClick={stopGeneration}
                  className="inline-flex items-center gap-1 font-semibold text-rose-600 hover:text-rose-700 shrink-0"
                >
                  <Square className="w-3 h-3 fill-current" />
                  Stop
                </button>
              </div>
            )}

            <div className="flex items-end gap-2">
              <textarea
                ref={inputRef}
                rows={draft.includes('\n') || draft.length > 75 ? 3 : 2}
                maxLength={2000}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    if (draft.trim() && !isGenerating) {
                      const text = draft.trim();
                      setDraft('');
                      void sendMessage(text);
                    }
                  }
                }}
                aria-label="Ask AI Tutor a question"
                placeholder="Ask a question... (Enter to send, Shift+Enter for new line)"
                disabled={isGenerating}
                className="flex-1 resize-none rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500 disabled:opacity-60"
              />
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={isGenerating || !draft.trim()}
                aria-label="Send message to AI Tutor"
                className="shrink-0 px-3 self-end"
              >
                <Send className="w-4 h-4" />
              </Button>
            </div>
            {draft.length > 400 && (
              <p className="text-[10px] text-slate-400 text-right px-1">
                {draft.length}/2000 characters
              </p>
            )}
          </form>
        </aside>
      )}
    </>
  );
};
