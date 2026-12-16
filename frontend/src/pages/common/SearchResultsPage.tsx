import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import {
  Card,
  CardContent,
  Button,
  Badge,
  EmptyState,
  ErrorState,
  Skeleton,
} from '../../components/ui';
import {
  getTypeIcon,
  loadSearchHistory,
  saveSearchHistoryItem,
  clearSearchHistoryStorage,
  SearchSuggestion,
} from '../../components/search/GlobalSearchBar';
import { Search, Sparkles, ArrowRight, Clock, Cpu } from 'lucide-react';

interface SearchResultItem extends SearchSuggestion {
  description: string;
  badge?: string;
  matchedReason: string;
  score: number;
}

interface SearchIntentData {
  originalQuery: string;
  cleanedQuery: string;
  keywords: string[];
  expandedTerms: string[];
  intentTypes: string[];
  aiEnhanced: boolean;
  aiSummaryHint?: string;
}

const FILTER_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'ALL', label: 'All Results' },
  { value: 'COURSE', label: 'Courses' },
  { value: 'PROGRAMME', label: 'Programmes' },
  { value: 'MODULE', label: 'Modules' },
  { value: 'LESSON', label: 'Lessons' },
  { value: 'MATERIAL', label: 'Materials' },
  { value: 'ASSIGNMENT', label: 'Assignments' },
  { value: 'QUIZ', label: 'Assessments' },
  { value: 'ANNOUNCEMENT', label: 'Announcements' },
  { value: 'USER', label: 'Users' },
  { value: 'FEATURE', label: 'LMS Shortcuts' },
];

export const SearchResultsPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const urlQuery = searchParams.get('q') || '';
  const urlType = searchParams.get('type') || 'ALL';

  const [draftQuery, setDraftQuery] = useState(urlQuery);
  const [selectedType, setSelectedType] = useState(urlType);
  const [aiRefine, setAiRefine] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [total, setTotal] = useState(0);
  const [countsByType, setCountsByType] = useState<Record<string, number>>({});
  const [intent, setIntent] = useState<SearchIntentData | null>(null);
  const [tookMs, setTookMs] = useState<number | null>(null);
  const [history, setHistory] = useState<string[]>(() => loadSearchHistory(user?.id));

  useEffect(() => {
    setDraftQuery(urlQuery);
    setSelectedType(urlType);
  }, [urlQuery, urlType]);

  const runSearch = useCallback(
    async (qText: string, typeFilter: string, useAi: boolean) => {
      const clean = qText.trim();
      if (!clean) {
        setResults([]);
        setTotal(0);
        setCountsByType({});
        setIntent(null);
        setTookMs(null);
        return;
      }

      setLoading(true);
      setError(null);
      try {
        const res = await api.get<any>(
          `/api/v1/search?q=${encodeURIComponent(clean)}&type=${encodeURIComponent(
            typeFilter
          )}&limit=30&ai=${useAi ? 'true' : 'false'}`
        );
        const data = res?.data || res;
        setResults(Array.isArray(data?.results) ? data.results : []);
        setTotal(typeof data?.total === 'number' ? data.total : 0);
        setCountsByType(data?.countsByType || {});
        setIntent(data?.intent || null);
        setTookMs(typeof data?.tookMs === 'number' ? data.tookMs : null);
        setHistory(saveSearchHistoryItem(user?.id, clean));
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Unable to execute global search.');
      } finally {
        setLoading(false);
      }
    },
    [user?.id]
  );

  useEffect(() => {
    void runSearch(urlQuery, urlType, aiRefine);
  }, [urlQuery, urlType, aiRefine, runSearch]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draftQuery.trim();
    if (!clean) return;
    setSearchParams({ q: clean, ...(selectedType !== 'ALL' ? { type: selectedType } : {}) });
  };

  const handleTypeSelect = (typeVal: string) => {
    setSelectedType(typeVal);
    if (urlQuery.trim()) {
      setSearchParams({ q: urlQuery.trim(), ...(typeVal !== 'ALL' ? { type: typeVal } : {}) });
    }
  };

  const sampleQueries =
    user?.role === 'ADMIN'
      ? ['AZ-900', 'pending approval', 'analytics reports', 'student']
      : user?.role === 'INSTRUCTOR'
      ? ['Copilot', 'gradebook', 'quiz', 'assessments']
      : ['Copilot architecture', 'how do I submit an assignment', 'AZ-900', 'certificates'];

  const visibleFilters = FILTER_OPTIONS.filter(
    (opt) => opt.value !== 'USER' || user?.role !== 'STUDENT'
  );

  return (
    <div className="space-y-6">
      {/* Search Header Card */}
      <div className="bg-gradient-to-r from-slate-900 via-sky-950 to-indigo-950 rounded-2xl p-6 sm:p-7 text-white shadow-md">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <Badge variant="info" size="sm" className="bg-sky-500/20 text-sky-200 border-sky-400/30">
                <Sparkles className="w-3.5 h-3.5 mr-1" />
                Global AI-Powered LMS Search
              </Badge>
              {tookMs !== null && (
                <span className="text-[11px] text-sky-200/80 tabular-nums">
                  {total} match{total === 1 ? '' : 'es'} in {tookMs}ms
                </span>
              )}
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              Search Everything You&apos;re Authorized to Access
            </h1>
          </div>

          <Button
            type="button"
            size="sm"
            variant={aiRefine ? 'primary' : 'outline'}
            className={
              aiRefine
                ? 'bg-purple-600 hover:bg-purple-500 border-purple-400 text-white self-start'
                : 'bg-white/10 text-white border-white/25 hover:bg-white/20 self-start'
            }
            icon={<Cpu className="w-3.5 h-3.5" />}
            onClick={() => setAiRefine((prev) => !prev)}
          >
            {aiRefine ? 'Local AI Intent: ON' : 'Refine Intent with Local AI'}
          </Button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={draftQuery}
              onChange={(e) => setDraftQuery(e.target.value)}
              aria-label="Search query"
              placeholder="Try natural language (e.g. 'how do I submit an assignment', 'Copilot grounding', 'AZ-900')..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white text-slate-900 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-400"
            />
          </div>
          <Button type="submit" variant="primary" size="md" isLoading={loading}>
            Search
          </Button>
        </form>
      </div>

      {/* Category Filter Pills */}
      {urlQuery.trim() && (
        <div className="flex flex-wrap items-center gap-2">
          {visibleFilters.map((opt) => {
            const count = opt.value === 'ALL' ? total : countsByType[opt.value] || 0;
            if (opt.value !== 'ALL' && count === 0 && selectedType !== opt.value) {
              return null;
            }
            const active = selectedType === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => handleTypeSelect(opt.value)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                  active
                    ? 'bg-sky-600 text-white border-sky-600 shadow-xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {opt.label} ({count})
              </button>
            );
          })}
        </div>
      )}

      {/* AI Intent & Expanded Terms Banner */}
      {intent && urlQuery.trim() && (
        <div className="rounded-xl border border-sky-200 bg-sky-50/70 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-sky-900">
          <div className="flex flex-wrap items-center gap-2">
            <Sparkles className="w-4 h-4 text-sky-600 shrink-0" />
            <span className="font-semibold">
              {intent.aiEnhanced ? 'Local Ollama AI Intent:' : 'Semantic & Keyword Understanding:'}
            </span>
            <span>
              {intent.aiSummaryHint ||
                (intent.intentTypes.length > 0
                  ? `Focused on ${intent.intentTypes.join(', ')}`
                  : `Expanded "${intent.cleanedQuery}"`)}
            </span>
          </div>
          {intent.expandedTerms.length > 1 && (
            <div className="flex flex-wrap items-center gap-1">
              {intent.expandedTerms.slice(0, 5).map((term) => (
                <span
                  key={term}
                  className="px-2 py-0.5 rounded-full bg-white border border-sky-200 text-[10px] font-medium text-sky-800"
                >
                  {term}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {error && (
        <ErrorState
          title="Search Failed"
          message={error}
          onRetry={() => void runSearch(urlQuery, selectedType, aiRefine)}
        />
      )}

      {/* Results List */}
      {!urlQuery.trim() ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card>
            <CardContent className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Clock className="w-4 h-4 text-slate-500" />
                  Recent Searches
                </h2>
                {history.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      clearSearchHistoryStorage(user?.id);
                      setHistory([]);
                    }}
                    className="text-xs text-slate-500 hover:text-slate-800"
                  >
                    Clear History
                  </button>
                )}
              </div>
              {history.length === 0 ? (
                <p className="text-xs text-slate-500">Your recent searches will appear here.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {history.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setSearchParams({ q: item })}
                      className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-sky-50 text-xs font-medium text-slate-700 hover:text-sky-700 transition-colors"
                    >
                      {item}
                    </button>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5 space-y-3">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-sky-600" />
                Suggested Queries for Your Role
              </h2>
              <div className="flex flex-wrap gap-2">
                {sampleQueries.map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => setSearchParams({ q: sample })}
                    className="px-3 py-1.5 rounded-lg border border-sky-200 bg-sky-50/50 hover:bg-sky-100 text-xs font-semibold text-sky-800 transition-colors"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      ) : loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i}>
              <CardContent className="p-4 space-y-2">
                <Skeleton className="h-4 w-1/3" />
                <Skeleton className="h-3 w-2/3" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : results.length === 0 ? (
        <EmptyState
          title={`No authorized results for "${urlQuery}"`}
          description="Try broader keywords, switch category filters back to All Results, or click 'Refine Intent with Local AI'."
          actionLabel={selectedType !== 'ALL' ? 'Show All Categories' : undefined}
          onAction={selectedType !== 'ALL' ? () => handleTypeSelect('ALL') : undefined}
        />
      ) : (
        <div className="space-y-3">
          {results.map((item) => (
            <Card
              key={`${item.type}:${item.id}`}
              className="hover:border-sky-300 transition-colors cursor-pointer"
              onClick={() => navigate(item.url)}
            >
              <CardContent className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center shrink-0 mt-0.5">
                    {getTypeIcon(item.type)}
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline" size="sm">
                        {item.category}
                      </Badge>
                      {item.badge && (
                        <Badge variant="info" size="sm">
                          {item.badge}
                        </Badge>
                      )}
                      {item.subtitle && (
                        <span className="text-[11px] text-slate-500 truncate">{item.subtitle}</span>
                      )}
                    </div>
                    <h2 className="text-sm font-bold text-slate-900">{item.title}</h2>
                    <p className="text-xs text-slate-600 line-clamp-2">{item.description}</p>
                    <p className="text-[11px] text-sky-700 font-medium">{item.matchedReason}</p>
                  </div>
                </div>

                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  className="shrink-0 self-start sm:self-center"
                  icon={<ArrowRight className="w-3.5 h-3.5" />}
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate(item.url);
                  }}
                >
                  Open
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
