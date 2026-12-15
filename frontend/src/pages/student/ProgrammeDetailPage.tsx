import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { Programme } from '../../types/lms';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Alert } from '../../components/ui/Alert';
import { Textarea } from '../../components/ui/Textarea';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { ErrorState } from '../../components/ui/ErrorState';
import { EmptyState } from '../../components/ui/EmptyState';
import { formatApiErrorDiagnostic } from '../../utils/apiParsers';
import { getProgrammeTheme } from '../../utils/programmeTheme';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Compass,
  Layers,
  Lock,
  ShieldAlert,
  Sparkles,
  Star,
  User as UserIcon,
  Users,
} from 'lucide-react';

export const ProgrammeDetailPage: React.FC = () => {
  const { programmeId } = useParams<{ programmeId: string }>();
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuth();

  const [programme, setProgramme] = useState<Programme | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [requestNotes, setRequestNotes] = useState('');
  const [submittingRequest, setSubmittingRequest] = useState(false);
  const [requestFeedback, setRequestFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const listPath =
    isAuthenticated && user?.role === 'STUDENT'
      ? '/student/programmes'
      : isAuthenticated && user?.role === 'ADMIN'
        ? '/admin/programmes'
        : '/programmes';

  const courseBasePath =
    isAuthenticated && user?.role === 'STUDENT'
      ? '/student/courses'
      : isAuthenticated && user?.role === 'ADMIN'
        ? '/admin/courses'
        : '/courses';

  const fetchProgrammeDetail = useCallback(async () => {
    if (!programmeId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<any>(`/api/v1/programmes/${programmeId}`);
      const payload = res?.data?.programme || res?.programme || res?.data || res;
      setProgramme(payload);
    } catch (err: unknown) {
      setError(formatApiErrorDiagnostic(err, 'Unable to load programme details.').message);
    } finally {
      setLoading(false);
    }
  }, [programmeId]);

  useEffect(() => {
    fetchProgrammeDetail();
  }, [fetchProgrammeDetail]);

  const handleRequestEnrollment = async () => {
    if (!programme) return;
    if (!isAuthenticated) {
      navigate('/login', { state: { from: `/programmes/${programme.id}` } });
      return;
    }
    setSubmittingRequest(true);
    setRequestFeedback(null);
    try {
      const payload = requestNotes.trim() ? { requestNotes: requestNotes.trim() } : {};
      const res = await api.post<any>(`/api/v1/programmes/${programme.id}/enroll-request`, payload);
      setRequestNotes('');
      setRequestFeedback({
        type: 'success',
        message:
          res?.message ||
          `Enrollment request submitted for "${programme.title}". Status is now Pending Approval.`,
      });
      await fetchProgrammeDetail();
    } catch (err: unknown) {
      setRequestFeedback({
        type: 'error',
        message: formatApiErrorDiagnostic(err, 'Unable to submit programme enrollment request.').message,
      });
    } finally {
      setSubmittingRequest(false);
    }
  };

  if (loading) {
    return <LoadingSpinner fullPage message="Loading certification programme pathway..." />;
  }

  if (error || !programme) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12">
        <ErrorState
          title="Programme Not Available"
          message={error || 'The requested certification programme could not be found.'}
          onRetry={fetchProgrammeDetail}
          action={
            <Button variant="primary" size="sm" onClick={() => navigate(listPath)}>
              Back to Programmes
            </Button>
          }
        />
      </div>
    );
  }

  const certs = programme.certifications || [];
  const courses = programme.courses || [];
  const prerequisites = programme.requiredPrerequisites || [];
  const nextPathways = programme.prerequisiteFor || [];
  const learningPaths = programme.learningPaths || [];
  const competencies = programme.competencyMappings || [];
  const isStudent = isAuthenticated && user?.role === 'STUDENT';
  const myEnrollment = programme.myEnrollment || null;
  const enrollmentStatus = myEnrollment?.status || 'NOT_ENROLLED';
  const isApprovedStudent = enrollmentStatus === 'APPROVED';
  const isCourseLockedForViewer = isStudent && !isApprovedStudent;
  const progTheme = getProgrammeTheme(programme.id, programme.code || programme.title);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to={listPath}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-sky-700 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Programmes Listing
        </Link>

        {user?.role === 'ADMIN' && (
          <Button variant="outline" size="xs" onClick={() => navigate('/admin/programmes')}>
            Manage in Admin Portal
          </Button>
        )}
      </div>

      {/* Hero Overview Card */}
      <div className="bg-gradient-to-br from-slate-900 via-sky-950 to-slate-900 rounded-2xl p-6 sm:p-8 text-white shadow-xl space-y-5 relative overflow-hidden">
        <div className={`absolute top-0 left-0 right-0 h-1.5 ${progTheme.topBarClass}`} aria-hidden="true" />
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${progTheme.badgeClass}`}
          >
            <span className={`w-2 h-2 rounded-full ${progTheme.dotClass}`} aria-hidden="true" />
            {progTheme.label}
          </span>
          {programme.certificationCategory && (
            <Badge variant="info" size="sm" className="bg-sky-500/20 text-sky-200 border-sky-400/30">
              {programme.certificationCategory}
            </Badge>
          )}
          {programme.certificationLevel && (
            <Badge variant="outline" size="sm" className="border-amber-400/40 text-amber-200">
              {programme.certificationLevel}
            </Badge>
          )}
          {programme.code && (
            <span className="text-xs font-mono text-slate-300 bg-white/10 px-2.5 py-0.5 rounded-md">
              {programme.code}
            </span>
          )}
          {programme.status !== 'ACTIVE' && (
            <Badge variant="warning" size="sm">
              {programme.status}
            </Badge>
          )}
        </div>

        <div className="space-y-2 max-w-4xl">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{programme.title}</h1>
          {programme.shortDescription && (
            <p className="text-sm sm:text-base text-sky-100 font-medium">{programme.shortDescription}</p>
          )}
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed pt-1">{programme.description}</p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-white/10 text-xs">
          <div className="flex items-center gap-2">
            <Award className="w-4 h-4 text-amber-400 shrink-0" />
            <div>
              <span className="text-slate-400 block text-[10px] uppercase">Certifications</span>
              <span className="font-bold">{certs.length} Credentials</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-sky-400 shrink-0" />
            <div>
              <span className="text-slate-400 block text-[10px] uppercase">Associated Courses</span>
              <span className="font-bold">{courses.length} Available</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-emerald-400 shrink-0" />
            <div>
              <span className="text-slate-400 block text-[10px] uppercase">Est. Duration</span>
              <span className="font-bold">
                {programme.estimatedDurationHours ? `${programme.estimatedDurationHours} Hours` : 'Self-paced'}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-indigo-300 shrink-0" />
            <div>
              <span className="text-slate-400 block text-[10px] uppercase">Target Audience</span>
              <span className="font-bold line-clamp-1">{programme.targetRole || 'Professionals & Learners'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Programme Enrollment Status & Request Workflow */}
      <Card
        className={
          enrollmentStatus === 'APPROVED'
            ? 'border-emerald-200 bg-emerald-50/40'
            : enrollmentStatus === 'PENDING'
              ? 'border-amber-200 bg-amber-50/40'
              : enrollmentStatus === 'REJECTED'
                ? 'border-rose-200 bg-rose-50/40'
                : 'border-sky-200 bg-sky-50/40'
        }
      >
        <CardContent className="p-5 sm:p-6 space-y-4">
          {requestFeedback && (
            <Alert
              variant={requestFeedback.type === 'success' ? 'success' : 'danger'}
              onClose={() => setRequestFeedback(null)}
            >
              {requestFeedback.message}
            </Alert>
          )}

          {!isAuthenticated ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Badge variant="outline" size="sm">Not Enrolled</Badge>
                  <span className="text-sm font-bold text-slate-900">Programme Enrollment Required</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Create a student account or sign in to submit an enrollment request for Administrator review before accessing programme courses and learning resources.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button variant="outline" size="sm" onClick={() => navigate('/login')}>
                  Sign In
                </Button>
                <Button variant="primary" size="sm" onClick={() => navigate('/register')}>
                  Register as Student
                </Button>
              </div>
            </div>
          ) : isStudent ? (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Enrollment Status:
                    </span>
                    <Badge
                      variant={
                        enrollmentStatus === 'APPROVED'
                          ? 'success'
                          : enrollmentStatus === 'PENDING'
                            ? 'warning'
                            : enrollmentStatus === 'REJECTED'
                              ? 'danger'
                              : 'outline'
                      }
                      size="sm"
                    >
                      {myEnrollment?.statusLabel ||
                        (enrollmentStatus === 'PENDING'
                          ? 'Pending Approval'
                          : enrollmentStatus === 'APPROVED'
                            ? 'Approved'
                            : enrollmentStatus === 'REJECTED'
                              ? 'Rejected'
                              : 'Not Enrolled')}
                    </Badge>
                  </div>

                  {enrollmentStatus === 'NOT_ENROLLED' && (
                    <p className="text-xs text-slate-700 leading-relaxed">
                      You are not yet enrolled in this programme. Submit an enrollment request below; once an Administrator approves your request, all associated courses, modules, and learning resources will unlock.
                    </p>
                  )}

                  {enrollmentStatus === 'PENDING' && (
                    <div className="space-y-1 text-xs text-amber-900">
                      <p className="font-semibold">
                        Your enrollment request is awaiting Administrator review.
                      </p>
                      {myEnrollment?.requestedAt && (
                        <p className="text-amber-800">
                          Submitted on {new Date(myEnrollment.requestedAt).toLocaleString()}. Courses, lessons, assessments, and restricted materials remain locked until approved.
                        </p>
                      )}
                    </div>
                  )}

                  {enrollmentStatus === 'APPROVED' && (
                    <div className="space-y-1 text-xs text-emerald-900">
                      <p className="font-semibold">
                        You are approved and enrolled in {programme.title}.
                      </p>
                      <p className="text-emerald-800">
                        {myEnrollment?.approvedAt || myEnrollment?.reviewedAt
                          ? `Approved on ${new Date((myEnrollment.approvedAt || myEnrollment.reviewedAt)!).toLocaleString()}. `
                          : ''}
                        You can open any related course below to enroll and start studying lessons.
                      </p>
                    </div>
                  )}

                  {enrollmentStatus === 'REJECTED' && (
                    <div className="space-y-1.5 text-xs text-rose-900">
                      <p className="font-semibold">
                        Your previous enrollment request was rejected
                        {myEnrollment?.reviewedAt
                          ? ` on ${new Date(myEnrollment.reviewedAt).toLocaleString()}`
                          : ''}.
                      </p>
                      {myEnrollment?.rejectionReason && (
                        <div className="p-2.5 rounded-lg bg-white/80 border border-rose-200 text-rose-900">
                          <span className="font-bold">Administrator Reason: </span>
                          {myEnrollment.rejectionReason}
                        </div>
                      )}
                      <p className="text-rose-800">
                        Course and learning material access remains restricted. You may update your notes below and resubmit for review.
                      </p>
                    </div>
                  )}
                </div>

                {enrollmentStatus === 'PENDING' && (
                  <Button variant="outline" size="sm" disabled className="shrink-0">
                    Pending Approval
                  </Button>
                )}
              </div>

              {(enrollmentStatus === 'NOT_ENROLLED' || enrollmentStatus === 'REJECTED') && (
                <div className="pt-2 border-t border-slate-200/70 flex flex-col sm:flex-row sm:items-end gap-3">
                  <div className="flex-1">
                    <Textarea
                      label="Optional Enrollment Notes / Learning Goal"
                      rows={2}
                      placeholder="Briefly share your background or reason for joining this certification pathway (optional)..."
                      value={requestNotes}
                      onChange={(e) => setRequestNotes(e.target.value)}
                      disabled={submittingRequest}
                    />
                  </div>
                  <Button
                    variant="primary"
                    size="sm"
                    isLoading={submittingRequest}
                    onClick={handleRequestEnrollment}
                    className="shrink-0"
                  >
                    {enrollmentStatus === 'REJECTED' ? 'Resubmit Enrollment Request' : 'Request Enrollment'}
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3 text-xs text-slate-700">
              <span>Viewing programme pathway as <strong>{user?.role}</strong>.</span>
              {user?.role === 'ADMIN' && (
                <Button variant="outline" size="xs" onClick={() => navigate('/admin/enrollments')}>
                  Review Student Enrollment Requests
                </Button>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Columns: Certifications, Courses & Progression */}
        <div className="lg:col-span-2 space-y-6">
          {/* Certifications Included */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Award className="w-5 h-5 text-sky-600" />
                Certifications Included in This Pathway ({certs.length})
              </CardTitle>
              <CardDescription>
                Exact credential names, exam codes, and tier indicators from the December 2026 Microsoft Certifications Poster.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {certs.length === 0 ? (
                <p className="text-xs text-slate-500 italic">No certification credentials have been attached to this programme yet.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {certs.map((cert) => (
                    <div
                      key={cert.id}
                      className="p-3.5 rounded-xl border border-slate-200 bg-white hover:border-sky-300 transition-colors space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[11px] font-mono font-bold ${
                            cert.certificationType === 'GitHub'
                              ? 'bg-violet-600 text-white'
                              : cert.certificationType === 'Microsoft business'
                                ? 'bg-fuchsia-700 text-white'
                                : 'bg-slate-900 text-white'
                          }`}
                        >
                          {cert.examCode}
                        </span>
                        <div className="flex items-center gap-1">
                          {cert.isNew && (
                            <Badge variant="info" size="sm">
                              New
                            </Badge>
                          )}
                          {cert.isExpert && (
                            <Badge variant="warning" size="sm">
                              <Star className="w-3 h-3 fill-amber-500 text-amber-600" />
                              Expert
                            </Badge>
                          )}
                        </div>
                      </div>
                      <p className="text-xs font-bold text-slate-900 leading-snug">{cert.title}</p>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                        <span>{cert.certificationType}</span>
                        {cert.hasPrerequisites && (
                          <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
                            <ShieldAlert className="w-3 h-3" />
                            Prerequisites required
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Related Courses */}
          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-indigo-600" />
                  Related Courses ({courses.length})
                </CardTitle>
                <CardDescription>
                  Published and accessible courses mapped to this certification pathway.
                </CardDescription>
              </div>
              <Button
                variant="outline"
                size="xs"
                onClick={() => navigate(courseBasePath)}
              >
                Full Course Catalogue
              </Button>
            </CardHeader>
            <CardContent>
              {courses.length === 0 ? (
                <EmptyState
                  icon={<BookOpen className="w-8 h-8 text-slate-400" />}
                  title="Courses Being Prepared for This Pathway"
                  description="This Microsoft certification programme is active and defined in the catalogue; preparation courses are currently being authored and published into this pathway."
                  actionLabel="Browse Available Courses"
                  onAction={() => navigate(courseBasePath)}
                />
              ) : (
                <div className="space-y-3">
                  {courses.map((course) => (
                    <div
                      key={course.id}
                      className="p-4 rounded-xl border border-slate-200 hover:border-sky-300 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1.5 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {course.category && (
                            <Badge variant="info" size="sm">
                              {course.category}
                            </Badge>
                          )}
                          {course.difficultyLevel && (
                            <Badge variant="outline" size="sm">
                              {course.difficultyLevel}
                            </Badge>
                          )}
                          {course.publicationStatus !== 'PUBLISHED' && (
                            <Badge variant="warning" size="sm">
                              {course.publicationStatus}
                            </Badge>
                          )}
                        </div>
                        <h3 className="text-sm font-bold text-slate-900">{course.title}</h3>
                        <p className="text-xs text-slate-600 line-clamp-2">{course.description}</p>
                        <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-500 pt-1">
                          {course.instructor && (
                            <span className="inline-flex items-center gap-1">
                              <UserIcon className="w-3 h-3" />
                              {course.instructor.name}
                            </span>
                          )}
                          <span>{course._count?.modules ?? 0} Modules</span>
                          {course.estimatedDurationMinutes && (
                            <span>{Math.round(course.estimatedDurationMinutes / 60 * 10) / 10} hrs</span>
                          )}
                        </div>
                      </div>

                      <Button
                        variant={isCourseLockedForViewer ? 'outline' : 'primary'}
                        size="sm"
                        disabled={isCourseLockedForViewer}
                        className="shrink-0 gap-1.5"
                        onClick={() => navigate(`${courseBasePath}/${course.id}`)}
                      >
                        {isCourseLockedForViewer ? (
                          <>
                            <Lock className="w-3.5 h-3.5" />
                            Approval Required
                          </>
                        ) : (
                          <>
                            Open Course
                            <ArrowRight className="w-4 h-4" />
                          </>
                        )}
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Learning Progression & Prerequisites */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Compass className="w-5 h-5 text-emerald-600" />
                Learning Progression &amp; Prerequisites
              </CardTitle>
              <CardDescription>
                Recommended sequence across the poster hierarchy before and after this programme.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {programme.prerequisitesSummary && (
                <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5">
                  <Lock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">Prerequisite Guidance</p>
                    <p className="mt-0.5 leading-relaxed">{programme.prerequisitesSummary}</p>
                  </div>
                </div>
              )}

              {prerequisites.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                    Recommended Prior Pathway
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {prerequisites.map((item) => {
                      const prev = item.prerequisiteProgramme;
                      if (!prev) return null;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => navigate(`${listPath}/${prev.id}`)}
                          className="text-left p-3 rounded-xl border border-slate-200 hover:border-sky-300 bg-slate-50/60 transition-colors"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] font-bold uppercase text-sky-700">{item.relationType}</span>
                            {prev.certificationLevel && (
                              <Badge variant="outline" size="sm">
                                {prev.certificationLevel}
                              </Badge>
                            )}
                          </div>
                          <p className="text-xs font-bold text-slate-900 mt-1">{prev.title}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {nextPathways.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                    Next Advancement Pathway
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {nextPathways.map((item) => {
                      const next = item.programme;
                      if (!next) return null;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => navigate(`${listPath}/${next.id}`)}
                          className="text-left p-3 rounded-xl border border-slate-200 hover:border-emerald-300 bg-emerald-50/40 transition-colors flex items-center justify-between gap-2"
                        >
                          <div>
                            {next.certificationLevel && (
                              <span className="text-[10px] font-bold uppercase text-emerald-700">
                                {next.certificationLevel}
                              </span>
                            )}
                            <p className="text-xs font-bold text-slate-900">{next.title}</p>
                          </div>
                          <ArrowRight className="w-4 h-4 text-emerald-600 shrink-0" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {learningPaths.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <p className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                    Structured Learning Paths ({learningPaths.length})
                  </p>
                  {learningPaths.map((lp) => (
                    <div key={lp.id} className="p-3 rounded-xl border border-slate-200 bg-white space-y-2">
                      <p className="text-xs font-bold text-slate-900">{lp.title}</p>
                      <p className="text-[11px] text-slate-600">{lp.description}</p>
                    </div>
                  ))}
                </div>
              )}

              {prerequisites.length === 0 && nextPathways.length === 0 && !programme.prerequisitesSummary && (
                <p className="text-xs text-slate-500">No prerequisites required. Learners may begin directly with this programme.</p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Objectives, Skills, Audience & Governance */}
        <div className="space-y-6">
          {/* Target Role */}
          {programme.targetRole && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Users className="w-4 h-4 text-sky-600" />
                  Target Learner &amp; Role
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-slate-700 leading-relaxed">{programme.targetRole}</p>
              </CardContent>
            </Card>
          )}

          {/* Learning Objectives */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                Learning Objectives
              </CardTitle>
            </CardHeader>
            <CardContent>
              {programme.learningObjectives && programme.learningObjectives.length > 0 ? (
                <ul className="space-y-2.5 text-xs text-slate-700">
                  {programme.learningObjectives.map((obj, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                      <span className="leading-relaxed">{obj}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-slate-500 italic">No explicit learning objectives listed yet.</p>
              )}
            </CardContent>
          </Card>

          {/* Skills & Competencies */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-indigo-600" />
                Skills &amp; Competencies Covered
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {programme.skillsCovered && programme.skillsCovered.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {programme.skillsCovered.map((skill, idx) => (
                    <Badge key={idx} variant="info" size="sm">
                      {skill}
                    </Badge>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500 italic">Skills summary not yet configured.</p>
              )}

              {competencies.length > 0 && (
                <div className="pt-2 border-t border-slate-100 space-y-1.5">
                  <p className="text-[11px] font-bold text-slate-600">Employability Framework Mappings</p>
                  {competencies.map((cm) => (
                    <div key={cm.id} className="text-xs text-slate-700 flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                      <span>{cm.competency.name}</span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Audit & Attribution Metadata */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <Calendar className="w-4 h-4 text-slate-500" />
                Programme Governance
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs text-slate-600">
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Programme Status</span>
                <span className="font-semibold text-slate-900">{programme.status}</span>
              </div>
              {programme.createdBy && (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">Created By</span>
                  <span className="font-semibold text-slate-900">{programme.createdBy.name}</span>
                </div>
              )}
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Created Date</span>
                <span>{new Date(programme.createdAt).toLocaleDateString()}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Last Updated</span>
                <span>{new Date(programme.updatedAt).toLocaleDateString()}</span>
              </div>
              <p className="text-[11px] text-slate-400 pt-2 border-t border-slate-100 leading-relaxed">
                Independent certification preparation pathway aligned with the December 2026 Microsoft Certifications Poster.
                Not affiliated with or officially endorsed by Microsoft unless stated.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};
