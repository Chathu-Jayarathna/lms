import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import {
  Course,
  DifficultyLevel,
  LearningPathItem,
  PersonalizedLearningPath,
  Programme,
} from '../../types/lms';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Badge } from '../../components/ui/Badge';
import { Alert } from '../../components/ui/Alert';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { EmptyState } from '../../components/ui/EmptyState';
import {
  formatApiErrorDiagnostic,
  makeKeyboardClickableProps,
} from '../../utils/apiParsers';
import { getProgrammeTheme } from '../../utils/programmeTheme';
import {
  Search,
  BookOpen,
  User as UserIcon,
  CheckCircle,
  GraduationCap,
  Layers,
  ArrowRight,
  Filter,
  Award,
  Clock,
  CheckCircle2,
} from 'lucide-react';

export const CourseCataloguePage: React.FC = () => {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const isStudentPortal = Boolean(isAuthenticated && user?.role === 'STUDENT');
  const detailsBasePath = isAuthenticated ? '/student/courses' : '/courses';

  const [courses, setCourses] = useState<Course[]>([]);
  const [programmes, setProgrammes] = useState<Programme[]>([]);
  const [categories, setCategories] = useState<Array<{ name: string; courseCount: number }>>([]);
  const [learningPaths, setLearningPaths] = useState<LearningPathItem[]>([]);
  const [personalizedPaths, setPersonalizedPaths] = useState<PersonalizedLearningPath[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Filters & Pagination
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProgramme, setSelectedProgramme] = useState<string>('ALL');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedCertLevel, setSelectedCertLevel] = useState<string>('ALL');
  const [selectedDifficulty, setSelectedDifficulty] = useState<'ALL' | DifficultyLevel>('ALL');
  const [sortBy, setSortBy] = useState<'examCode' | 'title' | 'duration' | 'newest'>('examCode');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCourses, setTotalCourses] = useState(0);

  // Enrollment mutation state
  const [enrollingCourseId, setEnrollingCourseId] = useState<string | null>(null);

  const fetchProgrammes = useCallback(async () => {
    try {
      const [res, catRes, lpRes, recRes] = await Promise.all([
        api.get<any>('/api/v1/programmes').catch(() => ({ items: [] })),
        api.get<any>('/api/v1/courses/categories').catch(() => ({ categories: [] })),
        api.get<any>('/api/v1/learning-paths').catch(() => ({ learningPaths: [] })),
        isStudentPortal
          ? api.get<any>('/api/v1/student/recommendations').catch(() => null)
          : Promise.resolve(null),
      ]);
      const items = Array.isArray(res)
        ? res
        : res?.programmes || res?.items || res?.data?.programmes || res?.data || [];
      setProgrammes(Array.isArray(items) ? items : []);
      const catItems = catRes?.categories || catRes?.data?.categories || [];
      setCategories(Array.isArray(catItems) ? catItems : []);
      const lpItems = lpRes?.learningPaths || lpRes?.data?.learningPaths || [];
      setLearningPaths(Array.isArray(lpItems) ? lpItems : []);
      const pPaths =
        recRes?.personalizedLearningPaths || recRes?.data?.personalizedLearningPaths || [];
      if (Array.isArray(pPaths)) setPersonalizedPaths(pPaths);
    } catch {
      // non-fatal
    }
  }, [isStudentPortal]);

  const fetchCourses = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params: Record<string, string | number> = {
        page: currentPage,
        limit: 9,
        sortBy,
        approvedOnly: 'true',
      };

      if (searchQuery.trim()) {
        params.search = searchQuery.trim();
      }

      if (selectedProgramme !== 'ALL') {
        params.programmeId = selectedProgramme;
      }

      if (selectedCategory !== 'ALL') {
        params.category = selectedCategory;
      }

      if (selectedCertLevel !== 'ALL') {
        params.certificationLevel = selectedCertLevel;
      }

      if (selectedDifficulty !== 'ALL') {
        params.difficultyLevel = selectedDifficulty;
      }

      const res = await api.get<any>('/api/v1/courses', { params });
      const items: Course[] = Array.isArray(res)
        ? res
        : Array.isArray(res?.items)
        ? res.items
        : Array.isArray(res?.data)
        ? res.data
        : [];

      setCourses(items);

      if (res?.totalPages) {
        setTotalPages(res.totalPages);
      } else if (res?.pagination?.totalPages) {
        setTotalPages(res.pagination.totalPages);
      } else {
        setTotalPages(1);
      }

      if (typeof res?.total === 'number') {
        setTotalCourses(res.total);
      } else if (typeof res?.pagination?.total === 'number') {
        setTotalCourses(res.pagination.total);
      } else {
        setTotalCourses(items.length);
      }
    } catch (err: unknown) {
      const diag = formatApiErrorDiagnostic(err, 'Failed to load course catalogue.');
      setError(diag.diagnostic ? `${diag.message} (${diag.diagnostic})` : diag.message);
    } finally {
      setLoading(false);
    }
  }, [currentPage, searchQuery, selectedProgramme, selectedCategory, selectedCertLevel, selectedDifficulty, sortBy]);

  useEffect(() => {
    fetchProgrammes();
  }, [fetchProgrammes]);

  useEffect(() => {
    fetchCourses();
  }, [fetchCourses]);

  const handleEnroll = async (courseId: string) => {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: `/courses/${courseId}` } });
      return;
    }
    setEnrollingCourseId(courseId);
    setError(null);
    setSuccessMsg(null);
    try {
      await api.post(`/api/v1/courses/${courseId}/enroll`);
      setSuccessMsg('Successfully enrolled! You can now start learning.');
      // Refresh course list to update enrollment status
      await fetchCourses();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not enroll in course.');
    } finally {
      setEnrollingCourseId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Badge variant="info" size="sm">
                Microsoft Certification Catalogue
              </Badge>
              <span className="text-xs text-slate-500 font-medium">
                {totalCourses} Approved Courses Available
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Course Catalogue
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-2xl">
              Explore published, administrator-approved preparation courses aligned strictly with the Microsoft
              Certifications Poster across Cloud &amp; AI Platforms, AI Business Solutions, and Security.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              icon={<Layers className="w-4 h-4 text-sky-600" />}
              onClick={() => navigate(isAuthenticated && user?.role === 'STUDENT' ? '/student/programmes' : '/programmes')}
            >
              View Programmes
            </Button>
            {isAuthenticated ? (
              <Button
                variant="outline"
                size="sm"
                icon={<GraduationCap className="w-4 h-4 text-sky-600" />}
                onClick={() => navigate('/student/my-courses')}
              >
                My Enrolled Courses
              </Button>
            ) : (
              <Button
                variant="primary"
                size="sm"
                icon={<GraduationCap className="w-4 h-4" />}
                onClick={() => navigate('/login')}
              >
                Sign In to Enroll
              </Button>
            )}
          </div>
        </div>

        {/* Search & Filter Bar */}
        <div className="mt-6 pt-6 border-t border-slate-100 grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4">
            <Input
              placeholder="Search courses by title, keyword, or topic (e.g. AZ-900)..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              icon={<Search className="w-4 h-4 text-slate-400" />}
              fullWidth
            />
          </div>

          <div className="md:col-span-8 flex flex-wrap items-center gap-2">
            <Filter className="w-4 h-4 text-slate-400 shrink-0 hidden sm:block" />
            <div className="min-w-[165px] flex-1">
              <Select
                aria-label="Filter by Programme"
                value={selectedProgramme}
                onChange={(e) => {
                  setSelectedProgramme(e.target.value);
                  setCurrentPage(1);
                }}
                options={[
                  { value: 'ALL', label: 'All Programmes' },
                  ...programmes.map((p) => ({ value: p.id, label: p.title })),
                ]}
              />
            </div>
            {categories.length > 0 && (
              <div className="min-w-[150px] flex-1">
                <Select
                  aria-label="Filter by Category"
                  value={selectedCategory}
                  onChange={(e) => {
                    setSelectedCategory(e.target.value);
                    setCurrentPage(1);
                  }}
                  options={[
                    { value: 'ALL', label: 'All Categories' },
                    ...categories.map((cat) => ({
                      value: cat.name,
                      label: `${cat.name} (${cat.courseCount})`,
                    })),
                  ]}
                />
              </div>
            )}
            <div className="min-w-[140px]">
              <Select
                aria-label="Filter by Certification Tier"
                value={selectedCertLevel}
                onChange={(e) => {
                  setSelectedCertLevel(e.target.value);
                  setCurrentPage(1);
                }}
                options={[
                  { value: 'ALL', label: 'All Poster Tiers' },
                  { value: 'Fundamentals', label: 'Fundamentals' },
                  { value: 'Role-based', label: 'Role-based' },
                  { value: 'Specialty', label: 'Specialty' },
                  { value: 'Business', label: 'Business' },
                ]}
              />
            </div>
            <div className="min-w-[130px]">
              <Select
                aria-label="Filter by Difficulty"
                value={selectedDifficulty}
                onChange={(e) => {
                  setSelectedDifficulty(e.target.value as 'ALL' | DifficultyLevel);
                  setCurrentPage(1);
                }}
                options={[
                  { value: 'ALL', label: 'All Levels' },
                  { value: 'BEGINNER', label: 'Beginner' },
                  { value: 'INTERMEDIATE', label: 'Intermediate' },
                  { value: 'ADVANCED', label: 'Advanced' },
                ]}
              />
            </div>
            <div className="min-w-[135px]">
              <Select
                aria-label="Sort courses"
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value as 'examCode' | 'title' | 'duration' | 'newest');
                  setCurrentPage(1);
                }}
                options={[
                  { value: 'examCode', label: 'Exam Code (A–Z)' },
                  { value: 'title', label: 'Title (A–Z)' },
                  { value: 'duration', label: 'Duration' },
                  { value: 'newest', label: 'Newest' },
                ]}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Structured & Personalized Learning Paths Spotlight */}
      {(personalizedPaths.length > 0 || learningPaths.length > 0) && (
        <div className="space-y-3">
          <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wider">
            {personalizedPaths.length > 0
              ? `Personalized Learning Paths (${personalizedPaths.length})`
              : `Structured Learning Paths (${learningPaths.length})`}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {personalizedPaths.length > 0
              ? personalizedPaths.slice(0, 4).map((lp) => (
                  <Card key={lp.id} className="border-sky-100 bg-sky-50/40">
                    <CardContent className="p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant="info" size="sm">{lp.difficultyLevel}</Badge>
                        <span className="text-[11px] font-bold text-sky-800 tabular-nums">
                          {lp.completedCount}/{lp.totalCount} completed ({lp.progressPercentage}%)
                        </span>
                      </div>
                      <p className="font-bold text-sm text-slate-900">{lp.title}</p>
                      <p className="text-xs text-slate-600">{lp.why}</p>
                      <div className="space-y-1.5 pt-1">
                        {lp.steps.map((st) => (
                          <div
                            key={st.courseId}
                            {...makeKeyboardClickableProps(
                              () => navigate(`${detailsBasePath}/${st.courseId}`),
                              `Open course ${st.courseTitle}`
                            )}
                            className="p-2 rounded-lg bg-white border border-slate-200 hover:border-sky-300 hover:bg-sky-50/40 cursor-pointer transition-colors flex items-center justify-between gap-2 text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
                          >
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-900 truncate">
                                {st.stepOrder}. {st.courseTitle}
                              </p>
                              <p className="text-[10px] text-slate-500 truncate">{st.statusReason}</p>
                            </div>
                            <Badge
                              variant={
                                st.stepState === 'COMPLETED'
                                  ? 'success'
                                  : st.stepState === 'IN_PROGRESS'
                                  ? 'info'
                                  : st.stepState === 'READY_TO_START'
                                  ? 'warning'
                                  : 'outline'
                              }
                              size="sm"
                            >
                              {st.stepState.replace(/_/g, ' ')}
                            </Badge>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                ))
              : learningPaths.slice(0, 4).map((lp) => (
                  <Card key={lp.id} className="border-sky-100 bg-sky-50/40">
                    <CardContent className="p-4 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant="info" size="sm">{lp.difficultyLevel}</Badge>
                        {lp.estimatedHours && (
                          <span className="text-[11px] font-semibold text-slate-500">
                            ~{lp.estimatedHours} hrs
                          </span>
                        )}
                      </div>
                      <p className="font-bold text-sm text-slate-900">{lp.title}</p>
                      <p className="text-xs text-slate-600 line-clamp-2">{lp.description}</p>
                      {lp.courses && lp.courses.length > 0 && (
                        <p className="text-[11px] text-sky-800 font-medium">
                          {lp.courses.length} sequenced course(s): {lp.courses.map((s) => s.course.title).join(' -> ')}
                        </p>
                      )}
                    </CardContent>
                  </Card>
                ))}
          </div>
        </div>
      )}

      {/* Notifications / Alerts */}
      {error && (
        <Alert variant="danger" onClose={() => setError(null)}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>{error}</span>
            <Button variant="outline" size="xs" onClick={fetchCourses}>
              Retry
            </Button>
          </div>
        </Alert>
      )}

      {successMsg && (
        <Alert variant="success" onClose={() => setSuccessMsg(null)}>
          {successMsg}
        </Alert>
      )}

      {/* Courses Content Grid */}
      {loading ? (
        <LoadingSpinner size="lg" message="Loading course catalogue..." className="py-20" />
      ) : courses.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="w-8 h-8 text-slate-400" />}
          title="No courses found"
          description={
            searchQuery ||
            selectedProgramme !== 'ALL' ||
            selectedCategory !== 'ALL' ||
            selectedCertLevel !== 'ALL' ||
            selectedDifficulty !== 'ALL'
              ? 'No courses matched your current filter criteria. Try adjusting your search query or resetting filters.'
              : 'There are currently no published courses available in the catalogue.'
          }
          actionLabel="Clear Filters"
          onAction={() => {
            setSearchQuery('');
            setSelectedProgramme('ALL');
            setSelectedCategory('ALL');
            setSelectedCertLevel('ALL');
            setSelectedDifficulty('ALL');
            setSortBy('examCode');
            setCurrentPage(1);
          }}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {courses.map((course) => {
            const isEnrolled = Boolean(course.isEnrolled ?? course.enrollment?.isEnrolled);
            const isEnrolling = enrollingCourseId === course.id;
            const modulesCount = course._count?.modules ?? course.modules?.length ?? 0;
            const totalLessons =
              course.totalLessons ??
              course.modules?.reduce((sum, mod) => sum + (mod.lessons?.length ?? 0), 0) ??
              0;
            const durationHours = course.estimatedDurationMinutes
              ? Math.round((course.estimatedDurationMinutes / 60) * 10) / 10
              : null;
            const progTheme = getProgrammeTheme(
              course.programmeId || course.programme?.id,
              course.programme?.code || course.programme?.title
            );

            return (
              <Card
                key={course.id}
                className={`flex flex-col justify-between hover:shadow-md transition-all duration-200 border-slate-200 ${progTheme.borderAccentClass} ${progTheme.hoverBorderClass}`}
              >
                <div
                  {...makeKeyboardClickableProps(
                    () => navigate(`${detailsBasePath}/${course.id}`),
                    `Open course details for ${course.title}`
                  )}
                  className="cursor-pointer rounded-t-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                  <CardHeader className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {course.examCode && (
                          <span className="px-2 py-0.5 rounded-md text-[11px] font-mono font-bold bg-slate-900 text-white">
                            {course.examCode}
                          </span>
                        )}
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border max-w-[190px] ${progTheme.badgeClass}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${progTheme.dotClass}`} aria-hidden="true" />
                          <span className="truncate">{course.programme?.title || 'Certification Track'}</span>
                        </span>
                        {course.certificationLevel && (
                          <Badge variant="info" size="sm" className="text-[10px]">
                            {course.certificationLevel}
                          </Badge>
                        )}
                        {course.difficultyLevel && (
                          <Badge variant="outline" size="sm" className="text-[10px]">
                            {course.difficultyLevel}
                          </Badge>
                        )}
                      </div>
                      {isEnrolled ? (
                        <Badge variant="success" size="sm" className="flex items-center gap-1">
                          <CheckCircle className="w-3 h-3" />
                          Enrolled
                        </Badge>
                      ) : (
                        <span className="text-[11px] font-semibold text-sky-600 bg-sky-50 px-2 py-0.5 rounded-full border border-sky-100">
                          Approved
                        </span>
                      )}
                    </div>

                    {course.certificationTitle && (
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-sky-700">
                        <Award className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">
                          Aligns to: {course.certificationTitle}
                          {course.certificationType ? ` (${course.certificationType})` : ''}
                        </span>
                      </div>
                    )}

                    <CardTitle className="text-base font-bold text-slate-900 hover:text-sky-700 line-clamp-2 leading-snug">
                      {course.title}
                    </CardTitle>

                    <CardDescription className="line-clamp-3 text-xs text-slate-600 leading-relaxed">
                      {course.description}
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="pt-0 space-y-3">
                    {course.learningObjectives && course.learningObjectives.length > 0 && (
                      <div className="space-y-1 text-[11px] text-slate-600 bg-slate-50/70 p-2.5 rounded-lg border border-slate-100">
                        {course.learningObjectives.slice(0, 2).map((obj, idx) => (
                          <p key={idx} className="flex items-start gap-1.5 line-clamp-1">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0 mt-0.5" />
                            <span className="truncate">{obj}</span>
                          </p>
                        ))}
                      </div>
                    )}

                    {course.skillsCovered && course.skillsCovered.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {course.skillsCovered.slice(0, 3).map((skill, idx) => (
                          <span
                            key={idx}
                            className="text-[10px] px-2 py-0.5 rounded-full bg-sky-50 text-sky-800 border border-sky-100 font-medium"
                          >
                            {skill}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                      <div className="flex items-center gap-1.5 truncate max-w-[140px]">
                        <UserIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">
                          {course.instructor?.name || 'Assigned Trainer'}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 shrink-0 font-medium text-slate-600">
                        <span className="inline-flex items-center gap-1">
                          <Layers className="w-3.5 h-3.5 text-slate-400" />
                          {modulesCount} {modulesCount === 1 ? 'mod' : 'mods'} · {totalLessons} lessons
                        </span>
                        {durationHours !== null && (
                          <span className="inline-flex items-center gap-1 text-slate-500">
                            <Clock className="w-3.5 h-3.5 text-slate-400" />
                            {durationHours}h
                          </span>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </div>

                <CardFooter className="pt-2 bg-slate-50/50 border-t border-slate-100 gap-2">
                  {isEnrolled ? (
                    <Button
                      variant="primary"
                      size="sm"
                      fullWidth
                      icon={<ArrowRight className="w-3.5 h-3.5" />}
                      onClick={() => navigate(`/student/learn/${course.id}`)}
                    >
                      Continue Learning
                    </Button>
                  ) : (
                    <Button
                      variant="primary"
                      size="sm"
                      fullWidth
                      isLoading={isEnrolling}
                      onClick={() => handleEnroll(course.id)}
                    >
                      {isAuthenticated ? 'Enroll Now' : 'Sign In to Enroll'}
                    </Button>
                  )}

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => navigate(`${detailsBasePath}/${course.id}`)}
                    aria-label={`View details for ${course.title}`}
                  >
                    Details
                  </Button>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}

      {/* Pagination Bar */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-slate-200 pt-4 px-2">
          <p className="text-xs text-slate-500 font-medium">
            Page <span className="font-bold text-slate-800">{currentPage}</span> of{' '}
            <span className="font-bold text-slate-800">{totalPages}</span>
          </p>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage <= 1 || loading}
              onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage >= totalPages || loading}
              onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};
