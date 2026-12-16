import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import {
  Search,
  Sparkles,
  BookOpen,
  Layers,
  FileText,
  FolderOpen,
  ClipboardList,
  Award,
  Megaphone,
  Users,
  Compass,
  GraduationCap,
  Clock,
  X,
  ArrowRight,
  Loader2,
} from 'lucide-react';

export interface SearchSuggestion {
  id: string;
  type:
    | 'COURSE'
    | 'PROGRAMME'
    | 'MODULE'
    | 'LESSON'
    | 'MATERIAL'
    | 'ASSIGNMENT'
    | 'QUIZ'
    | 'ANNOUNCEMENT'
    | 'USER'
    | 'FEATURE';
  title: string;
  category: string;
  url: string;
  subtitle?: string;
}

const HISTORY_STORAGE_PREFIX = 'tgl_lms_search_history:';

export function getTypeIcon(type: SearchSuggestion['type']) {
  switch (type) {
    case 'COURSE':
      return <BookOpen className="w-4 h-4 text-sky-600" />;
    case 'PROGRAMME':
      return <GraduationCap className="w-4 h-4 text-purple-600" />;
    case 'MODULE':
      return <Layers className="w-4 h-4 text-indigo-600" />;
    case 'LESSON':
      return <FileText className="w-4 h-4 text-teal-600" />;
    case 'MATERIAL':
      return <FolderOpen className="w-4 h-4 text-amber-600" />;
    case 'ASSIGNMENT':
      return <ClipboardList className="w-4 h-4 text-orange-600" />;
    case 'QUIZ':
      return <Award className="w-4 h-4 text-emerald-600" />;
    case 'ANNOUNCEMENT':
      return <Megaphone className="w-4 h-4 text-rose-600" />;
    case 'USER':
      return <Users className="w-4 h-4 text-slate-600" />;
    default:
      return <Compass className="w-4 h-4 text-sky-600" />;
  }
}

export function loadSearchHistory(userId?: string): string[] {
  if (!userId || typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(`${HISTORY_STORAGE_PREFIX}${userId}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string').slice(0, 6) : [];
  } catch {
    return [];
  }
}

export function saveSearchHistoryItem(userId: string | undefined, query: string): string[] {
  if (!userId || !query.trim() || typeof window === 'undefined') return [];
  const clean = query.trim();
  const next = [clean, ...loadSearchHistory(userId).filter((h) => h.toLowerCase() !== clean.toLowerCase())].slice(0, 6);
  try {
    window.localStorage.setItem(`${HISTORY_STORAGE_PREFIX}${userId}`, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

export function clearSearchHistoryStorage(userId?: string): void {
  if (!userId || typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(`${HISTORY_STORAGE_PREFIX}${userId}`);
  } catch {
    // Ignore
  }
}

export const GlobalSearchBar: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const rolePrefix =
    user?.role === 'ADMIN' ? 'admin' : user?.role === 'INSTRUCTOR' ? 'instructor' : 'student';

  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [mobileExpanded, setMobileExpanded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [intentHint, setIntentHint] = useState<string>('');
  const [history, setHistory] = useState<string[]>(() => loadSearchHistory(user?.id));
  const [activeIndex, setActiveIndex] = useState<number>(-1);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setHistory(loadSearchHistory(user?.id));
  }, [user?.id]);

  // Ctrl+K / Cmd+K global shortcut to focus search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setMobileExpanded(true);
        setIsOpen(true);
        window.setTimeout(() => inputRef.current?.focus(), 20);
      } else if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
        setMobileExpanded(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, []);

  // Debounced live autocomplete suggestions
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setSuggestions([]);
      setIntentHint('');
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    const timer = window.setTimeout(async () => {
      try {
        const res = await api.get<any>(
          `/api/v1/search/suggest?q=${encodeURIComponent(trimmed)}&limit=7`
        );
        if (cancelled) return;
        const data = res?.data || res;
        setSuggestions(Array.isArray(data?.suggestions) ? data.suggestions : []);
        setIntentHint(typeof data?.intentHint === 'string' ? data.intentHint : '');
        setActiveIndex(-1);
      } catch {
        if (!cancelled) {
          setSuggestions([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query]);

  const navigateToSearch = useCallback(
    (targetQuery: string) => {
      const clean = targetQuery.trim();
      if (!clean) return;
      setHistory(saveSearchHistoryItem(user?.id, clean));
      setIsOpen(false);
      setMobileExpanded(false);
      navigate(`/${rolePrefix}/search?q=${encodeURIComponent(clean)}`);
    },
    [navigate, rolePrefix, user?.id]
  );

  const navigateToItem = useCallback(
    (item: SearchSuggestion) => {
      if (query.trim()) {
        setHistory(saveSearchHistoryItem(user?.id, query.trim()));
      }
      setIsOpen(false);
      setMobileExpanded(false);
      navigate(item.url);
    },
    [navigate, query, user?.id]
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setIsOpen(true);
      setActiveIndex((prev) => Math.min(prev + 1, suggestions.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => Math.max(prev - 1, -1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (activeIndex >= 0 && suggestions[activeIndex]) {
        navigateToItem(suggestions[activeIndex]);
      } else if (query.trim()) {
        navigateToSearch(query);
      }
    }
  };

  const placeholderText =
    user?.role === 'ADMIN'
      ? 'Search courses, users, programmes, reports...'
      : user?.role === 'INSTRUCTOR'
      ? 'Search your courses, students, assessments...'
      : 'Search courses, lessons, quizzes, or ask...';

  return (
    <div ref={containerRef} className="relative flex-1 max-w-md mx-2 sm:mx-4 flex items-center justify-end sm:justify-start">
      {/* Mobile compact search trigger */}
      {!mobileExpanded && (
        <button
          type="button"
          onClick={() => {
            setMobileExpanded(true);
            setIsOpen(true);
            window.setTimeout(() => inputRef.current?.focus(), 20);
          }}
          aria-label="Open global search"
          className="sm:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100 transition-colors"
        >
          <Search className="w-5 h-5" />
        </button>
      )}

      {/* Search input container */}
      <div
        className={`${
          mobileExpanded
            ? 'fixed inset-x-3 top-2.5 z-50 flex bg-white shadow-xl rounded-xl border border-sky-300 p-1'
            : 'hidden sm:flex w-full items-center'
        }`}
      >
        <div className="relative flex items-center w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onFocus={() => setIsOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setIsOpen(true);
            }}
            onKeyDown={handleKeyDown}
            aria-label="Global LMS Search"
            placeholder={placeholderText}
            className="w-full pl-9 pr-16 py-1.5 rounded-xl border border-slate-200 bg-slate-50/80 text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition-colors"
          />
          <div className="absolute right-2 flex items-center gap-1">
            {loading && <Loader2 className="w-3.5 h-3.5 text-sky-600 animate-spin" />}
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setSuggestions([]);
                  inputRef.current?.focus();
                }}
                aria-label="Clear search"
                className="p-0.5 rounded text-slate-400 hover:text-slate-700"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            {!mobileExpanded ? (
              <kbd className="hidden lg:inline-flex items-center px-1.5 py-0.5 text-[10px] font-semibold text-slate-400 bg-white border border-slate-200 rounded">
                Ctrl K
              </kbd>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileExpanded(false);
                  setIsOpen(false);
                }}
                className="sm:hidden text-xs font-semibold text-slate-500 px-1.5"
              >
                Close
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Autocomplete & History Dropdown */}
      {isOpen && (query.trim().length > 0 || history.length > 0) && (
        <div
          role="listbox"
          aria-label="Search suggestions"
          className={`${
            mobileExpanded ? 'fixed inset-x-3 top-14 z-50' : 'absolute left-0 right-0 top-full mt-2 z-50'
          } bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden max-h-[72vh] flex flex-col`}
        >
          {query.trim().length === 0 ? (
            <div className="p-3 space-y-2">
              <div className="flex items-center justify-between px-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Clock className="w-3 h-3" />
                  Recent Searches
                </span>
                <button
                  type="button"
                  onClick={() => {
                    clearSearchHistoryStorage(user?.id);
                    setHistory([]);
                  }}
                  className="text-[11px] text-slate-400 hover:text-slate-700 font-medium"
                >
                  Clear
                </button>
              </div>
              <div className="space-y-1">
                {history.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => {
                      setQuery(item);
                      navigateToSearch(item);
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl text-xs text-slate-700 hover:bg-slate-50 flex items-center justify-between gap-2"
                  >
                    <span className="truncate">{item}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              {intentHint && (
                <div className="px-3.5 py-2 bg-sky-50/70 border-b border-sky-100 flex items-center justify-between text-[11px] text-sky-800">
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    <Sparkles className="w-3.5 h-3.5 text-sky-600" />
                    {intentHint}
                  </span>
                  <span className="text-slate-500">{suggestions.length} quick matches</span>
                </div>
              )}

              <div className="overflow-y-auto divide-y divide-slate-100">
                {!loading && suggestions.length === 0 ? (
                  <div className="p-4 text-center text-xs text-slate-500">
                    No instant matches for &ldquo;{query.trim()}&rdquo;. Press Enter to run full AI search.
                  </div>
                ) : (
                  suggestions.map((s, idx) => (
                    <button
                      key={`${s.type}:${s.id}`}
                      type="button"
                      role="option"
                      aria-selected={idx === activeIndex}
                      onClick={() => navigateToItem(s)}
                      className={`w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-3 transition-colors ${
                        idx === activeIndex ? 'bg-sky-50' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
                          {getTypeIcon(s.type)}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-900 truncate">{s.title}</p>
                          <p className="text-[11px] text-slate-500 truncate">
                            {s.category}
                            {s.subtitle ? ` · ${s.subtitle}` : ''}
                          </p>
                        </div>
                      </div>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    </button>
                  ))
                )}
              </div>

              <button
                type="button"
                onClick={() => navigateToSearch(query)}
                className="px-3.5 py-2.5 bg-slate-50 border-t border-slate-200 text-xs font-semibold text-sky-700 hover:bg-sky-50 flex items-center justify-between transition-colors"
              >
                <span>See all results for &ldquo;{query.trim()}&rdquo;</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
};
