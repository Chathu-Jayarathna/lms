import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { PaginationMeta, Programme } from '../../types/lms';
import { Card, CardContent, CardFooter, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Badge } from '../../components/ui/Badge';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { formatApiErrorDiagnostic, makeKeyboardClickableProps } from '../../utils/apiParsers';
import { getProgrammeTheme } from '../../utils/programmeTheme';
import {
  Search,
  Layers,
  Award,
  BookOpen,
  Clock,
  ArrowRight,
  Cloud,
  Cpu,
  GitBranch,
  Briefcase,
  Workflow,
  Sparkles,
  Shield,
  ShieldCheck,
  Lock,
  Filter,
  Star,
} from 'lucide-react';

interface FilterOption {
  name: string;
  count: number;
}

const renderProgrammeIcon = (iconName?: string | null, category?: string | null) => {
  const iconClass = 'w-5 h-5';
  switch (iconName) {
    case 'Cloud':
      return <Cloud className={iconClass} />;
    case 'Cpu':
      return <Cpu className={iconClass} />;
    case 'GitBranch':
      return <GitBranch className={iconClass} />;
    case 'Briefcase':
      return <Briefcase className={iconClass} />;
    case 'Workflow':
      return <Workflow className={iconClass} />;
    case 'Sparkles':
      return <Sparkles className={iconClass} />;
    case 'Shield':
      return <Shield className={iconClass} />;
    case 'ShieldCheck':
      return <ShieldCheck className={iconClass} />;
    case 'Lock':
      return <Lock className={iconClass} />;
    default:
      if (category === 'Security') return <ShieldCheck className={iconClass} />;
      if (category === 'AI Business Solutions') return <Briefcase className={iconClass} />;
      return <Layers className={iconClass} />;
  }
};

const getLevelBadgeVariant = (level?: string | null): 'info' | 'warning' | 'success' | 'default' => {
  switch (level) {
    case 'Fundamentals':
      return 'success';
    case 'Role-based':
      return 'info';
    case 'Specialty':
      return 'warning';
    case 'Business':
      return 'default';
    default:
      return 'default';
  }
};

export const ProgrammesPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { isAuthenticated, user } = useAuth();
  const detailBasePath =
    isAuthenticated && user?.role === 'STUDENT'
      ? '/student/programmes'
      : isAuthenticated && user?.role === 'ADMIN'
        ? '/admin/programmes'
        : '/programmes';

  const [programmes, setProgrammes] = useState<Programme[]>([]);
  const [categories, setCategories] = useState<FilterOption[]>([]);
  const [levels, setLevels] = useState<FilterOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState(searchParams.get('search') || '');
  const [selectedCategory, setSelectedCategory] = useState(searchParams.get('category') || 'ALL');
  const [selectedLevel, setSelectedLevel] = useState(searchParams.get('level') || 'ALL');
  const [sortOption, setSortOption] = useState(searchParams.get('sort') || 'displayOrder:asc');
  const [currentPage, setCurrentPage] = useState(Math.max(1, Number(searchParams.get('page')) || 1));
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 6,
    total: 0,
    totalPages: 1,
  });

  const fetchFilterMetadata = useCallback(async () => {
    try {
      const res = await api.get<any>('/api/v1/programmes/filters');
      const data = res?.data || res;
      if (Array.isArray(data?.categories)) setCategories(data.categories);
      if (Array.isArray(data?.levels)) setLevels(data.levels);
    } catch {
      // Non-fatal fallback
    }
  }, []);

  const fetchProgrammes = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [sortBy, sortOrder] = sortOption.split(':');
      const params: Record<string, string | number> = {
        page: currentPage,
        limit: 6,
        sortBy: sortBy || 'displayOrder',
        sortOrder: sortOrder || 'asc',
      };

      if (searchQuery.trim()) params.search = searchQuery.trim();
      if (selectedCategory !== 'ALL') params.certificationCategory = selectedCategory;
      if (selectedLevel !== 'ALL') params.certificationLevel = selectedLevel;

      const res = await api.get<any>('/api/v1/programmes', { params });
      const payload = res?.data || res;
      const list: Programme[] = Array.isArray(payload?.programmes) ? payload.programmes : [];
      setProgrammes(list);

      if (payload?.pagination) {
        setPagination(payload.pagination);
      } else {
        setPagination({
          page: currentPage,
          limit: 6,
          total: list.length,
          totalPages: 1,
        });
      }
    } catch (err: unknown) {
      setError(formatApiErrorDiagnostic(err, 'Unable to load certification programmes.').message);
    } finally {
      setLoading(false);
    }
  }, [currentPage, searchQuery, selectedCategory, selectedLevel, sortOption]);

  useEffect(() => {
    fetchFilterMetadata();
  }, [fetchFilterMetadata]);

  useEffect(() => {
    fetchProgrammes();
  }, [fetchProgrammes]);

  useEffect(() => {
    const nextParams = new URLSearchParams();
    if (searchQuery.trim()) nextParams.set('search', searchQuery.trim());
    if (selectedCategory !== 'ALL') nextParams.set('category', selectedCategory);
    if (selectedLevel !== 'ALL') nextParams.set('level', selectedLevel);
    if (sortOption !== 'displayOrder:asc') nextParams.set('sort', sortOption);
    if (currentPage > 1) nextParams.set('page', String(currentPage));
    setSearchParams(nextParams, { replace: true });
  }, [searchQuery, selectedCategory, selectedLevel, sortOption, currentPage, setSearchParams]);

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('ALL');
    setSelectedLevel('ALL');
    setSortOption('displayOrder:asc');
    setCurrentPage(1);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-sky-950 to-slate-900 rounded-2xl p-6 sm:p-8 text-white shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="max-w-3xl space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-500/20 border border-sky-400/30 text-sky-200 text-xs font-semibold">
              <Award className="w-3.5 h-3.5" />
              <span>Microsoft Certification Poster Pathways (December 2026 Hierarchy)</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Certification Learning Programmes
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Structured, independent certification-aligned preparation pathways organized strictly by Microsoft Solution Area
              and Credential Level—covering Cloud &amp; AI Platforms, AI Business Solutions, and Security.
            </p>
          </div>
          <div className="flex items-center gap-3 self-start lg:self-center">
            <Button
              variant="outline"
              size="sm"
              className="border-slate-600 text-white hover:bg-white/10"
              onClick={() => navigate(isAuthenticated && user?.role === 'STUDENT' ? '/student/courses' : '/courses')}
            >
              <BookOpen className="w-4 h-4 mr-1.5" />
              Browse All Courses
            </Button>
          </div>
        </div>
      </div>

      {/* Search, Poster Category, Level & Sort Controls */}
      <Card>
        <CardContent className="p-4 sm:p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-5">
              <Input
                type="text"
                aria-label="Search programmes or exam codes"
                placeholder="Search by programme, role, or exam code (e.g. AZ-900, SC-200, GH-300)..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                icon={<Search className="w-4 h-4" />}
              />
            </div>

            <div className="md:col-span-3">
              <Select
                aria-label="Filter by poster category"
                value={selectedCategory}
                onChange={(e) => {
                  setSelectedCategory(e.target.value);
                  setCurrentPage(1);
                }}
                options={[
                  { value: 'ALL', label: 'All Solution Areas' },
                  ...categories.map((c) => ({
                    value: c.name,
                    label: `${c.name} (${c.count})`,
                  })),
                ]}
              />
            </div>

            <div className="md:col-span-2">
              <Select
                aria-label="Filter by certification level"
                value={selectedLevel}
                onChange={(e) => {
                  setSelectedLevel(e.target.value);
                  setCurrentPage(1);
                }}
                options={[
                  { value: 'ALL', label: 'All Levels' },
                  ...levels.map((l) => ({
                    value: l.name,
                    label: `${l.name} (${l.count})`,
                  })),
                ]}
              />
            </div>

            <div className="md:col-span-2">
              <Select
                aria-label="Sort programmes"
                value={sortOption}
                onChange={(e) => {
                  setSortOption(e.target.value);
                  setCurrentPage(1);
                }}
                options={[
                  { value: 'displayOrder:asc', label: 'Poster Order' },
                  { value: 'title:asc', label: 'Title (A–Z)' },
                  { value: 'coursesCount:desc', label: 'Most Courses' },
                  { value: 'updatedAt:desc', label: 'Recently Updated' },
                ]}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <div className="flex items-center gap-2">
              <Filter className="w-3.5 h-3.5 text-slate-400" />
              <span>
                Showing <strong className="text-slate-900">{programmes.length}</strong> of{' '}
                <strong className="text-slate-900">{pagination.total}</strong> programmes
              </span>
            </div>
            {(searchQuery || selectedCategory !== 'ALL' || selectedLevel !== 'ALL' || sortOption !== 'displayOrder:asc') && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="text-sky-600 hover:text-sky-700 font-semibold"
              >
                Reset Filters
              </button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Main Content */}
      {loading ? (
        <LoadingSpinner size="lg" message="Loading certification pathways..." className="py-20" />
      ) : error ? (
        <ErrorState title="Could Not Load Programmes" message={error} onRetry={fetchProgrammes} />
      ) : programmes.length === 0 ? (
        <EmptyState
          icon={<Layers className="w-10 h-10 text-slate-400" />}
          title="No Matching Programmes"
          description="No certification programmes matched your search or poster filters."
          actionLabel="Clear All Filters"
          onAction={handleResetFilters}
        />
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {programmes.map((prog) => {
              const certs = prog.certifications || [];
              const previewCerts = certs.slice(0, 5);
              const remainingCertCount = Math.max(0, certs.length - previewCerts.length);
              const courseCount = prog.visibleCourseCount ?? prog._count?.courses ?? 0;
              const detailUrl = `${detailBasePath}/${prog.id}`;
              const progTheme = getProgrammeTheme(prog.id, prog.code || prog.title);

              return (
                <Card
                  key={prog.id}
                  hoverEffect
                  className={`flex flex-col justify-between overflow-hidden border-slate-200 ${progTheme.borderAccentClass} ${progTheme.hoverBorderClass} transition-all cursor-pointer`}
                  {...makeKeyboardClickableProps(() => navigate(detailUrl))}
                >
                  <div>
                    <CardHeader className="pb-3 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div
                            className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${progTheme.iconContainerClass}`}
                          >
                            {renderProgrammeIcon(prog.iconName, prog.certificationCategory)}
                          </div>
                          <div>
                            {prog.certificationCategory && (
                              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                                {prog.certificationCategory}
                              </span>
                            )}
                            {prog.code && (
                              <span className="text-[10px] font-mono text-slate-400">{prog.code}</span>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-1">
                          {prog.certificationLevel && (
                            <Badge variant={getLevelBadgeVariant(prog.certificationLevel)} size="sm">
                              {prog.certificationLevel}
                            </Badge>
                          )}
                          {isAuthenticated && user?.role === 'STUDENT' && prog.myEnrollmentStatus && (
                            <Badge
                              variant={
                                prog.myEnrollmentStatus === 'APPROVED'
                                  ? 'success'
                                  : prog.myEnrollmentStatus === 'PENDING'
                                    ? 'warning'
                                    : prog.myEnrollmentStatus === 'REJECTED'
                                      ? 'danger'
                                      : 'outline'
                              }
                              size="sm"
                            >
                              {prog.myEnrollmentStatusLabel || prog.myEnrollmentStatus.replace(/_/g, ' ')}
                            </Badge>
                          )}
                        </div>
                      </div>

                      <div>
                        <CardTitle className="text-base text-slate-900 leading-snug">{prog.title}</CardTitle>
                        <CardDescription className="text-xs text-slate-600 mt-1.5 line-clamp-3 leading-relaxed">
                          {prog.shortDescription || prog.description}
                        </CardDescription>
                      </div>
                    </CardHeader>

                    <CardContent className="pt-0 space-y-3">
                      {/* Related Certifications from Poster */}
                      {certs.length > 0 && (
                        <div>
                          <p className="text-[11px] font-semibold text-slate-700 mb-1.5 flex items-center justify-between">
                            <span>Poster Certifications ({certs.length})</span>
                            {certs.some((c) => c.isExpert) && (
                              <span className="text-amber-600 inline-flex items-center gap-0.5 font-semibold">
                                <Star className="w-3 h-3 fill-amber-400 text-amber-500" /> Includes Expert
                              </span>
                            )}
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {previewCerts.map((cert) => (
                              <span
                                key={cert.id}
                                title={cert.title}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold border ${
                                  cert.certificationType === 'GitHub'
                                    ? 'bg-violet-50 text-violet-800 border-violet-200'
                                    : cert.certificationType === 'Microsoft business'
                                      ? 'bg-fuchsia-50 text-fuchsia-800 border-fuchsia-200'
                                      : 'bg-slate-100 text-slate-800 border-slate-200'
                                }`}
                              >
                                {cert.examCode}
                                {cert.isExpert && <span className="text-amber-600">★</span>}
                                {cert.isNew && <span className="text-sky-600 font-sans text-[9px] font-bold">NEW</span>}
                              </span>
                            ))}
                            {remainingCertCount > 0 && (
                              <span className="px-2 py-0.5 rounded-md text-[11px] bg-slate-50 text-slate-500 border border-slate-200">
                                +{remainingCertCount} more
                              </span>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Key Skills / Objectives Summary */}
                      {(prog.skillsCovered?.length || prog.learningObjectives?.length) ? (
                        <div className="pt-2 border-t border-slate-100">
                          <p className="text-[11px] font-semibold text-slate-700 mb-1">Key Skills Covered</p>
                          <div className="flex flex-wrap gap-1">
                            {(prog.skillsCovered && prog.skillsCovered.length > 0
                              ? prog.skillsCovered
                              : prog.learningObjectives || []
                            )
                              .slice(0, 3)
                              .map((skill, i) => (
                                <span
                                  key={i}
                                  className="text-[11px] px-2 py-0.5 rounded-full bg-sky-50/70 text-sky-800 border border-sky-100 line-clamp-1 max-w-full"
                                >
                                  {skill}
                                </span>
                              ))}
                          </div>
                        </div>
                      ) : null}
                    </CardContent>
                  </div>

                  <CardFooter className="bg-slate-50/80 border-t border-slate-100 px-5 py-3 flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-3 text-slate-600">
                      <span className="inline-flex items-center gap-1 font-medium">
                        <BookOpen className="w-3.5 h-3.5 text-sky-600" />
                        {courseCount} {courseCount === 1 ? 'Course' : 'Courses'}
                      </span>
                      {prog.estimatedDurationHours && (
                        <span className="inline-flex items-center gap-1 text-slate-500">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          {prog.estimatedDurationHours}h
                        </span>
                      )}
                    </div>

                    <Button
                      variant="ghost"
                      size="xs"
                      className="text-sky-700 hover:text-sky-800 hover:bg-sky-50 font-semibold gap-1"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(detailUrl);
                      }}
                    >
                      Explore Pathway
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Button>
                  </CardFooter>
                </Card>
              );
            })}
          </div>

          {/* Pagination Controls */}
          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between pt-2 border-t border-slate-200">
              <p className="text-xs text-slate-500">
                Page <strong className="text-slate-900">{pagination.page}</strong> of{' '}
                <strong className="text-slate-900">{pagination.totalPages}</strong>
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentPage >= pagination.totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(pagination.totalPages, p + 1))}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
