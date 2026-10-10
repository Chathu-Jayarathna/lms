import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
import { Course, Programme } from '../../types/lms';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { Alert } from '../../components/ui/Alert';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { EmptyState } from '../../components/ui/EmptyState';
import {
  Search,
  BookOpen,
  User as UserIcon,
  CheckCircle,
  GraduationCap,
  Layers,
  ArrowRight,
  Filter,
} from 'lucide-react';

export const CourseCataloguePage: React.FC = () => {
  const navigate = useNavigate();

  const [courses, setCourses] = useState<Course[]>([]);
  const [programmes, setProgrammes] = useState<Programme[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Filters & Pagination
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProgramme, setSelectedProgramme] = useState<string>('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCourses, setTotalCourses] = useState(0);

  // Enrollment mutation state
  const [enrollingCourseId, setEnrollingCourseId] = useState<string | null>(null);

  const fetchProgrammes = async () => {
    try {
      const res = await api.get<any>('/api/v1/programmes');
      const items = Array.isArray(res) ? res : res?.items || res?.data || [];
      setProgrammes(items);
    } catch {
      // non-fatal
    }
  };

  const fetchCourses = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params: Record<string, string | number> = {
        page: currentPage,
        limit: 9,
      };

      if (searchQuery.trim()) {
        params.search = searchQuery.trim();
      }

      if (selectedProgramme !== 'ALL') {
        params.programmeId = selectedProgramme;
      }

      const res = await api.get<any>('/api/v1/courses', params);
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
      setError(err instanceof Error ? err.message : 'Failed to load course catalogue.');
    } finally {
      setLoading(false);
    }
  }, [currentPage, searchQuery, selectedProgramme]);

  useEffect(() => {
    fetchProgrammes();
  }, []);

  useEffect(() => {
    fetchCourses();
  }, [fetchCourses]);

  const handleEnroll = async (courseId: string) => {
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
                Skill Development Catalog
              </Badge>
              <span className="text-xs text-slate-500 font-medium">
                {totalCourses} Courses Available
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Course Catalogue
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-2xl">
              Discover industry-aligned courses designed for real-world employability.
              Enroll to access learning materials, video lectures, assessments, and AI tutoring.
            </p>
          </div>

          <Button
            variant="outline"
            size="sm"
            icon={<GraduationCap className="w-4 h-4 text-sky-600" />}
            onClick={() => navigate('/student/my-courses')}
          >
            My Enrolled Courses
          </Button>
        </div>

        {/* Search & Filter Bar */}
        <div className="mt-6 pt-6 border-t border-slate-100 grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-8">
            <Input
              placeholder="Search courses by title, keyword, or topic..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              icon={<Search className="w-4 h-4 text-slate-400" />}
              fullWidth
            />
          </div>

          <div className="md:col-span-4 flex items-center gap-2">
            <Filter className="w-4 h-4 text-slate-400 shrink-0 hidden sm:block" />
            <select
              aria-label="Filter by Programme"
              value={selectedProgramme}
              onChange={(e) => {
                setSelectedProgramme(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full text-xs font-semibold rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-800 shadow-xs focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500"
            >
              <option value="ALL">All Programmes</option>
              {programmes.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Notifications / Alerts */}
      {error && (
        <Alert variant="danger" onClose={() => setError(null)}>
          {error}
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
            searchQuery || selectedProgramme !== 'ALL'
              ? 'No courses matched your current filter criteria. Try adjusting your search query or selecting a different programme.'
              : 'There are currently no published courses available in the catalogue.'
          }
          actionLabel="Clear Filters"
          onAction={() => {
            setSearchQuery('');
            setSelectedProgramme('ALL');
            setCurrentPage(1);
          }}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {courses.map((course) => {
            const isEnrolled = course.isEnrolled;
            const isEnrolling = enrollingCourseId === course.id;

            return (
              <Card
                key={course.id}
                className="flex flex-col justify-between hover:shadow-md transition-shadow duration-200 border-slate-200"
              >
                <CardHeader className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="default" size="sm" className="truncate max-w-[180px]">
                      {course.programme?.title || 'Employability'}
                    </Badge>
                    {isEnrolled ? (
                      <Badge variant="success" size="sm" className="flex items-center gap-1">
                        <CheckCircle className="w-3 h-3" />
                        Enrolled
                      </Badge>
                    ) : (
                      <span className="text-[11px] font-semibold text-sky-600 bg-sky-50 px-2 py-0.5 rounded-full border border-sky-100">
                        Open
                      </span>
                    )}
                  </div>

                  <CardTitle className="text-base font-bold text-slate-900 line-clamp-2 leading-snug">
                    {course.title}
                  </CardTitle>

                  <CardDescription className="line-clamp-3 text-xs text-slate-600 leading-relaxed">
                    {course.description}
                  </CardDescription>
                </CardHeader>

                <CardContent className="pt-0 space-y-3">
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                    <div className="flex items-center gap-1.5 truncate max-w-[160px]">
                      <UserIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">
                        {course.instructor?.name || 'Assigned Trainer'}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0 font-medium text-slate-600">
                      <Layers className="w-3.5 h-3.5 text-slate-400" />
                      <span>{course.totalLessons ?? course.modules?.length ?? 0} lessons</span>
                    </div>
                  </div>
                </CardContent>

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
                      Enroll Now
                    </Button>
                  )}

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => navigate(`/student/courses/${course.id}`)}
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
