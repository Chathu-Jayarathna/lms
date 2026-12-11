import React, { useEffect, useState, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api, tokenStorage } from '../../services/api';
import { extractApiList } from '../../utils/apiParsers';
import {
  EnrollmentReportResponse,
  CompletionReportResponse,
  AssessmentReportResponse,
  OrganizationCompetencyReport,
  CompetencyItem,
  CertificateItem,
  CertificateAuditRecord,
  AdminAnalyticsData,
  Course,
  Programme,
} from '../../types/lms';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Button,
  Badge,
  Alert,
  Input,
  Textarea,
  Modal,
  Select,
  Tabs,
  LoadingSpinner,
  EmptyState,
  DonutChart,
  RadialProgress,
  HorizontalBarChart,
  VerticalTrendChart,
} from '../../components/ui';
import {
  LineChart,
  Users,
  CheckCircle,
  Award,
  Filter,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  BookOpen,
  Layers,
  Clock,
  Download,
  ShieldCheck,
  ShieldAlert,
  FileText,
} from 'lucide-react';

type ReportTab = 'ENROLLMENTS' | 'COMPLETIONS' | 'ASSESSMENTS' | 'COMPETENCIES' | 'CERTIFICATES' | 'ANALYTICS';

function tabFromPath(pathname: string): ReportTab {
  if (pathname.endsWith('/reports/completions')) return 'COMPLETIONS';
  if (pathname.endsWith('/reports/assessments')) return 'ASSESSMENTS';
  return 'ENROLLMENTS';
}

export const AdminReportsPage: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<ReportTab>(() => tabFromPath(location.pathname));

  useEffect(() => {
    if (
      location.pathname.endsWith('/reports/enrollments') ||
      location.pathname.endsWith('/reports/completions') ||
      location.pathname.endsWith('/reports/assessments')
    ) {
      setActiveTab(tabFromPath(location.pathname));
    }
  }, [location.pathname]);

  // Reference lists for filter dropdowns
  const [courses, setCourses] = useState<Course[]>([]);
  const [programmes, setProgrammes] = useState<Programme[]>([]);

  // Filter states
  const [selectedCourseId, setSelectedCourseId] = useState<string>('');
  const [selectedProgrammeId, setSelectedProgrammeId] = useState<string>('');
  const [enrollmentStatusFilter, setEnrollmentStatusFilter] = useState<string>('');
  const [assessmentStatusFilter, setAssessmentStatusFilter] = useState<string>('');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const limit = 15;

  // Data states
  const [enrollmentData, setEnrollmentData] = useState<EnrollmentReportResponse | null>(null);
  const [completionData, setCompletionData] = useState<CompletionReportResponse | null>(null);
  const [assessmentData, setAssessmentData] = useState<AssessmentReportResponse | null>(null);
  const [competencyReport, setCompetencyReport] = useState<OrganizationCompetencyReport | null>(null);
  const [frameworkCompetencies, setFrameworkCompetencies] = useState<CompetencyItem[]>([]);
  const [frameworkModalOpen, setFrameworkModalOpen] = useState(false);
  const [newCompCode, setNewCompCode] = useState('');
  const [newCompName, setNewCompName] = useState('');
  const [newCompDesc, setNewCompDesc] = useState('');
  const [newCompOutcome, setNewCompOutcome] = useState('');
  const [newCompBehavior, setNewCompBehavior] = useState('');
  const [newCompCriteria, setNewCompCriteria] = useState('');
  const [newCompEvidenceReq, setNewCompEvidenceReq] = useState('');
  const [savingComp, setSavingComp] = useState(false);
  const [compSuccessMsg, setCompSuccessMsg] = useState<string | null>(null);
  const [certificates, setCertificates] = useState<CertificateItem[]>([]);
  const [certStatusFilter, setCertStatusFilter] = useState<string>('');
  const [revokeModalCert, setRevokeModalCert] = useState<CertificateItem | null>(null);
  const [revokeReason, setRevokeReason] = useState('');
  const [revokingCert, setRevokingCert] = useState(false);
  const [auditModalCert, setAuditModalCert] = useState<CertificateItem | null>(null);
  const [auditLogs, setAuditLogs] = useState<CertificateAuditRecord[]>([]);
  const [loadingAudit, setLoadingAudit] = useState(false);
  const [adminAnalytics, setAdminAnalytics] = useState<AdminAnalyticsData | null>(null);

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Fetch filter options (courses and programmes)
  useEffect(() => {
    const fetchFilterOptions = async () => {
      try {
        const [cRes, pRes] = await Promise.all([
          api.get<any>('/api/v1/courses'),
          api.get<any>('/api/v1/programmes'),
        ]);
        const cList: Course[] = extractApiList<Course>(cRes, ['items', 'courses']);
        const pList: Programme[] = extractApiList<Programme>(pRes, ['items', 'programmes']);
        setCourses(cList);
        setProgrammes(pList);
      } catch {
        // Non-fatal if filter list fails to fetch
      }
    };
    fetchFilterOptions();
  }, []);

  // Fetch active report data
  const fetchReport = useCallback(async () => {
    setLoading(true);
    setError(null);

    const queryParams = new URLSearchParams();
    queryParams.set('page', page.toString());
    queryParams.set('limit', limit.toString());

    if (selectedCourseId) queryParams.set('courseId', selectedCourseId);
    if (selectedProgrammeId) queryParams.set('programmeId', selectedProgrammeId);
    if (startDate) queryParams.set('startDate', startDate);
    if (endDate) queryParams.set('endDate', endDate);

    try {
      if (activeTab === 'ENROLLMENTS') {
        if (enrollmentStatusFilter) queryParams.set('status', enrollmentStatusFilter);
        const res = await api.get<any>(`/api/v1/admin/reports/enrollments?${queryParams.toString()}`);
        const parsed: EnrollmentReportResponse = res?.data || res;
        setEnrollmentData(parsed);
      } else if (activeTab === 'COMPLETIONS') {
        const res = await api.get<any>(`/api/v1/admin/reports/completions?${queryParams.toString()}`);
        const parsed: CompletionReportResponse = res?.data || res;
        setCompletionData(parsed);
      } else if (activeTab === 'ASSESSMENTS') {
        if (assessmentStatusFilter) queryParams.set('status', assessmentStatusFilter);
        const res = await api.get<any>(`/api/v1/admin/reports/assessments?${queryParams.toString()}`);
        const parsed: AssessmentReportResponse = res?.data || res;
        setAssessmentData(parsed);
      } else if (activeTab === 'COMPETENCIES') {
        const compParams = new URLSearchParams();
        if (selectedCourseId) compParams.set('courseId', selectedCourseId);
        if (selectedProgrammeId) compParams.set('programmeId', selectedProgrammeId);
        if (startDate) compParams.set('startDate', startDate);
        if (endDate) compParams.set('endDate', endDate);
        const [repRes, listRes] = await Promise.all([
          api.get<any>(`/api/v1/admin/competencies/report?${compParams.toString()}`),
          api.get<any>('/api/v1/competencies?includeInactive=true'),
        ]);
        const parsedRep: OrganizationCompetencyReport = repRes?.data || repRes;
        setCompetencyReport(parsedRep);
        const listData: CompetencyItem[] = listRes?.competencies || listRes?.data?.competencies || [];
        setFrameworkCompetencies(Array.isArray(listData) ? listData : []);
      } else if (activeTab === 'CERTIFICATES') {
        const certParams = new URLSearchParams();
        if (selectedCourseId) certParams.set('courseId', selectedCourseId);
        if (selectedProgrammeId) certParams.set('programmeId', selectedProgrammeId);
        if (certStatusFilter) certParams.set('status', certStatusFilter);
        if (startDate) certParams.set('startDate', startDate);
        if (endDate) certParams.set('endDate', endDate);
        const res = await api.get<any>(`/api/v1/certificates?${certParams.toString()}`);
        const listData: CertificateItem[] = res?.certificates || res?.data?.certificates || [];
        setCertificates(Array.isArray(listData) ? listData : []);
      } else if (activeTab === 'ANALYTICS') {
        const analyticsParams = new URLSearchParams();
        if (selectedCourseId) analyticsParams.set('courseId', selectedCourseId);
        if (selectedProgrammeId) analyticsParams.set('programmeId', selectedProgrammeId);
        if (startDate) analyticsParams.set('startDate', startDate);
        if (endDate) analyticsParams.set('endDate', endDate);
        const res = await api.get<any>(`/api/v1/admin/analytics?${analyticsParams.toString()}`);
        const parsed: AdminAnalyticsData = res?.data || res;
        setAdminAnalytics(parsed);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to fetch report data.');
    } finally {
      setLoading(false);
    }
  }, [
    activeTab,
    page,
    selectedCourseId,
    selectedProgrammeId,
    enrollmentStatusFilter,
    assessmentStatusFilter,
    certStatusFilter,
    startDate,
    endDate,
  ]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const handleTabChange = (tab: ReportTab) => {
    setActiveTab(tab);
    setPage(1);
    setError(null);
    if (tab === 'ENROLLMENTS') navigate('/admin/reports/enrollments', { replace: true });
    else if (tab === 'COMPLETIONS') navigate('/admin/reports/completions', { replace: true });
    else if (tab === 'ASSESSMENTS') navigate('/admin/reports/assessments', { replace: true });
    else if (location.pathname !== '/admin/reports') navigate('/admin/reports', { replace: true });
  };

  const handleResetFilters = () => {
    setSelectedCourseId('');
    setSelectedProgrammeId('');
    setEnrollmentStatusFilter('');
    setAssessmentStatusFilter('');
    setStartDate('');
    setEndDate('');
    setPage(1);
  };

  const sanitizeCsv = (val: unknown): string => {
    if (val === null || val === undefined) return '""';
    let str = String(val).trim();
    if (/^[=+\-@\t\r]/.test(str)) {
      str = `'${str}`;
    }
    return `"${str.replace(/"/g, '""')}"`;
  };

  const exportCurrentTableToCSV = () => {
    let csvContent = 'data:text/csv;charset=utf-8,';
    if (activeTab === 'ENROLLMENTS' && enrollmentData) {
      csvContent += 'Student Name,Student Email,Course,Programme,Status,Enrolled Date,Completed Date\n';
      enrollmentData.items.forEach((item) => {
        csvContent += `${sanitizeCsv(item.student.name)},${sanitizeCsv(item.student.email)},${sanitizeCsv(item.course.title)},${sanitizeCsv(item.course.programmeTitle || 'N/A')},${sanitizeCsv(item.status)},${sanitizeCsv(new Date(item.enrolledAt).toLocaleDateString())},${sanitizeCsv(item.completedAt ? new Date(item.completedAt).toLocaleDateString() : 'N/A')}\n`;
      });
    } else if (activeTab === 'COMPLETIONS' && completionData) {
      csvContent += 'Student Name,Student Email,Course,Programme,Days to Complete,Enrolled Date,Completed Date\n';
      completionData.items.forEach((item) => {
        csvContent += `${sanitizeCsv(item.student.name)},${sanitizeCsv(item.student.email)},${sanitizeCsv(item.course.title)},${sanitizeCsv(item.course.programmeTitle || 'N/A')},${sanitizeCsv(item.daysToComplete ?? item.durationDays ?? 'N/A')},${sanitizeCsv(new Date(item.enrolledAt).toLocaleDateString())},${sanitizeCsv(new Date(item.completedAt).toLocaleDateString())}\n`;
      });
    } else if (activeTab === 'ASSESSMENTS' && assessmentData) {
      csvContent += 'Student Name,Student Email,Quiz,Course,Attempt,Score,Max Score,Percentage,Status,Result\n';
      assessmentData.items.forEach((item) => {
        const qTitle = item.quizTitle || item.quiz?.title || 'Quiz';
        const cTitle = item.courseTitle || item.quiz?.courseTitle || 'Course';
        const passedStr = item.isPassed || item.percentage >= 70 ? 'PASSED' : 'FAILED';
        csvContent += `${sanitizeCsv(item.student.name)},${sanitizeCsv(item.student.email)},${sanitizeCsv(qTitle)},${sanitizeCsv(cTitle)},${sanitizeCsv(item.attemptNumber)},${sanitizeCsv(item.score)},${sanitizeCsv(item.maxScore)},${sanitizeCsv(`${item.percentage}%`)},${sanitizeCsv(item.status)},${sanitizeCsv(passedStr)}\n`;
      });
    } else if (activeTab === 'COMPETENCIES' && competencyReport) {
      csvContent += 'Code,Competency,Total Learners,Demonstrated,Developing,Not Yet Demonstrated,Attainment Rate,Average Proficiency,Evidence Count\n';
      competencyReport.competencyBreakdown.forEach((row) => {
        csvContent += `${sanitizeCsv(row.code)},${sanitizeCsv(row.name)},${sanitizeCsv(row.totalStudents)},${sanitizeCsv(row.demonstratedCount)},${sanitizeCsv(row.developingCount)},${sanitizeCsv(row.notYetDemonstratedCount)},${sanitizeCsv(`${row.attainmentRate}%`)},${sanitizeCsv(`${row.avgProficiency}%`)},${sanitizeCsv(row.evidenceCount)}\n`;
      });
    } else if (activeTab === 'CERTIFICATES' && certificates) {
      csvContent += 'Certificate Number,Verification Code,Recipient Name,Target Type,Course / Programme Title,Status,Completion %,Assessment Avg %,Issued Date\n';
      certificates.forEach((c) => {
        const targetTitle = c.courseTitle || c.programmeTitle || 'Program';
        csvContent += `${sanitizeCsv(c.certificateNumber)},${sanitizeCsv(c.verificationCode)},${sanitizeCsv(c.recipientName)},${sanitizeCsv(c.targetType)},${sanitizeCsv(targetTitle)},${sanitizeCsv(c.status)},${sanitizeCsv(`${Math.round(c.completionPercentage)}%`)},${sanitizeCsv(c.assessmentAverage !== null && c.assessmentAverage !== undefined ? `${Math.round(c.assessmentAverage)}%` : 'N/A')},${sanitizeCsv(new Date(c.issuedAt).toLocaleDateString())}\n`;
      });
    } else if (activeTab === 'ANALYTICS' && adminAnalytics) {
      csvContent += 'Programme,Type,Status,Courses,Enrollments,Completed,Completion Rate,Certificates Issued,Avg Assessment Score\n';
      adminAnalytics.programmePerformance.forEach((row) => {
        csvContent += `${sanitizeCsv(row.title)},${sanitizeCsv(row.programmeType)},${sanitizeCsv(row.status)},${sanitizeCsv(row.coursesCount)},${sanitizeCsv(row.enrollmentsCount)},${sanitizeCsv(row.completedCount)},${sanitizeCsv(`${row.completionRate}%`)},${sanitizeCsv(row.certificatesIssued)},${sanitizeCsv(`${row.averageAssessmentScore}%`)}\n`;
      });
    }

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `admin_${activeTab.toLowerCase()}_report.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportCsv = async () => {
    const query = new URLSearchParams();
    if (selectedCourseId) query.set('courseId', selectedCourseId);
    if (selectedProgrammeId) query.set('programmeId', selectedProgrammeId);
    if (startDate) query.set('startDate', startDate);
    if (endDate) query.set('endDate', endDate);
    if (activeTab === 'ENROLLMENTS' && enrollmentStatusFilter) query.set('status', enrollmentStatusFilter);
    if (activeTab === 'ASSESSMENTS' && assessmentStatusFilter) query.set('status', assessmentStatusFilter);

    let exportEndpoint: string | null = null;
    if (activeTab === 'ENROLLMENTS') exportEndpoint = `/api/v1/admin/reports/enrollments/export?${query.toString()}`;
    else if (activeTab === 'COMPLETIONS') exportEndpoint = `/api/v1/admin/reports/completions/export?${query.toString()}`;
    else if (activeTab === 'ASSESSMENTS') exportEndpoint = `/api/v1/admin/reports/assessments/export?${query.toString()}`;
    else if (activeTab === 'COMPETENCIES') exportEndpoint = `/api/v1/admin/competencies/report?format=csv&${query.toString()}`;
    else if (activeTab === 'ANALYTICS') exportEndpoint = `/api/v1/admin/analytics/export?format=csv&${query.toString()}`;

    const token = tokenStorage.get();
    if (exportEndpoint && token) {
      try {
        const res = await fetch(exportEndpoint, {
          headers: { Authorization: `Bearer ${token}` },
          credentials: 'include',
        });
        if (res.ok) {
          const csvText = await res.text();
          const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = `admin_${activeTab.toLowerCase()}_report.csv`;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          URL.revokeObjectURL(url);
          return;
        }
      } catch {
        // Fallback to current table export below
      }
    }

    exportCurrentTableToCSV();
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2.5">
            <LineChart className="w-7 h-7 text-sky-600 shrink-0" />
            Institutional Analytics &amp; Reports
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Audit-grade performance metrics, enrollment management, completion tracking, and assessment results across all tracks.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            icon={<Download className="w-4 h-4" />}
            disabled={loading}
          >
            Export CSV
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={fetchReport}
            disabled={loading}
            icon={<RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />}
          >
            Refresh
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="danger" title="Report Generation Error">
          {error}
        </Alert>
      )}

      {/* Responsive Scrollable Tabs Navigation */}
      <Tabs<ReportTab>
        variant="underline"
        ariaLabel="Report Categories"
        activeTab={activeTab}
        onChange={handleTabChange}
        tabs={[
          { id: 'ENROLLMENTS', label: 'Enrollment Trends', icon: <Users className="w-4 h-4" /> },
          { id: 'COMPLETIONS', label: 'Course Completions', icon: <CheckCircle className="w-4 h-4" /> },
          { id: 'ASSESSMENTS', label: 'Assessment Outcomes', icon: <Award className="w-4 h-4" /> },
          { id: 'COMPETENCIES', label: 'Employability Competencies', icon: <Layers className="w-4 h-4" /> },
          { id: 'CERTIFICATES', label: 'Certificates & Credentials', icon: <ShieldCheck className="w-4 h-4" /> },
          { id: 'ANALYTICS', label: 'Platform Analytics', icon: <LineChart className="w-4 h-4" /> },
        ]}
      />

      {/* Summary KPI Cards based on Active Tab */}
      {activeTab === 'ENROLLMENTS' && enrollmentData && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Total Enrolled</p>
                <p className="text-2xl font-bold text-gray-900 mt-1">
                  {enrollmentData.summary.totalCount.toLocaleString()}
                </p>
              </div>
              <div className="p-2.5 bg-blue-50 text-blue-600 rounded-lg">
                <Users className="w-6 h-6" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Active Learners</p>
                <p className="text-2xl font-bold text-emerald-600 mt-1">
                  {enrollmentData.summary.statusBreakdown.ACTIVE.toLocaleString()}
                </p>
              </div>
              <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded-lg">
                <Clock className="w-6 h-6" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Completed Track</p>
                <p className="text-2xl font-bold text-purple-600 mt-1">
                  {enrollmentData.summary.statusBreakdown.COMPLETED.toLocaleString()}
                </p>
              </div>
              <div className="p-2.5 bg-purple-50 text-purple-600 rounded-lg">
                <CheckCircle className="w-6 h-6" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Dropped / Withdrawn</p>
                <p className="text-2xl font-bold text-amber-600 mt-1">
                  {enrollmentData.summary.statusBreakdown.DROPPED.toLocaleString()}
                </p>
              </div>
              <div className="p-2.5 bg-amber-50 text-amber-600 rounded-lg">
                <Filter className="w-6 h-6" />
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === 'COMPLETIONS' && completionData && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Total Graduations</p>
                <p className="text-2xl font-bold text-gray-900 mt-1">
                  {completionData.summary.totalCompletions.toLocaleString()}
                </p>
              </div>
              <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded-lg">
                <CheckCircle className="w-6 h-6" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Avg. Days to Complete</p>
                <p className="text-2xl font-bold text-blue-600 mt-1">
                  {completionData.summary.averageDaysToComplete} Days
                </p>
              </div>
              <div className="p-2.5 bg-blue-50 text-blue-600 rounded-lg">
                <Clock className="w-6 h-6" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Global Completion Rate</p>
                <p className="text-2xl font-bold text-purple-600 mt-1">
                  {completionData.summary.globalCompletionRate ?? 
                    (completionData.summary.totalEnrollments && completionData.summary.totalEnrollments > 0
                      ? Math.round((completionData.summary.totalCompletions / completionData.summary.totalEnrollments) * 100)
                      : 'N/A')}%
                </p>
              </div>
              <div className="p-2.5 bg-purple-50 text-purple-600 rounded-lg">
                <Award className="w-6 h-6" />
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === 'ASSESSMENTS' && assessmentData && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Total Submissions</p>
                <p className="text-2xl font-bold text-gray-900 mt-1">
                  {assessmentData.summary.totalAttempts.toLocaleString()}
                </p>
              </div>
              <div className="p-2.5 bg-blue-50 text-blue-600 rounded-lg">
                <Award className="w-6 h-6" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Evaluated Quizzes</p>
                <p className="text-2xl font-bold text-gray-900 mt-1">
                  {assessmentData.summary.evaluatedCount.toLocaleString()}
                </p>
              </div>
              <div className="p-2.5 bg-gray-50 text-gray-600 rounded-lg">
                <CheckCircle className="w-6 h-6" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Average Score</p>
                <p className="text-2xl font-bold text-emerald-600 mt-1">
                  {assessmentData.summary.averageScore}%
                </p>
              </div>
              <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded-lg">
                <LineChart className="w-6 h-6" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Pass Rate (≥70%)</p>
                <p className="text-2xl font-bold text-purple-600 mt-1">
                  {assessmentData.summary.passRate}%
                </p>
              </div>
              <div className="p-2.5 bg-purple-50 text-purple-600 rounded-lg">
                <Award className="w-6 h-6" />
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Real-Data Report Visualizations */}
      {activeTab === 'ENROLLMENTS' && enrollmentData && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Enrollment Status Distribution</CardTitle>
            <CardDescription>Live breakdown of filtered active, completed, and dropped enrollments</CardDescription>
          </CardHeader>
          <CardContent>
            <DonutChart
              ariaLabel="Filtered enrollment status distribution"
              centerValue={enrollmentData.summary.totalCount}
              centerLabel="Enrollments"
              segments={[
                { label: 'Active', value: enrollmentData.summary.statusBreakdown.ACTIVE, tone: 'emerald' },
                { label: 'Completed', value: enrollmentData.summary.statusBreakdown.COMPLETED, tone: 'indigo' },
                { label: 'Dropped / Withdrawn', value: enrollmentData.summary.statusBreakdown.DROPPED, tone: 'amber' },
              ]}
            />
          </CardContent>
        </Card>
      )}

      {activeTab === 'COMPLETIONS' && completionData && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Completion Rate &amp; Graduation Pace</CardTitle>
            <CardDescription>Proportion of enrollments reaching 100% completion across filtered tracks</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center justify-around gap-6 py-2">
            <RadialProgress
              percentage={
                completionData.summary.globalCompletionRate ??
                (completionData.summary.totalEnrollments && completionData.summary.totalEnrollments > 0
                  ? Math.round((completionData.summary.totalCompletions / completionData.summary.totalEnrollments) * 100)
                  : 0)
              }
              label="Completion Rate"
              sublabel={`${completionData.summary.totalCompletions} graduations`}
              tone="emerald"
              size={106}
            />
            <div className="space-y-1 text-center sm:text-left">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Average Time to Graduate</p>
              <p className="text-2xl font-black text-sky-700 tabular-nums">
                {completionData.summary.averageDaysToComplete} Days
              </p>
              <p className="text-xs text-slate-500">Calculated across matching completed enrollments</p>
            </div>
          </CardContent>
        </Card>
      )}

      {activeTab === 'ASSESSMENTS' && assessmentData && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Assessment Mastery &amp; Pass Benchmarks</CardTitle>
            <CardDescription>Aggregated mean score and pass-threshold ratio across evaluated submissions</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center justify-around gap-6 py-2">
            <RadialProgress
              percentage={assessmentData.summary.averageScore}
              label="Mean Score"
              sublabel={`${assessmentData.summary.evaluatedCount} evaluated`}
              tone="sky"
              size={106}
            />
            <RadialProgress
              percentage={assessmentData.summary.passRate}
              label="Pass Rate"
              sublabel="≥ 70% passing threshold"
              tone={assessmentData.summary.passRate >= 70 ? 'emerald' : 'amber'}
              size={106}
            />
          </CardContent>
        </Card>
      )}

      {/* Filter Toolbar */}
      <Card>
        <CardContent className="p-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Course Filter */}
            <Select
              label="Filter by Course"
              value={selectedCourseId}
              onChange={(e) => {
                setSelectedCourseId(e.target.value);
                setPage(1);
              }}
              options={[
                { value: '', label: 'All Courses' },
                ...courses.map((c) => ({ value: c.id, label: c.title })),
              ]}
            />

            {/* Programme Filter */}
            <Select
              label="Filter by Programme"
              value={selectedProgrammeId}
              onChange={(e) => {
                setSelectedProgrammeId(e.target.value);
                setPage(1);
              }}
              options={[
                { value: '', label: 'All Programmes' },
                ...programmes.map((p) => ({ value: p.id, label: p.title })),
              ]}
            />

            {/* Contextual Status Filter */}
            {activeTab === 'ENROLLMENTS' && (
              <Select
                label="Enrollment Status"
                value={enrollmentStatusFilter}
                onChange={(e) => {
                  setEnrollmentStatusFilter(e.target.value);
                  setPage(1);
                }}
                options={[
                  { value: '', label: 'All Statuses' },
                  { value: 'ACTIVE', label: 'Active' },
                  { value: 'COMPLETED', label: 'Completed' },
                  { value: 'DROPPED', label: 'Dropped' },
                ]}
              />
            )}

            {activeTab === 'ASSESSMENTS' && (
              <Select
                label="Attempt Status"
                value={assessmentStatusFilter}
                onChange={(e) => {
                  setAssessmentStatusFilter(e.target.value);
                  setPage(1);
                }}
                options={[
                  { value: '', label: 'All Statuses' },
                  { value: 'EVALUATED', label: 'Evaluated' },
                  { value: 'TIMED_OUT', label: 'Timed Out' },
                  { value: 'IN_PROGRESS', label: 'In Progress' },
                ]}
              />
            )}

            {/* Date Filters */}
            <div className="flex gap-2">
              <div className="flex-1">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Start Date
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    setPage(1);
                  }}
                  className="w-full text-sm rounded-lg border border-slate-300 bg-white py-2 px-2.5 shadow-sm focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
              <div className="flex-1">
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  End Date
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    setPage(1);
                  }}
                  className="w-full text-sm rounded-md border border-gray-300 bg-white py-1.5 px-2 shadow-sm focus:border-red-500 focus:outline-none focus:ring-1 focus:ring-red-500"
                />
              </div>
            </div>
          </div>

          {(selectedCourseId || selectedProgrammeId || enrollmentStatusFilter || assessmentStatusFilter || startDate || endDate) && (
            <div className="mt-3 flex items-center justify-end">
              <Button
                variant="ghost"
                size="sm"
                onClick={handleResetFilters}
                className="text-xs text-red-600 hover:text-red-700"
              >
                Clear all filters
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Report Data Table */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="py-20 flex justify-center">
              <LoadingSpinner size="lg" message="Compiling report telemetry..." />
            </div>
          ) : (
            <>
              {/* TAB 1: ENROLLMENTS */}
              {activeTab === 'ENROLLMENTS' && (
                <>
                  {!enrollmentData || enrollmentData.items.length === 0 ? (
                    <EmptyState
                      title="No Enrollment Records Found"
                      description="No learner enrollments match the selected filters or date criteria."
                      icon={<Users className="w-10 h-10 text-gray-400" />}
                    />
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead>
                          <tr className="border-b border-gray-200 bg-gray-50/75 text-xs font-semibold text-gray-600 uppercase tracking-wider">
                            <th className="py-3.5 px-4">Learner</th>
                            <th className="py-3.5 px-4">Course & Programme</th>
                            <th className="py-3.5 px-4">Status</th>
                            <th className="py-3.5 px-4">Enrolled At</th>
                            <th className="py-3.5 px-4">Completed At</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {enrollmentData.items.map((item) => (
                            <tr key={item.id} className="hover:bg-gray-50/50 transition-colors">
                              <td className="py-3.5 px-4">
                                <div className="font-medium text-gray-900">{item.student.name}</div>
                                <div className="text-xs text-gray-500">{item.student.email}</div>
                              </td>
                              <td className="py-3.5 px-4">
                                <div className="font-medium text-gray-900">{item.course.title}</div>
                                {item.course.programmeTitle && (
                                  <div className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                                    <Layers className="w-3 h-3" />
                                    {item.course.programmeTitle}
                                  </div>
                                )}
                              </td>
                              <td className="py-3.5 px-4">
                                <Badge
                                  variant={
                                    item.status === 'COMPLETED'
                                      ? 'success'
                                      : item.status === 'ACTIVE'
                                      ? 'info'
                                      : 'warning'
                                  }
                                >
                                  {item.status}
                                </Badge>
                              </td>
                              <td className="py-3.5 px-4 text-xs text-gray-500">
                                {new Date(item.enrolledAt).toLocaleDateString(undefined, {
                                  year: 'numeric',
                                  month: 'short',
                                  day: 'numeric',
                                })}
                              </td>
                              <td className="py-3.5 px-4 text-xs text-gray-500">
                                {item.completedAt
                                  ? new Date(item.completedAt).toLocaleDateString(undefined, {
                                      year: 'numeric',
                                      month: 'short',
                                      day: 'numeric',
                                    })
                                  : '—'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Pagination for Enrollments */}
                  {enrollmentData && enrollmentData.pagination.totalPages > 1 && (
                    <div className="p-4 border-t border-gray-200 flex items-center justify-between">
                      <p className="text-xs text-gray-500">
                        Showing page <span className="font-semibold">{enrollmentData.pagination.page}</span> of{' '}
                        <span className="font-semibold">{enrollmentData.pagination.totalPages}</span> ({enrollmentData.pagination.total} total records)
                      </p>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={page <= 1}
                          onClick={() => setPage((p) => Math.max(1, p - 1))}
                        >
                          <ChevronLeft className="w-4 h-4 mr-1" />
                          Previous
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={page >= enrollmentData.pagination.totalPages}
                          onClick={() => setPage((p) => p + 1)}
                        >
                          Next
                          <ChevronRight className="w-4 h-4 ml-1" />
                        </Button>
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* TAB 2: COMPLETIONS */}
              {activeTab === 'COMPLETIONS' && (
                <>
                  {!completionData || completionData.items.length === 0 ? (
                    <EmptyState
                      title="No Completed Enrollments"
                      description="No records match completion criteria for the selected filters."
                      icon={<CheckCircle className="w-10 h-10 text-gray-400" />}
                    />
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead>
                          <tr className="border-b border-gray-200 bg-gray-50/75 text-xs font-semibold text-gray-600 uppercase tracking-wider">
                            <th className="py-3.5 px-4">Graduate Learner</th>
                            <th className="py-3.5 px-4">Course & Track</th>
                            <th className="py-3.5 px-4">Duration to Complete</th>
                            <th className="py-3.5 px-4">Enrolled Date</th>
                            <th className="py-3.5 px-4">Completed Date</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {completionData.items.map((item, idx) => (
                            <tr key={item.id ?? item.enrollmentId ?? idx} className="hover:bg-gray-50/50 transition-colors">
                              <td className="py-3.5 px-4">
                                <div className="font-medium text-gray-900">{item.student.name}</div>
                                <div className="text-xs text-gray-500">{item.student.email}</div>
                              </td>
                              <td className="py-3.5 px-4">
                                <div className="font-medium text-gray-900">{item.course.title}</div>
                                {item.course.programmeTitle && (
                                  <div className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                                    <Layers className="w-3 h-3" />
                                    {item.course.programmeTitle}
                                  </div>
                                )}
                              </td>
                              <td className="py-3.5 px-4">
                                <Badge variant="default">
                                  {item.daysToComplete ?? item.durationDays ?? 0} Days
                                </Badge>
                              </td>
                              <td className="py-3.5 px-4 text-xs text-gray-500">
                                {new Date(item.enrolledAt).toLocaleDateString(undefined, {
                                  year: 'numeric',
                                  month: 'short',
                                  day: 'numeric',
                                })}
                              </td>
                              <td className="py-3.5 px-4 text-xs text-gray-900 font-medium">
                                {new Date(item.completedAt).toLocaleDateString(undefined, {
                                  year: 'numeric',
                                  month: 'short',
                                  day: 'numeric',
                                })}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Pagination for Completions */}
                  {completionData && completionData.pagination.totalPages > 1 && (
                    <div className="p-4 border-t border-gray-200 flex items-center justify-between">
                      <p className="text-xs text-gray-500">
                        Showing page <span className="font-semibold">{completionData.pagination.page}</span> of{' '}
                        <span className="font-semibold">{completionData.pagination.totalPages}</span> ({completionData.pagination.total} total records)
                      </p>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={page <= 1}
                          onClick={() => setPage((p) => Math.max(1, p - 1))}
                        >
                          <ChevronLeft className="w-4 h-4 mr-1" />
                          Previous
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={page >= completionData.pagination.totalPages}
                          onClick={() => setPage((p) => p + 1)}
                        >
                          Next
                          <ChevronRight className="w-4 h-4 ml-1" />
                        </Button>
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* TAB 3: ASSESSMENTS */}
              {activeTab === 'ASSESSMENTS' && (
                <>
                  {!assessmentData || assessmentData.items.length === 0 ? (
                    <EmptyState
                      title="No Assessment Attempts Found"
                      description="No student submissions match the specified criteria."
                      icon={<Award className="w-10 h-10 text-gray-400" />}
                    />
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead>
                          <tr className="border-b border-gray-200 bg-gray-50/75 text-xs font-semibold text-gray-600 uppercase tracking-wider">
                            <th className="py-3.5 px-4">Student</th>
                            <th className="py-3.5 px-4">Assessment / Course</th>
                            <th className="py-3.5 px-4">Attempt #</th>
                            <th className="py-3.5 px-4">Score & Outcome</th>
                            <th className="py-3.5 px-4">Status</th>
                            <th className="py-3.5 px-4">Submitted At</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {assessmentData.items.map((item, idx) => {
                            const isPassed = item.isPassed ?? item.percentage >= 70;
                            const quizTitle = item.quizTitle || item.quiz?.title || 'Quiz Assessment';
                            const courseTitle = item.courseTitle || item.quiz?.courseTitle || 'Curriculum Course';

                            return (
                              <tr key={item.id ?? item.attemptId ?? idx} className="hover:bg-gray-50/50 transition-colors">
                                <td className="py-3.5 px-4">
                                  <div className="font-medium text-gray-900">{item.student.name}</div>
                                  <div className="text-xs text-gray-500">{item.student.email}</div>
                                </td>
                                <td className="py-3.5 px-4">
                                  <div className="font-medium text-gray-900">{quizTitle}</div>
                                  <div className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                                    <BookOpen className="w-3 h-3" />
                                    {courseTitle}
                                  </div>
                                </td>
                                <td className="py-3.5 px-4">
                                  <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-800">
                                    #{item.attemptNumber}
                                  </span>
                                </td>
                                <td className="py-3.5 px-4">
                                  <div className="flex items-center gap-2">
                                    <span className="font-bold text-gray-900">{item.percentage}%</span>
                                    <span className="text-xs text-gray-500">
                                      ({item.score}/{item.maxScore})
                                    </span>
                                    <Badge variant={isPassed ? 'success' : 'danger'}>
                                      {isPassed ? 'PASSED' : 'FAILED'}
                                    </Badge>
                                  </div>
                                </td>
                                <td className="py-3.5 px-4">
                                  <Badge
                                    variant={
                                      item.status === 'EVALUATED'
                                        ? 'info'
                                        : item.status === 'TIMED_OUT'
                                        ? 'warning'
                                        : 'default'
                                    }
                                  >
                                    {item.status}
                                  </Badge>
                                </td>
                                <td className="py-3.5 px-4 text-xs text-gray-500">
                                  {item.submittedAt
                                    ? new Date(item.submittedAt).toLocaleDateString(undefined, {
                                        year: 'numeric',
                                        month: 'short',
                                        day: 'numeric',
                                        hour: '2-digit',
                                        minute: '2-digit',
                                      })
                                    : 'In Progress'}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Pagination for Assessments */}
                  {assessmentData && assessmentData.pagination.totalPages > 1 && (
                    <div className="p-4 border-t border-gray-200 flex items-center justify-between">
                      <p className="text-xs text-gray-500">
                        Showing page <span className="font-semibold">{assessmentData.pagination.page}</span> of{' '}
                        <span className="font-semibold">{assessmentData.pagination.totalPages}</span> ({assessmentData.pagination.total} total records)
                      </p>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={page <= 1}
                          onClick={() => setPage((p) => Math.max(1, p - 1))}
                        >
                          <ChevronLeft className="w-4 h-4 mr-1" />
                          Previous
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={page >= assessmentData.pagination.totalPages}
                          onClick={() => setPage((p) => p + 1)}
                        >
                          Next
                          <ChevronRight className="w-4 h-4 ml-1" />
                        </Button>
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* TAB 4: EMPLOYABILITY COMPETENCIES */}
              {activeTab === 'COMPETENCIES' && (
                <div className="p-5 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h3 className="text-base font-bold text-slate-900">
                        Organization Competency Attainment &amp; Framework
                      </h3>
                      <p className="text-xs text-slate-500">
                        Aggregated from verified assessment results, rubric criteria, and trainer evaluations across the selected track.
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={() => {
                        setCompSuccessMsg(null);
                        setFrameworkModalOpen(true);
                      }}
                    >
                      Manage Competency Framework
                    </Button>
                  </div>

                  {compSuccessMsg && (
                    <Alert variant="success" title="Framework Updated" onClose={() => setCompSuccessMsg(null)}>
                      {compSuccessMsg}
                    </Alert>
                  )}

                  {competencyReport && (
                    <>
                      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                          <p className="text-slate-500 font-semibold uppercase">Active Competencies</p>
                          <p className="text-xl font-extrabold text-slate-900 mt-1">
                            {competencyReport.summary.totalActiveCompetencies}
                          </p>
                        </div>
                        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                          <p className="text-slate-500 font-semibold uppercase">Tracked Learners</p>
                          <p className="text-xl font-extrabold text-slate-900 mt-1">
                            {competencyReport.summary.evaluatedStudentsCount}
                          </p>
                        </div>
                        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                          <p className="text-emerald-700 font-semibold uppercase">Demonstrated Badges</p>
                          <p className="text-xl font-extrabold text-emerald-800 mt-1">
                            {competencyReport.summary.totalDemonstratedAssertions}
                          </p>
                        </div>
                        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                          <p className="text-amber-700 font-semibold uppercase">Verified Evidences</p>
                          <p className="text-xl font-extrabold text-amber-800 mt-1">
                            {competencyReport.summary.totalEvidenceRecords}
                          </p>
                        </div>
                      </div>

                      <div className="overflow-x-auto border border-slate-200 rounded-xl">
                        <table className="w-full text-left border-collapse text-sm">
                          <thead>
                            <tr className="border-b border-gray-200 bg-gray-50/75 text-xs font-semibold text-gray-600 uppercase tracking-wider">
                              <th className="py-3 px-4">Competency</th>
                              <th className="py-3 px-4">Demonstrated</th>
                              <th className="py-3 px-4">Developing</th>
                              <th className="py-3 px-4">Not Yet</th>
                              <th className="py-3 px-4">Attainment</th>
                              <th className="py-3 px-4">Evidence Records</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-100">
                            {competencyReport.competencyBreakdown.map((row) => (
                              <tr key={row.competencyId} className="hover:bg-gray-50/50">
                                <td className="py-3 px-4">
                                  <span className="text-[10px] font-mono text-slate-400 mr-2">{row.code}</span>
                                  <span className="font-semibold text-slate-900">{row.name}</span>
                                </td>
                                <td className="py-3 px-4">
                                  <Badge variant="success" size="sm">{row.demonstratedCount}</Badge>
                                </td>
                                <td className="py-3 px-4">
                                  <Badge variant="warning" size="sm">{row.developingCount}</Badge>
                                </td>
                                <td className="py-3 px-4 text-slate-600">{row.notYetDemonstratedCount}</td>
                                <td className="py-3 px-4 font-bold text-slate-900">{row.attainmentRate}%</td>
                                <td className="py-3 px-4 text-slate-600">{row.evidenceCount}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}
                </div>
              )}

              {activeTab === 'CERTIFICATES' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <Badge variant="info" size="sm">Total: {certificates.length}</Badge>
                      <Badge variant="success" size="sm">
                        Issued: {certificates.filter((c) => c.status === 'ISSUED').length}
                      </Badge>
                      <Badge variant="danger" size="sm">
                        Revoked: {certificates.filter((c) => c.status === 'REVOKED').length}
                      </Badge>
                    </div>
                    <div className="w-48">
                      <Select
                        aria-label="Filter certificate status"
                        value={certStatusFilter}
                        onChange={(e) => setCertStatusFilter(e.target.value)}
                        options={[
                          { value: '', label: 'All Credential Statuses' },
                          { value: 'ISSUED', label: 'Issued Only' },
                          { value: 'REVOKED', label: 'Revoked Only' },
                        ]}
                      />
                    </div>
                  </div>

                  {certificates.length === 0 ? (
                    <EmptyState
                      icon={<Award className="w-8 h-8 text-slate-400" />}
                      title="No Certificates Issued"
                      description="No certificates match the current course, programme, or status filters."
                    />
                  ) : (
                    <div className="overflow-x-auto border border-gray-200 rounded-xl">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-gray-50 border-b border-gray-200 text-gray-600 uppercase tracking-wider">
                            <th className="py-3 px-4">Certificate #</th>
                            <th className="py-3 px-4">Recipient</th>
                            <th className="py-3 px-4">Credential</th>
                            <th className="py-3 px-4">Issued</th>
                            <th className="py-3 px-4">Status</th>
                            <th className="py-3 px-4 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {certificates.map((cert) => (
                            <tr key={cert.id} className="hover:bg-gray-50/50">
                              <td className="py-3 px-4 font-mono font-semibold text-slate-900">
                                <div>{cert.certificateNumber}</div>
                                <div className="text-[10px] text-slate-400">{cert.verificationCode}</div>
                              </td>
                              <td className="py-3 px-4">
                                <div className="font-semibold text-slate-900">{cert.recipientName}</div>
                                {cert.student?.email && (
                                  <div className="text-[11px] text-slate-500">{cert.student.email}</div>
                                )}
                              </td>
                              <td className="py-3 px-4">
                                <div className="font-medium text-slate-800">{cert.courseTitle}</div>
                                <div className="text-[10px] text-slate-500">{cert.targetType}</div>
                              </td>
                              <td className="py-3 px-4 text-slate-600">
                                {new Date(cert.issuedAt).toLocaleDateString()}
                              </td>
                              <td className="py-3 px-4">
                                <Badge variant={cert.status === 'ISSUED' ? 'success' : 'danger'} size="sm">
                                  {cert.status}
                                </Badge>
                              </td>
                              <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="xs"
                                  onClick={async () => {
                                    const token = tokenStorage.get();
                                    const res = await fetch(`/api/v1/certificates/${cert.id}/download`, {
                                      headers: token ? { Authorization: `Bearer ${token}` } : {},
                                      credentials: 'include',
                                    });
                                    if (!res.ok) return;
                                    const blob = await res.blob();
                                    const url = URL.createObjectURL(blob);
                                    const a = document.createElement('a');
                                    a.href = url;
                                    a.download = `${cert.certificateNumber}.pdf`;
                                    document.body.appendChild(a);
                                    a.click();
                                    document.body.removeChild(a);
                                    URL.revokeObjectURL(url);
                                  }}
                                >
                                  PDF
                                </Button>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="xs"
                                  icon={<FileText className="w-3 h-3" />}
                                  onClick={async () => {
                                    setAuditModalCert(cert);
                                    setLoadingAudit(true);
                                    try {
                                      const res = await api.get<any>(`/api/v1/certificates/${cert.id}/audit`);
                                      const logs = res?.auditLogs || res?.data?.auditLogs || [];
                                      setAuditLogs(Array.isArray(logs) ? logs : []);
                                    } finally {
                                      setLoadingAudit(false);
                                    }
                                  }}
                                >
                                  Audit
                                </Button>
                                {cert.status === 'ISSUED' && (
                                  <Button
                                    type="button"
                                    variant="danger"
                                    size="xs"
                                    icon={<ShieldAlert className="w-3 h-3" />}
                                    onClick={() => {
                                      setRevokeModalCert(cert);
                                      setRevokeReason('');
                                    }}
                                  >
                                    Revoke
                                  </Button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'ANALYTICS' && adminAnalytics && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="p-4 rounded-xl border border-slate-200 bg-slate-50">
                      <p className="text-[11px] font-semibold uppercase text-slate-500">Total Students</p>
                      <p className="text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">
                        {adminAnalytics.overview.totalStudents}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {adminAnalytics.overview.activeStudents} active accounts
                      </p>
                    </div>
                    <div className="p-4 rounded-xl border border-slate-200 bg-slate-50">
                      <p className="text-[11px] font-semibold uppercase text-slate-500">Active Trainers</p>
                      <p className="text-2xl font-extrabold text-amber-700 mt-1 tabular-nums">
                        {adminAnalytics.overview.activeTrainers}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {adminAnalytics.overview.instructorsTeachingPublishedCourses} teaching published courses
                      </p>
                    </div>
                    <div className="p-4 rounded-xl border border-slate-200 bg-slate-50">
                      <p className="text-[11px] font-semibold uppercase text-slate-500">Course Catalogue</p>
                      <p className="text-2xl font-extrabold text-sky-700 mt-1 tabular-nums">
                        {adminAnalytics.overview.publishedCourses} / {adminAnalytics.overview.totalCourses}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {adminAnalytics.overview.completionRate}% enrollment completion rate
                      </p>
                    </div>
                    <div className="p-4 rounded-xl border border-slate-200 bg-slate-50">
                      <p className="text-[11px] font-semibold uppercase text-slate-500">Training Engagement</p>
                      <p className="text-2xl font-extrabold text-emerald-700 mt-1 tabular-nums">
                        {adminAnalytics.overview.engagementEventsTotal}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {adminAnalytics.overview.lessonsCompletedInPeriod} lessons · {adminAnalytics.overview.discussionPostsInPeriod} discussions
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-3">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">Enrollment &amp; Completion Trends</h3>
                        <p className="text-xs text-slate-500">Time-series enrollment volume vs verified completions</p>
                      </div>
                      <VerticalTrendChart
                        primaryLabel="Enrollments"
                        secondaryLabel="Completions"
                        emptyMessage="No enrollments or completions match the current filter range."
                        data={adminAnalytics.enrollmentTrends.map((t) => ({
                          label: t.bucket,
                          primary: t.enrollments,
                          secondary: t.completions,
                        }))}
                      />
                    </div>

                    <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-3">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">Assessment Score Distribution</h3>
                        <p className="text-xs text-slate-500">
                          Evaluated attempts ({adminAnalytics.overview.evaluatedAttemptsCount}) · Pass rate {adminAnalytics.overview.assessmentPassRate}%
                        </p>
                      </div>
                      <HorizontalBarChart
                        emptyMessage="No evaluated quiz attempts in selected range."
                        data={adminAnalytics.assessmentScoreBands.map((b) => ({
                          label: b.band,
                          value: b.count,
                          formattedValue: `${b.count}`,
                          tone: b.band === '<50%' ? 'rose' : b.band === '50-69%' ? 'amber' : 'emerald',
                        }))}
                      />
                    </div>
                  </div>

                  <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-3">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">Competency Distribution</h3>
                      <p className="text-xs text-slate-500">Demonstrated attainment rate across active organizational competencies</p>
                    </div>
                    <HorizontalBarChart
                      defaultMax={100}
                      emptyMessage="No competency evaluation profiles recorded yet."
                      data={adminAnalytics.competencyDistribution.map((c) => ({
                        label: `${c.code} · ${c.name}`,
                        value: c.attainmentRate,
                        formattedValue: `${c.attainmentRate}%`,
                        hint: `${c.demonstrated} demonstrated · ${c.developing} developing`,
                        tone: c.attainmentRate >= 60 ? 'emerald' : 'indigo',
                      }))}
                    />
                  </div>

                  <div className="overflow-x-auto border border-gray-200 rounded-xl">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-gray-50 border-b border-gray-200 text-gray-600 uppercase tracking-wider">
                          <th className="py-3 px-4">Programme</th>
                          <th className="py-3 px-4">Type</th>
                          <th className="py-3 px-4">Courses</th>
                          <th className="py-3 px-4">Enrollments</th>
                          <th className="py-3 px-4">Completion Rate</th>
                          <th className="py-3 px-4">Certificates</th>
                          <th className="py-3 px-4">Avg Score</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {adminAnalytics.programmePerformance.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="py-6 text-center text-slate-500">
                              No programme performance records match the selected filters.
                            </td>
                          </tr>
                        ) : (
                          adminAnalytics.programmePerformance.map((p) => (
                            <tr key={p.programmeId} className="hover:bg-gray-50/50">
                              <td className="py-3 px-4 font-semibold text-slate-900">{p.title}</td>
                              <td className="py-3 px-4">{p.programmeType}</td>
                              <td className="py-3 px-4 tabular-nums">{p.coursesCount}</td>
                              <td className="py-3 px-4 tabular-nums">{p.enrollmentsCount}</td>
                              <td className="py-3 px-4 font-bold text-emerald-700 tabular-nums">{p.completionRate}%</td>
                              <td className="py-3 px-4 tabular-nums">{p.certificatesIssued}</td>
                              <td className="py-3 px-4 tabular-nums">{p.averageAssessmentScore}%</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Revoke Certificate Modal */}
      {revokeModalCert && (
        <Modal
          isOpen={Boolean(revokeModalCert)}
          onClose={() => setRevokeModalCert(null)}
          title={`Revoke Certificate ${revokeModalCert.certificateNumber}`}
          size="md"
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!revokeReason.trim()) return;
              setRevokingCert(true);
              try {
                await api.post(`/api/v1/certificates/${revokeModalCert.id}/revoke`, {
                  reason: revokeReason.trim(),
                });
                setRevokeModalCert(null);
                setRevokeReason('');
                await fetchReport();
              } catch (err: unknown) {
                setError(err instanceof Error ? err.message : 'Unable to revoke certificate.');
              } finally {
                setRevokingCert(false);
              }
            }}
            className="space-y-3 text-xs"
          >
            <Alert variant="warning">
              Revoking invalidates public verification for <strong>{revokeModalCert.recipientName}</strong> and records an immutable audit trail entry.
            </Alert>
            <Textarea
              label="Revocation Reason *"
              value={revokeReason}
              onChange={(e) => setRevokeReason(e.target.value)}
              placeholder="Explain why this credential is being revoked (minimum 5 characters)..."
              rows={3}
              required
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" size="xs" onClick={() => setRevokeModalCert(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="danger" size="xs" isLoading={revokingCert}>
                Confirm Revocation
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Certificate Audit Trail Modal */}
      {auditModalCert && (
        <Modal
          isOpen={Boolean(auditModalCert)}
          onClose={() => setAuditModalCert(null)}
          title={`Audit Trail · ${auditModalCert.certificateNumber}`}
          size="md"
        >
          <div className="space-y-3 text-xs max-h-96 overflow-y-auto">
            {loadingAudit ? (
              <LoadingSpinner size="sm" message="Loading audit log..." className="py-6" />
            ) : auditLogs.length === 0 ? (
              <p className="text-slate-500 py-4">No audit trail events recorded for this certificate.</p>
            ) : (
              auditLogs.map((log) => (
                <div key={log.id} className="p-3 rounded-xl border border-slate-200 bg-slate-50 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant={log.action === 'CERTIFICATE_REVOKED' ? 'danger' : 'success'} size="sm">
                      {log.action}
                    </Badge>
                    <span className="text-[11px] text-slate-400">
                      {new Date(log.createdAt).toLocaleString()}
                    </span>
                  </div>
                  {log.actor && (
                    <p className="text-slate-700">
                      Actor: <strong>{log.actor.name}</strong> ({log.actor.role})
                    </p>
                  )}
                  {log.metadata && (
                    <p className="text-[11px] text-slate-500 font-mono break-all">{log.metadata}</p>
                  )}
                </div>
              ))
            )}
          </div>
        </Modal>
      )}

      {/* Competency Framework Management Modal */}
      {frameworkModalOpen && (
        <Modal
          isOpen={frameworkModalOpen}
          onClose={() => setFrameworkModalOpen(false)}
          title="Employability Competency Framework Manager"
          size="lg"
        >
          <div className="space-y-4 py-1 max-h-[75vh] overflow-y-auto pr-1 text-xs">
            <div className="space-y-2">
              <p className="font-bold text-slate-800 uppercase tracking-wider">
                Configured Competencies ({frameworkCompetencies.length})
              </p>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl bg-white max-h-56 overflow-y-auto">
                {frameworkCompetencies.map((comp) => (
                  <div key={comp.id} className="p-3 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[10px] text-slate-400">{comp.code}</span>
                        <span className="font-bold text-slate-900">{comp.name}</span>
                        <Badge variant={comp.isActive ? 'success' : 'outline'} size="sm">
                          {comp.isActive ? 'Active' : 'Archived'}
                        </Badge>
                      </div>
                      <p className="text-slate-500 truncate">{comp.description}</p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      onClick={async () => {
                        await api.patch(`/api/v1/admin/competencies/${comp.id}`, {
                          isActive: !comp.isActive,
                        });
                        await fetchReport();
                      }}
                    >
                      {comp.isActive ? 'Deactivate' : 'Activate'}
                    </Button>
                  </div>
                ))}
              </div>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setSavingComp(true);
                try {
                  await api.post('/api/v1/admin/competencies', {
                    code: newCompCode.trim().toUpperCase(),
                    name: newCompName.trim(),
                    description: newCompDesc.trim(),
                    learningOutcomes: newCompOutcome
                      .split('\n')
                      .map((s) => s.trim())
                      .filter(Boolean),
                    observableBehaviors: newCompBehavior
                      .split('\n')
                      .map((s) => s.trim())
                      .filter(Boolean),
                    assessmentCriteria: newCompCriteria.trim(),
                    evidenceRequirements: newCompEvidenceReq.trim(),
                  });
                  setNewCompCode('');
                  setNewCompName('');
                  setNewCompDesc('');
                  setNewCompOutcome('');
                  setNewCompBehavior('');
                  setNewCompCriteria('');
                  setNewCompEvidenceReq('');
                  setCompSuccessMsg('New employability competency added to organizational framework.');
                  setFrameworkModalOpen(false);
                  await fetchReport();
                } catch (err: unknown) {
                  setError(err instanceof Error ? err.message : 'Unable to create competency.');
                } finally {
                  setSavingComp(false);
                }
              }}
              className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-2.5"
            >
              <p className="font-bold text-slate-900">Add New Organization Competency</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <Input
                  label="Code *"
                  value={newCompCode}
                  onChange={(e) => setNewCompCode(e.target.value)}
                  placeholder="COMP-ETHICS"
                  required
                />
                <Input
                  label="Competency Name *"
                  value={newCompName}
                  onChange={(e) => setNewCompName(e.target.value)}
                  placeholder="Workplace Ethics & Integrity"
                  required
                />
              </div>
              <Textarea
                label="Description *"
                value={newCompDesc}
                onChange={(e) => setNewCompDesc(e.target.value)}
                rows={2}
                required
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <Textarea
                  label="Learning Outcomes (one per line) *"
                  value={newCompOutcome}
                  onChange={(e) => setNewCompOutcome(e.target.value)}
                  rows={2}
                  required
                />
                <Textarea
                  label="Observable Behaviors (one per line) *"
                  value={newCompBehavior}
                  onChange={(e) => setNewCompBehavior(e.target.value)}
                  rows={2}
                  required
                />
              </div>
              <Input
                label="Assessment Criteria *"
                value={newCompCriteria}
                onChange={(e) => setNewCompCriteria(e.target.value)}
                placeholder="Score >= 75% on ethics case study or rubric."
                required
              />
              <Input
                label="Evidence Requirements *"
                value={newCompEvidenceReq}
                onChange={(e) => setNewCompEvidenceReq(e.target.value)}
                placeholder="Graded scenario assignment and trainer sign-off."
                required
              />
              <div className="flex justify-end gap-2 pt-1">
                <Button type="button" variant="outline" size="xs" onClick={() => setFrameworkModalOpen(false)}>
                  Close
                </Button>
                <Button type="submit" variant="primary" size="xs" isLoading={savingComp}>
                  Create Competency
                </Button>
              </div>
            </form>
          </div>
        </Modal>
      )}
    </div>
  );
};
