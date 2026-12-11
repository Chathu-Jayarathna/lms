import React, { useEffect, useState, useCallback } from 'react';
import { api, tokenStorage } from '../../services/api';
import { CompetencyStatus, IndividualStudentReport, StudentCompetencyProfileEntry } from '../../types/lms';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Alert } from '../../components/ui/Alert';
import { Select } from '../../components/ui/Select';
import { Input } from '../../components/ui/Input';
import { Textarea } from '../../components/ui/Textarea';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner';
import { CheckCircle, Download, BookOpen, Award, FileCheck2, CalendarCheck } from 'lucide-react';

interface StudentReportModalProps {
  courseId: string;
  studentId: string | null;
  onClose: () => void;
}

export const StudentReportModal: React.FC<StudentReportModalProps> = ({
  courseId,
  studentId,
  onClose,
}) => {
  const [report, setReport] = useState<IndividualStudentReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [downloadingCsv, setDownloadingCsv] = useState(false);
  const [courseProfiles, setCourseProfiles] = useState<StudentCompetencyProfileEntry[]>([]);
  const [evalCompId, setEvalCompId] = useState('');
  const [evalStatus, setEvalStatus] = useState<CompetencyStatus>('DEMONSTRATED');
  const [evalScore, setEvalScore] = useState('85');
  const [evalFeedback, setEvalFeedback] = useState('');
  const [savingEval, setSavingEval] = useState(false);
  const [evalSuccessMsg, setEvalSuccessMsg] = useState<string | null>(null);

  const loadReport = useCallback(async () => {
    if (!studentId || !courseId) return;
    setLoading(true);
    setError(null);
    try {
      const [res, compRes] = await Promise.all([
        api.get<any>(`/api/v1/instructor/courses/${courseId}/students/${studentId}/report`),
        api.get<any>(`/api/v1/instructor/courses/${courseId}/students/${studentId}/competencies`).catch(() => null),
      ]);
      const data: IndividualStudentReport = res?.report || res?.data?.report || res?.data || res;
      setReport(data);
      const compList: StudentCompetencyProfileEntry[] =
        compRes?.courseProfiles || compRes?.data?.courseProfiles || compRes?.allProfiles || [];
      if (Array.isArray(compList)) {
        setCourseProfiles(compList);
        if (compList.length > 0 && compList[0]) {
          const defaultCompId = compList[0].competency.id;
          setEvalCompId((prev) => prev || defaultCompId);
        }
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load individual student report.');
    } finally {
      setLoading(false);
    }
  }, [courseId, studentId]);

  useEffect(() => {
    if (studentId) {
      void loadReport();
    } else {
      setReport(null);
    }
  }, [studentId, loadReport]);

  if (!studentId) return null;

  const handleDownloadCsv = async () => {
    setDownloadingCsv(true);
    try {
      const token = tokenStorage.get();
      const res = await fetch(
        `/api/v1/instructor/courses/${courseId}/students/${studentId}/report?format=csv`,
        {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          credentials: 'include',
        }
      );
      if (!res.ok) throw new Error('Failed to export student report CSV.');
      const csvText = await res.text();
      const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `student-report-${studentId}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not download CSV report.');
    } finally {
      setDownloadingCsv(false);
    }
  };

  return (
    <Modal
      isOpen={true}
      onClose={onClose}
      title={report?.student ? `Individual Student Report — ${report.student.name}` : 'Individual Student Report'}
      size="lg"
    >
      <div className="space-y-5 py-2 max-h-[75vh] overflow-y-auto pr-1">
        {loading ? (
          <LoadingSpinner size="md" message="Compiling learner performance report..." className="py-12" />
        ) : error ? (
          <Alert variant="danger" title="Report Access Error">
            {error}
          </Alert>
        ) : report?.student ? (
          <>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-xl p-4">
              <div>
                <p className="text-sm font-bold text-slate-900">{report.student.name}</p>
                <p className="text-xs text-slate-500 font-mono">{report.student.email}</p>
                <div className="flex items-center gap-2 mt-1.5">
                  <Badge variant="info" size="sm">
                    {report.enrollment.status}
                  </Badge>
                  <span className="text-[11px] text-slate-500">
                    Enrolled {new Date(report.enrollment.enrolledAt).toLocaleDateString()}
                  </span>
                </div>
              </div>
              <Button
                variant="outline"
                size="xs"
                isLoading={downloadingCsv}
                icon={<Download className="w-3.5 h-3.5" />}
                onClick={handleDownloadCsv}
              >
                Export CSV
              </Button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-lg border border-slate-200 bg-white">
                <p className="text-[11px] text-slate-500 font-medium flex items-center gap-1">
                  <BookOpen className="w-3.5 h-3.5 text-sky-600" />
                  Progress
                </p>
                <p className="text-lg font-extrabold text-slate-900 tabular-nums mt-0.5">
                  {report.summary.progressPercentage}%
                </p>
                <p className="text-[10px] text-slate-400">
                  {report.summary.completedLessonsCount}/{report.summary.totalPublishedLessons} lessons
                </p>
              </div>
              <div className="p-3 rounded-lg border border-slate-200 bg-white">
                <p className="text-[11px] text-slate-500 font-medium flex items-center gap-1">
                  <Award className="w-3.5 h-3.5 text-purple-600" />
                  Quizzes
                </p>
                <p className="text-lg font-extrabold text-slate-900 tabular-nums mt-0.5">
                  {report.summary.quizAttemptsCount}
                </p>
                <p className="text-[10px] text-slate-400">Submitted attempts</p>
              </div>
              <div className="p-3 rounded-lg border border-slate-200 bg-white">
                <p className="text-[11px] text-slate-500 font-medium flex items-center gap-1">
                  <FileCheck2 className="w-3.5 h-3.5 text-emerald-600" />
                  Assignments
                </p>
                <p className="text-lg font-extrabold text-slate-900 tabular-nums mt-0.5">
                  {report.summary.assignmentsSubmittedCount}
                </p>
                <p className="text-[10px] text-slate-400">Course submissions</p>
              </div>
              <div className="p-3 rounded-lg border border-slate-200 bg-white">
                <p className="text-[11px] text-slate-500 font-medium flex items-center gap-1">
                  <CalendarCheck className="w-3.5 h-3.5 text-amber-600" />
                  Attendance
                </p>
                <p className="text-lg font-extrabold text-slate-900 tabular-nums mt-0.5">
                  {report.summary.presentCount}/{report.summary.attendanceCount}
                </p>
                <p className="text-[10px] text-slate-400">Sessions attended</p>
              </div>
            </div>

            {/* Assignments & Feedback Breakdown */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Assignment Submissions & Grades
              </h4>
              {report.assignmentSubmissions.length === 0 ? (
                <p className="text-xs text-slate-400 italic">No assignment submissions recorded yet.</p>
              ) : (
                <div className="space-y-2">
                  {report.assignmentSubmissions.map((sub) => (
                    <div
                      key={sub.id}
                      className="p-3 rounded-lg border border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <p className="font-bold text-slate-900">{sub.assignment.title}</p>
                        {sub.feedback && (
                          <p className="text-slate-600 mt-0.5">Feedback: {sub.feedback}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Badge variant={sub.status === 'GRADED' ? 'success' : 'warning'} size="sm">
                          {sub.status}
                        </Badge>
                        {sub.score !== null && sub.score !== undefined && (
                          <span className="font-bold text-slate-900 tabular-nums">
                            {sub.score} / {sub.assignment.maxScore}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Lesson Completion Breakdown */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Lesson Progress ({report.lessons.length})
              </h4>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg bg-white">
                {report.lessons.map((l) => (
                  <div key={l.lessonId} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900 truncate">{l.title}</p>
                      <p className="text-[10px] text-slate-500">{l.moduleTitle}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[11px] text-slate-400 tabular-nums">{l.viewCount} views</span>
                      {l.isCompleted ? (
                        <CheckCircle className="w-4 h-4 text-emerald-600" />
                      ) : (
                        <Badge variant="outline" size="sm" className="text-[10px]">
                          Pending
                        </Badge>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Employability Competency Profile & Trainer Assessment */}
            {courseProfiles.length > 0 && (
              <div className="space-y-3 border-t border-slate-200 pt-4">
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Employability Competency Assessment ({courseProfiles.length})
                </h4>

                {evalSuccessMsg && (
                  <Alert variant="success" title="Competency Updated" onClose={() => setEvalSuccessMsg(null)}>
                    {evalSuccessMsg}
                  </Alert>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {courseProfiles.map((cp) => (
                    <div
                      key={cp.competency.id}
                      className="p-2.5 rounded-lg border border-slate-200 bg-white flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 truncate">{cp.competency.name}</p>
                        <p className="text-[10px] text-slate-500">
                          Score: {cp.proficiencyScore}% · {cp.evidenceCount} evidence
                        </p>
                      </div>
                      <Badge
                        variant={
                          cp.status === 'DEMONSTRATED'
                            ? 'success'
                            : cp.status === 'DEVELOPING'
                            ? 'warning'
                            : 'outline'
                        }
                        size="sm"
                      >
                        {cp.status.replace(/_/g, ' ')}
                      </Badge>
                    </div>
                  ))}
                </div>

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!evalCompId || !studentId) return;
                    setSavingEval(true);
                    setEvalSuccessMsg(null);
                    try {
                      await api.post(
                        `/api/v1/instructor/courses/${courseId}/students/${studentId}/competencies`,
                        {
                          competencyId: evalCompId,
                          achievedStatus: evalStatus,
                          scorePercentage: Number(evalScore) || 0,
                          feedback: evalFeedback.trim(),
                        }
                      );
                      setEvalFeedback('');
                      setEvalSuccessMsg('Trainer competency evaluation and feedback saved.');
                      await loadReport();
                    } catch (err: unknown) {
                      setError(err instanceof Error ? err.message : 'Unable to save competency evaluation.');
                    } finally {
                      setSavingEval(false);
                    }
                  }}
                  className="p-3 rounded-xl border border-slate-200 bg-slate-50 space-y-2.5 text-xs"
                >
                  <p className="font-bold text-slate-800">Record Trainer Competency Evaluation</p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <Select
                      aria-label="Competency to evaluate"
                      value={evalCompId}
                      onChange={(e) => setEvalCompId(e.target.value)}
                      options={courseProfiles.map((cp) => ({
                        value: cp.competency.id,
                        label: cp.competency.name,
                      }))}
                    />
                    <Select
                      aria-label="Competency rating"
                      value={evalStatus}
                      onChange={(e) => setEvalStatus(e.target.value as CompetencyStatus)}
                      options={[
                        { value: 'DEMONSTRATED', label: 'Demonstrated' },
                        { value: 'DEVELOPING', label: 'Developing' },
                        { value: 'NOT_YET_DEMONSTRATED', label: 'Not Yet Demonstrated' },
                      ]}
                    />
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      aria-label="Proficiency percentage"
                      value={evalScore}
                      onChange={(e) => setEvalScore(e.target.value)}
                      placeholder="Score %"
                    />
                  </div>
                  <Textarea
                    label="Development Feedback *"
                    value={evalFeedback}
                    onChange={(e) => setEvalFeedback(e.target.value)}
                    placeholder="Provide observable evidence notes and next steps..."
                    rows={2}
                    required
                  />
                  <div className="flex justify-end">
                    <Button type="submit" variant="primary" size="xs" isLoading={savingEval}>
                      Save Evaluation
                    </Button>
                  </div>
                </form>
              </div>
            )}
          </>
        ) : null}
      </div>
    </Modal>
  );
};
