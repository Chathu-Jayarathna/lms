import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import {
  Course,
  CourseApprovalStatus,
  CourseLifecycleStatus,
  CoursePrerequisiteItem,
  CourseReviewHistoryEntry,
  CourseVisibility,
  DifficultyLevel,
  EnrollmentMode,
  Programme,
  PublicationStatus,
} from '../../types/lms';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Textarea } from '../../components/ui/Textarea';
import { Alert } from '../../components/ui/Alert';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { CourseVersionsModal } from '../../components/CourseVersionsModal';
import {
  BookOpen,
  ArrowLeft,
  Save,
  Send,
  ShieldAlert,
  History,
  Eye,
  Layers,
  Award,
  Clock,
} from 'lucide-react';

export const CourseEditorPage: React.FC = () => {
  const { courseId } = useParams<{ courseId: string }>();
  const isEditing = Boolean(courseId);
  const navigate = useNavigate();
  const { user } = useAuth();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [learningObjectivesText, setLearningObjectivesText] = useState('');
  const [prerequisites, setPrerequisites] = useState('');
  const [difficultyLevel, setDifficultyLevel] = useState<DifficultyLevel>('BEGINNER');
  const [estimatedDurationMinutes, setEstimatedDurationMinutes] = useState<string>('');
  const [visibility, setVisibility] = useState<CourseVisibility>('PUBLIC');
  const [enrollmentMode, setEnrollmentMode] = useState<EnrollmentMode>('SELF_ENROLL');
  const [maxEnrollments, setMaxEnrollments] = useState<string>('');
  const [approvalStatus, setApprovalStatus] = useState<CourseApprovalStatus>('NONE');
  const [reviewFeedback, setReviewFeedback] = useState<string | null>(null);
  const [courseVersion, setCourseVersion] = useState<number>(1);
  const [structuredPrereqs, setStructuredPrereqs] = useState<CoursePrerequisiteItem[]>([]);
  const [availableCourses, setAvailableCourses] = useState<Course[]>([]);
  const [selectedPrereqId, setSelectedPrereqId] = useState('');
  const [savingPrereq, setSavingPrereq] = useState(false);
  const [programmeId, setProgrammeId] = useState<string>('');
  const [examCode, setExamCode] = useState<string>('');
  const [certificationTitle, setCertificationTitle] = useState<string>('');
  const [certificationLevel, setCertificationLevel] = useState<string>('');
  const [certificationType, setCertificationType] = useState<string>('');
  const [skillsText, setSkillsText] = useState<string>('');
  const [lifecycleStatus, setLifecycleStatus] = useState<CourseLifecycleStatus>('DRAFT');
  const [reviewHistory, setReviewHistory] = useState<CourseReviewHistoryEntry[]>([]);
  const [publicationStatus, setPublicationStatus] = useState<PublicationStatus>('DRAFT');
  const [certificateEnabled, setCertificateEnabled] = useState(true);
  const [certificateRequirePassingQuizzes, setCertificateRequirePassingQuizzes] = useState(true);
  const [certificateMinQuizScore, setCertificateMinQuizScore] = useState<string>('');
  const [certificateRequireCompetency, setCertificateRequireCompetency] = useState(false);

  const [programmes, setProgrammes] = useState<Programme[]>([]);
  const [categorySuggestions, setCategorySuggestions] = useState<string[]>([]);
  const [versionsModalOpen, setVersionsModalOpen] = useState(false);
  const [loading, setLoading] = useState(isEditing);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [isForbidden, setIsForbidden] = useState(false);

  // Fetch programmes for dropdown
  useEffect(() => {
    const fetchProgrammes = async () => {
      try {
        const [res, catRes] = await Promise.all([
          api.get<any>('/api/v1/programmes'),
          api.get<any>('/api/v1/courses/categories').catch(() => ({ categories: [] })),
        ]);
        const list: Programme[] = Array.isArray(res)
          ? res
          : res?.programmes || res?.data?.programmes || res?.data || [];
        setProgrammes(list.filter((p) => p.status !== 'ARCHIVED'));
        const catItems = catRes?.categories || catRes?.data?.categories || [];
        if (Array.isArray(catItems)) {
          setCategorySuggestions(catItems.map((c: { name: string }) => c.name).filter(Boolean));
        }
      } catch {
        // Soft fallback
      }
    };
    fetchProgrammes();
  }, []);

  // Fetch course details if editing
  useEffect(() => {
    if (!courseId) return;

    const fetchCourse = async () => {
      setLoading(true);
      setError(null);
      setIsForbidden(false);
      try {
        const res = await api.get<any>(`/api/v1/courses/${courseId}`);
        const course: Course = res?.course || res?.data?.course || res?.data || res;

        // Verify authorization check
        const canManage =
          course.permissions?.canManage !== undefined
            ? course.permissions.canManage
            : !course.instructorId || course.instructorId === user?.id;
        if (user && user.role === 'INSTRUCTOR' && !canManage) {
          setIsForbidden(true);
          setError('You do not have permission to edit or manage this course.');
          return;
        }

        setTitle(course.title || '');
        setDescription(course.description || '');
        setCategory(course.category || '');
        setLearningObjectivesText(
          Array.isArray(course.learningObjectives) ? course.learningObjectives.join('\n') : ''
        );
        setPrerequisites(course.prerequisites || '');
        setDifficultyLevel(course.difficultyLevel || 'BEGINNER');
        setEstimatedDurationMinutes(
          course.estimatedDurationMinutes ? String(course.estimatedDurationMinutes) : ''
        );
        setVisibility(course.visibility || 'PUBLIC');
        setEnrollmentMode(course.enrollmentMode || 'SELF_ENROLL');
        setMaxEnrollments(course.maxEnrollments ? String(course.maxEnrollments) : '');
        setApprovalStatus(course.approvalStatus || 'NONE');
        setLifecycleStatus(course.lifecycleStatus || 'DRAFT');
        setReviewHistory(Array.isArray(course.reviewHistory) ? course.reviewHistory : []);
        setReviewFeedback(course.reviewFeedback || null);
        setCourseVersion(course.version || 1);
        setProgrammeId(course.programmeId || '');
        setExamCode(course.examCode || '');
        setCertificationTitle(course.certificationTitle || '');
        setCertificationLevel(course.certificationLevel || '');
        setCertificationType(course.certificationType || '');
        setSkillsText(Array.isArray(course.skillsCovered) ? course.skillsCovered.join(', ') : '');
        setPublicationStatus(course.publicationStatus || 'DRAFT');
        setCertificateEnabled(course.certificateEnabled ?? true);
        setCertificateRequirePassingQuizzes(course.certificateRequirePassingQuizzes ?? true);
        setCertificateMinQuizScore(
          course.certificateMinQuizScore !== null && course.certificateMinQuizScore !== undefined
            ? String(course.certificateMinQuizScore)
            : ''
        );
        setCertificateRequireCompetency(course.certificateRequireCompetency ?? false);

        try {
          const [pRes, cListRes] = await Promise.all([
            api.get<any>(`/api/v1/courses/${courseId}/prerequisites`),
            api.get<any>('/api/v1/courses?limit=50'),
          ]);
          const pItems = pRes?.prerequisites || pRes?.data?.prerequisites || [];
          const cItems = cListRes?.items || cListRes?.data?.items || cListRes?.data || [];
          if (Array.isArray(pItems)) setStructuredPrereqs(pItems);
          if (Array.isArray(cItems)) {
            setAvailableCourses(cItems.filter((c: Course) => c.id !== courseId));
          }
        } catch {
          // Non-fatal fallback
        }
      } catch (err: any) {
        if (err?.statusCode === 403 || err?.message?.toLowerCase().includes('permission') || err?.message?.toLowerCase().includes('forbidden')) {
          setIsForbidden(true);
          setError('Authorization Failure: You are not authorized to edit this course.');
        } else {
          setError(err instanceof Error ? err.message : 'Could not fetch course details.');
        }
      } finally {
        setLoading(false);
      }
    };

    fetchCourse();
  }, [courseId, user]);

  const validateForm = () => {
    const errs: Record<string, string> = {};
    if (!title.trim()) {
      errs.title = 'Course title is required.';
    } else if (title.trim().length < 3) {
      errs.title = 'Course title must be at least 3 characters.';
    } else if (title.trim().length > 200) {
      errs.title = 'Course title cannot exceed 200 characters.';
    }

    if (!description.trim()) {
      errs.description = 'Course description is required.';
    } else if (description.trim().length < 10) {
      errs.description = 'Course description must be at least 10 characters long.';
    }

    setValidationErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (targetStatus?: PublicationStatus, submitForReview?: boolean) => {
    if (!validateForm()) return;

    setSubmitting(true);
    setError(null);

    const finalStatus = user?.role === 'ADMIN' ? targetStatus || publicationStatus : 'DRAFT';
    const objectives = learningObjectivesText
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length >= 2);
    const parsedSkills = skillsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const payload = {
      title: title.trim(),
      description: description.trim(),
      category: category.trim() || null,
      learningObjectives: objectives,
      prerequisites: prerequisites.trim() || null,
      difficultyLevel,
      estimatedDurationMinutes: estimatedDurationMinutes ? Number(estimatedDurationMinutes) : null,
      visibility,
      enrollmentMode,
      maxEnrollments: maxEnrollments ? Number(maxEnrollments) : null,
      programmeId: programmeId || null,
      examCode: examCode.trim() || null,
      certificationTitle: certificationTitle.trim() || null,
      certificationLevel: certificationLevel.trim() || null,
      certificationType: certificationType.trim() || null,
      isMicrosoftAligned: Boolean(examCode.trim()),
      skillsCovered: parsedSkills,
      publicationStatus: submitForReview ? 'DRAFT' : finalStatus,
      certificateEnabled,
      certificateRequirePassingQuizzes,
      certificateMinQuizScore: certificateMinQuizScore ? Number(certificateMinQuizScore) : null,
      certificateRequireCompetency,
    };

    try {
      let targetCourseId = courseId;
      if (isEditing) {
        await api.patch(`/api/v1/courses/${courseId}`, payload);
      } else {
        const res = await api.post<any>('/api/v1/courses', payload);
        targetCourseId = res?.course?.id || res?.data?.course?.id;
      }

      if (submitForReview && targetCourseId) {
        await api.post(`/api/v1/courses/${targetCourseId}/submit-for-approval`);
      }

      if (!isEditing && !submitForReview && targetCourseId) {
        navigate(`/instructor/courses/${targetCourseId}/curriculum`);
      } else {
        navigate('/instructor/courses');
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save course.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <LoadingSpinner size="lg" message="Loading course editor..." className="py-24" />;
  }

  if (isForbidden) {
    return (
      <div className="max-w-2xl mx-auto py-12 space-y-4">
        <Card className="border-rose-200 bg-rose-50/50">
          <CardContent className="p-8 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center mx-auto">
              <ShieldAlert className="w-8 h-8" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-rose-950">Access Denied: Course Authorization Guard</h2>
              <p className="text-xs sm:text-sm text-rose-700 mt-2 max-w-md mx-auto leading-relaxed">
                You do not have permission to view or modify this course. Instructors are strictly restricted to courses assigned directly to their profile.
              </p>
            </div>
            <Button
              variant="outline"
              onClick={() => navigate('/instructor/courses')}
              className="gap-2 bg-white"
            >
              <ArrowLeft className="w-4 h-4" />
              Return to Assigned Courses
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header and Back Button */}
      <div className="flex items-center justify-between">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate('/instructor/courses')}
          className="gap-2 text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Assigned Courses
        </Button>

        <div className="flex items-center gap-3">
          {isEditing && courseId && (
            <>
              <Button
                type="button"
                variant="outline"
                size="xs"
                icon={<Layers className="w-3.5 h-3.5 text-sky-600" />}
                onClick={() => navigate(`/instructor/courses/${courseId}/curriculum`)}
              >
                Curriculum Builder
              </Button>
              <Button
                type="button"
                variant="outline"
                size="xs"
                icon={<Eye className="w-3.5 h-3.5 text-slate-600" />}
                onClick={() => navigate(`/instructor/courses/${courseId}/preview`)}
              >
                Preview Course
              </Button>
              <Button
                type="button"
                variant="outline"
                size="xs"
                icon={<History className="w-3.5 h-3.5 text-indigo-600" />}
                onClick={() => setVersionsModalOpen(true)}
              >
                Versions (v{courseVersion})
              </Button>
            </>
          )}
          <span className="text-xs text-slate-400 font-mono">
            {isEditing ? `Editing Course ID: ${courseId}` : 'New Course Draft'}
          </span>
        </div>
      </div>

      <Card>
        <CardHeader className="border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <CardTitle className="text-lg font-bold text-slate-900">
                {isEditing ? 'Edit Vocational Course' : 'Create New Vocational Course'}
              </CardTitle>
              <CardDescription className="text-xs text-slate-500">
                Define the course curriculum title, description, programme classification, and initial publication state.
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-6 space-y-5">
          {error && (
            <Alert variant="danger" title="Error Saving Course">
              {error}
            </Alert>
          )}

          {isEditing && approvalStatus !== 'NONE' && (
            <Alert
              variant={
                approvalStatus === 'APPROVED'
                  ? 'success'
                  : approvalStatus === 'PENDING_REVIEW'
                  ? 'info'
                  : 'warning'
              }
              title={`Approval Status: ${approvalStatus.replace('_', ' ')} (v${courseVersion})`}
            >
              {reviewFeedback || 'Course approval workflow metadata is synchronized with administration review.'}
            </Alert>
          )}

          {/* Title Field */}
          <div className="space-y-1.5">
            <label htmlFor="course-title" className="block text-xs font-bold text-slate-700">
              Course Title <span className="text-rose-500">*</span>
            </label>
            <Input
              id="course-title"
              type="text"
              placeholder="e.g. Workplace Communication, Professional Ethics & Protocols"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (validationErrors.title) setValidationErrors((prev) => ({ ...prev, title: '' }));
              }}
              error={validationErrors.title}
              disabled={submitting}
            />
            <p className="text-[11px] text-slate-400">
              A concise, descriptive title representing the course competencies.
            </p>
          </div>

          {/* Programme Selection */}
          <Select
            id="course-programme"
            label="Training Programme Classification"
            value={programmeId}
            onChange={(e) => {
              const nextProgId = e.target.value;
              setProgrammeId(nextProgId);
              const matchedProg = programmes.find((p) => p.id === nextProgId);
              if (matchedProg && !category.trim() && matchedProg.certificationCategory) {
                setCategory(matchedProg.certificationCategory);
              }
            }}
            disabled={submitting}
            helperText="Associating a course with an active programme organizes certification tracks cleanly."
            options={[
              { value: '', label: '-- No Programme Assigned (Independent Vocational Course) --' },
              ...programmes.map((p) => ({ value: p.id, label: `${p.title} (${p.programmeType})` })),
            ]}
          />

          {/* Certification Alignment */}
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3">
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4 text-sky-600" />
              <p className="text-xs font-bold text-slate-800">
                Certification Alignment (Poster &amp; Skills Metadata)
              </p>
            </div>
            {(() => {
              const selectedProg = programmes.find((p) => p.id === programmeId);
              const progCerts = selectedProg?.certifications || [];
              if (progCerts.length === 0) return null;
              return (
                <Select
                  id="course-cert-preset"
                  label="Select Programme Certification Preset (Optional)"
                  value={examCode}
                  onChange={(e) => {
                    const code = e.target.value;
                    setExamCode(code);
                    const cert = progCerts.find((c) => c.examCode === code);
                    if (cert) {
                      setCertificationTitle(cert.title);
                      setCertificationLevel(cert.level);
                      setCertificationType(cert.certificationType);
                    }
                  }}
                  options={[
                    { value: '', label: '-- Choose certification from programme or enter custom --' },
                    ...progCerts.map((c) => ({
                      value: c.examCode,
                      label: `${c.examCode}: ${c.title} (${c.level})`,
                    })),
                  ]}
                />
              );
            })()}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Input
                id="course-exam-code"
                label="Exam / Cert Code"
                placeholder="e.g. AZ-900"
                value={examCode}
                onChange={(e) => setExamCode(e.target.value)}
                disabled={submitting}
              />
              <Input
                id="course-cert-title"
                label="Certification Name"
                placeholder="e.g. Azure Fundamentals"
                value={certificationTitle}
                onChange={(e) => setCertificationTitle(e.target.value)}
                disabled={submitting}
              />
              <Input
                id="course-cert-level"
                label="Certification Level"
                placeholder="e.g. Fundamentals"
                value={certificationLevel}
                onChange={(e) => setCertificationLevel(e.target.value)}
                disabled={submitting}
              />
            </div>
            <Input
              id="course-skills-covered"
              label="Key Skills Covered (Comma separated)"
              placeholder="e.g. Cloud Architecture, Cost Governance, Zero Trust"
              value={skillsText}
              onChange={(e) => setSkillsText(e.target.value)}
              disabled={submitting}
            />
          </div>

          {/* Description Field */}
          <Textarea
            id="course-description"
            label="Course Description & Learning Objectives"
            required
            rows={4}
            placeholder="Provide an overview of competencies learners will acquire upon completing this course..."
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              if (validationErrors.description) setValidationErrors((prev) => ({ ...prev, description: '' }));
            }}
            disabled={submitting}
            error={validationErrors.description}
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="course-category" className="block text-xs font-bold text-slate-700 mb-1">
                Course Category
              </label>
              <Input
                id="course-category"
                type="text"
                list="course-category-options"
                placeholder="e.g. Communication, Software Engineering"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                disabled={submitting}
              />
              <datalist id="course-category-options">
                {categorySuggestions.map((cat) => (
                  <option key={cat} value={cat} />
                ))}
              </datalist>
            </div>

            <Select
              id="course-difficulty"
              label="Difficulty Level"
              value={difficultyLevel}
              onChange={(e) => setDifficultyLevel(e.target.value as DifficultyLevel)}
              disabled={submitting}
              options={[
                { value: 'BEGINNER', label: 'Beginner' },
                { value: 'INTERMEDIATE', label: 'Intermediate' },
                { value: 'ADVANCED', label: 'Advanced' },
              ]}
            />

            <div>
              <label htmlFor="course-duration" className="block text-xs font-bold text-slate-700 mb-1">
                Est. Duration (Minutes)
              </label>
              <Input
                id="course-duration"
                type="number"
                min={5}
                placeholder="e.g. 180"
                value={estimatedDurationMinutes}
                onChange={(e) => setEstimatedDurationMinutes(e.target.value)}
                disabled={submitting}
              />
            </div>
          </div>

          <Textarea
            id="course-objectives"
            label="Structured Learning Objectives (One per line)"
            rows={3}
            placeholder={"Conduct structured root-cause analysis\nDeliver executive-ready project updates"}
            value={learningObjectivesText}
            onChange={(e) => setLearningObjectivesText(e.target.value)}
            disabled={submitting}
          />

          <Textarea
            id="course-prerequisites"
            label="Prerequisites (Optional)"
            rows={2}
            placeholder="Basic familiarity with workplace digital tools..."
            value={prerequisites}
            onChange={(e) => setPrerequisites(e.target.value)}
            disabled={submitting}
          />

          {isEditing && courseId && (
            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2.5 text-xs">
              <p className="font-bold text-slate-800">
                Enforced Course Prerequisites ({structuredPrereqs.length})
              </p>
              <div className="flex flex-col sm:flex-row gap-2">
                <Select
                  aria-label="Select prerequisite course"
                  value={selectedPrereqId}
                  onChange={(e) => setSelectedPrereqId(e.target.value)}
                  options={[
                    { value: '', label: 'Select required prerequisite course...' },
                    ...availableCourses
                      .filter((c) => !structuredPrereqs.some((sp) => sp.prerequisiteCourseId === c.id))
                      .map((c) => ({ value: c.id, label: c.title })),
                  ]}
                />
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  disabled={!selectedPrereqId}
                  isLoading={savingPrereq}
                  onClick={async () => {
                    if (!selectedPrereqId) return;
                    setSavingPrereq(true);
                    try {
                      await api.post(`/api/v1/courses/${courseId}/prerequisites`, {
                        prerequisiteCourseId: selectedPrereqId,
                        isMandatory: true,
                      });
                      const updated = await api.get<any>(`/api/v1/courses/${courseId}/prerequisites`);
                      setStructuredPrereqs(updated?.prerequisites || updated?.data?.prerequisites || []);
                      setSelectedPrereqId('');
                    } finally {
                      setSavingPrereq(false);
                    }
                  }}
                >
                  Add Prerequisite
                </Button>
              </div>
              {structuredPrereqs.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {structuredPrereqs.map((sp) => (
                    <div
                      key={sp.id}
                      className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-white border border-slate-200"
                    >
                      <span className="font-medium text-slate-800">
                        {sp.prerequisiteCourse.title}
                      </span>
                      <button
                        type="button"
                        className="text-rose-600 hover:text-rose-800 font-bold"
                        onClick={async () => {
                          await api.delete(
                            `/api/v1/courses/${courseId}/prerequisites/${sp.prerequisiteCourseId}`
                          );
                          setStructuredPrereqs((prev) => prev.filter((item) => item.id !== sp.id));
                        }}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
            <Select
              id="course-visibility"
              label="Course Visibility"
              value={visibility}
              onChange={(e) => setVisibility(e.target.value as CourseVisibility)}
              disabled={submitting}
              options={[
                { value: 'PUBLIC', label: 'Public Catalogue' },
                { value: 'COHORT_ONLY', label: 'Cohort Members Only' },
                { value: 'ENROLLED_ONLY', label: 'Enrolled Learners Only' },
                { value: 'PRIVATE', label: 'Private / Hidden' },
              ]}
            />

            <Select
              id="course-enrollment-mode"
              label="Enrollment Settings"
              value={enrollmentMode}
              onChange={(e) => setEnrollmentMode(e.target.value as EnrollmentMode)}
              disabled={submitting}
              options={[
                { value: 'SELF_ENROLL', label: 'Self-Enrollment Open' },
                { value: 'COHORT_RESTRICTED', label: 'Cohort Restricted' },
                { value: 'ADMIN_ONLY', label: 'Admin Assigned Only' },
                { value: 'CLOSED', label: 'Enrollment Closed' },
              ]}
            />

            <div>
              <label htmlFor="course-max-enrollments" className="block text-xs font-bold text-slate-700 mb-1">
                Max Seat Capacity
              </label>
              <Input
                id="course-max-enrollments"
                type="number"
                min={1}
                placeholder="Unlimited"
                value={maxEnrollments}
                onChange={(e) => setMaxEnrollments(e.target.value)}
                disabled={submitting}
              />
            </div>
          </div>

          {/* Certificate Eligibility Settings */}
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3">
            <p className="text-xs font-bold text-slate-800">
              Certificate &amp; Achievement Eligibility Rules
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={certificateEnabled}
                  onChange={(e) => setCertificateEnabled(e.target.checked)}
                  disabled={submitting}
                  className="h-4 w-4 rounded border-slate-300 text-sky-600"
                />
                <span className="font-medium text-slate-700">Issue course certificate</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={certificateRequirePassingQuizzes}
                  onChange={(e) => setCertificateRequirePassingQuizzes(e.target.checked)}
                  disabled={submitting || !certificateEnabled}
                  className="h-4 w-4 rounded border-slate-300 text-sky-600"
                />
                <span className="font-medium text-slate-700">Require passing assessments</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={certificateRequireCompetency}
                  onChange={(e) => setCertificateRequireCompetency(e.target.checked)}
                  disabled={submitting || !certificateEnabled}
                  className="h-4 w-4 rounded border-slate-300 text-sky-600"
                />
                <span className="font-medium text-slate-700">Require demonstrated competencies</span>
              </label>
            </div>
            {certificateEnabled && certificateRequirePassingQuizzes && (
              <div className="max-w-xs">
                <Input
                  id="course-cert-min-score"
                  type="number"
                  min={0}
                  max={100}
                  label="Minimum Assessment Score Override (%)"
                  placeholder="Use quiz default (e.g. 70)"
                  value={certificateMinQuizScore}
                  onChange={(e) => setCertificateMinQuizScore(e.target.value)}
                  disabled={submitting}
                />
              </div>
            )}
          </div>

          {/* Publication Status Selector (Admin) vs Governance Notice (Trainer) */}
          {user?.role === 'ADMIN' ? (
            <div className="space-y-1.5 pt-2 border-t border-slate-100">
              <label className="block text-xs font-bold text-slate-700">
                Administrator Publication State ({lifecycleStatus})
              </label>
              <div className="grid grid-cols-3 gap-3">
                {[
                  { status: 'DRAFT', label: 'Draft / Unpublished', desc: 'Hidden from student catalogue' },
                  { status: 'PUBLISHED', label: 'Published (Requires Approval)', desc: 'Visible for student enrollment' },
                  { status: 'ARCHIVED', label: 'Archived', desc: 'Read-only historical archive' },
                ].map(({ status, label, desc }) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setPublicationStatus(status as PublicationStatus)}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      publicationStatus === status
                        ? 'border-amber-500 bg-amber-50/50 ring-2 ring-amber-500/20'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <p className="text-xs font-bold text-slate-900">{label}</p>
                    <p className="text-[10px] text-slate-500 mt-0.5 leading-tight">{desc}</p>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="p-3.5 rounded-xl border border-sky-200 bg-sky-50/60 text-xs text-sky-900 space-y-1">
              <p className="font-bold">Publication Governance: Draft &amp; Admin Review Workflow</p>
              <p className="text-sky-800 leading-relaxed">
                New courses start in <strong>Draft</strong>. After adding modules, lessons, resources, and assessments in the Curriculum Builder, submit your course for Administrator review and publication approval.
              </p>
            </div>
          )}

          {isEditing && reviewHistory.length > 0 && (
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2.5 text-xs">
              <div className="flex items-center gap-2 font-bold text-slate-800">
                <Clock className="w-4 h-4 text-indigo-600" />
                Review &amp; Approval Status History
              </div>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {reviewHistory.map((ev) => (
                  <div key={ev.id} className="p-2.5 bg-white rounded-lg border border-slate-200 flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">{ev.action.replace('_', ' ')}</span>
                      <span className="text-[11px] text-slate-400">
                        {new Date(ev.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600">
                      Actor: {ev.actorName || 'System'} ({ev.actorRole || 'STAFF'})
                    </p>
                    {ev.comments && <p className="text-xs text-slate-700">{ev.comments}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => navigate('/instructor/courses')}
              disabled={submitting}
            >
              Cancel
            </Button>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleSubmit('DRAFT')}
                disabled={submitting}
                className="gap-1.5"
              >
                <Save className="w-4 h-4 text-slate-500" />
                {submitting ? 'Saving...' : 'Save as Draft'}
              </Button>

              {isEditing && approvalStatus !== 'PENDING_REVIEW' && (
                <Button
                  type="button"
                  variant={user?.role !== 'ADMIN' ? 'primary' : 'outline'}
                  size="sm"
                  onClick={() => handleSubmit('DRAFT', true)}
                  disabled={submitting}
                  className={
                    user?.role !== 'ADMIN'
                      ? 'gap-1.5 bg-indigo-600 hover:bg-indigo-500 text-white border-none shadow-sm'
                      : 'gap-1.5 text-indigo-700 border-indigo-200 hover:bg-indigo-50'
                  }
                >
                  <Send className="w-4 h-4" />
                  {approvalStatus === 'CHANGES_REQUESTED' || approvalStatus === 'REJECTED'
                    ? 'Resubmit for Approval'
                    : 'Submit for Approval'}
                </Button>
              )}

              {user?.role === 'ADMIN' && (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => handleSubmit('PUBLISHED')}
                  disabled={submitting}
                  className="gap-1.5 bg-amber-600 hover:bg-amber-500 text-white border-none shadow-sm"
                >
                  <Send className="w-4 h-4" />
                  {submitting ? 'Saving...' : 'Save & Publish'}
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {isEditing && courseId && (
        <CourseVersionsModal
          courseId={courseId}
          courseTitle={title || 'Course'}
          isOpen={versionsModalOpen}
          onClose={() => setVersionsModalOpen(false)}
          onVersionCreated={(ver) => setCourseVersion(ver)}
        />
      )}
    </div>
  );
};
