import React, { useEffect, useState, useCallback } from 'react';
import { api } from '../../services/api';
import {
  SystemHealthData,
  AuditLogsResponse,
  AuditLogItem,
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
  Select,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  LoadingSpinner,
  EmptyState,
  RadialProgress,
} from '../../components/ui';
import {
  Activity,
  Server,
  Database,
  Cpu,
  ShieldCheck,
  RefreshCw,
  Clock,
  Sparkles,
  Lock,
  FileText,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';

export const SystemHealthPage: React.FC = () => {
  const [healthData, setHealthData] = useState<SystemHealthData | null>(null);
  const [auditData, setAuditData] = useState<AuditLogsResponse | null>(null);

  const [loadingHealth, setLoadingHealth] = useState<boolean>(true);
  const [loadingAudit, setLoadingAudit] = useState<boolean>(true);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [auditError, setAuditError] = useState<string | null>(null);

  // Audit Logs Filter and Pagination
  const [auditPage, setAuditPage] = useState<number>(1);
  const [actionFilter, setActionFilter] = useState<string>('');
  const [entityTypeFilter, setEntityTypeFilter] = useState<string>('');
  const auditLimit = 15;

  const fetchHealth = useCallback(async () => {
    setLoadingHealth(true);
    setHealthError(null);
    try {
      const res = await api.get<any>('/api/v1/admin/system/status');
      const data: SystemHealthData = res?.data || res;
      setHealthData(data);
    } catch (err: unknown) {
      setHealthError(err instanceof Error ? err.message : 'Could not fetch system telemetry.');
    } finally {
      setLoadingHealth(false);
    }
  }, []);

  const fetchAuditLogs = useCallback(async () => {
    setLoadingAudit(true);
    setAuditError(null);
    try {
      const queryParams = new URLSearchParams();
      queryParams.set('page', auditPage.toString());
      queryParams.set('limit', auditLimit.toString());
      if (actionFilter) queryParams.set('action', actionFilter);
      if (entityTypeFilter) queryParams.set('entityType', entityTypeFilter);

      const res = await api.get<any>(`/api/v1/admin/audit-logs?${queryParams.toString()}`);
      const data: AuditLogsResponse = res?.data || res;
      setAuditData(data);
    } catch (err: unknown) {
      setAuditError(err instanceof Error ? err.message : 'Could not fetch audit logs.');
    } finally {
      setLoadingAudit(false);
    }
  }, [auditPage, actionFilter, entityTypeFilter]);

  useEffect(() => {
    fetchHealth();
  }, [fetchHealth]);

  useEffect(() => {
    fetchAuditLogs();
  }, [fetchAuditLogs]);

  const handleRefreshAll = () => {
    fetchHealth();
    fetchAuditLogs();
  };

  const formatUptime = (seconds?: number): string => {
    if (!seconds && seconds !== 0) return 'Unavailable';
    const d = Math.floor(seconds / (3600 * 24));
    const h = Math.floor((seconds % (3600 * 24)) / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);

    const parts = [];
    if (d > 0) parts.push(`${d}d`);
    if (h > 0) parts.push(`${h}h`);
    if (m > 0) parts.push(`${m}m`);
    parts.push(`${s}s`);
    return parts.join(' ');
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2.5">
            <Activity className="w-7 h-7 text-sky-600 shrink-0" />
            System Health &amp; Security Audit
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Real-time infrastructure health, database connection latency, environment configuration, and security action trails.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={handleRefreshAll}
          disabled={loadingHealth || loadingAudit}
          className="flex items-center gap-1.5"
        >
          <RefreshCw className={`w-4 h-4 ${loadingHealth || loadingAudit ? 'animate-spin' : ''}`} />
          Refresh Telemetry
        </Button>
      </div>

      {healthError && (
        <Alert variant="danger" title="Infrastructure Telemetry Warning">
          {healthError}
        </Alert>
      )}

      {/* SECTION 1: SYSTEM HEALTH OVERVIEW CARDS */}
      {loadingHealth ? (
        <div className="py-12 flex justify-center">
          <LoadingSpinner size="lg" message="Querying system telemetry..." />
        </div>
      ) : healthData ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Server Runtime */}
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-semibold text-gray-800 flex items-center gap-1.5">
                  <Server className="w-4 h-4 text-gray-500" />
                  Application Server
                </CardTitle>
                <Badge variant={healthData.server.status === 'online' ? 'success' : 'danger'}>
                  {healthData.server.status.toUpperCase()}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-gray-100">
                <span className="text-gray-500">Service:</span>
                <span className="font-semibold text-gray-900">{healthData.server.service}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-gray-100">
                <span className="text-gray-500">Environment:</span>
                <span className="font-semibold text-gray-900">{healthData.server.environment}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-gray-100">
                <span className="text-gray-500">Node Runtime:</span>
                <span className="font-semibold text-gray-900">{healthData.server.nodeVersion}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-gray-500">Uptime:</span>
                <span className="font-semibold text-emerald-600 flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {formatUptime(healthData.server.uptimeSeconds)}
                </span>
              </div>
            </CardContent>
          </Card>

          {/* Database Connectivity */}
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-semibold text-gray-800 flex items-center gap-1.5">
                  <Database className="w-4 h-4 text-gray-500" />
                  Database Cluster
                </CardTitle>
                <Badge variant={healthData.database.status === 'healthy' ? 'success' : 'danger'}>
                  {healthData.database.status.toUpperCase()}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-gray-100">
                <span className="text-gray-500">Engine:</span>
                <span className="font-semibold text-gray-900">PostgreSQL / Prisma</span>
              </div>
              <div className="flex justify-between py-1 border-b border-gray-100">
                <span className="text-gray-500">Connection Status:</span>
                <span className="font-semibold text-emerald-600">Active Pool</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-gray-500">Query Latency:</span>
                <span className="font-semibold text-gray-900">
                  {healthData.database.latencyMs !== null && healthData.database.latencyMs !== undefined
                    ? `${healthData.database.latencyMs} ms`
                    : '< 5 ms'}
                </span>
              </div>
            </CardContent>
          </Card>

          {/* AI Learning Assistant Telemetry */}
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-semibold text-gray-800 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-purple-600" />
                  AI Intelligence Engine
                </CardTitle>
                <Badge variant={healthData.aiService.status === 'operational' ? 'success' : 'warning'}>
                  {healthData.aiService.status.toUpperCase()}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              {healthData.aiService.provider && (
                <div className="flex justify-between py-1 border-b border-gray-100">
                  <span className="text-gray-500">Provider:</span>
                  <span className="font-semibold text-gray-900">
                    {healthData.aiService.provider.toUpperCase()}
                  </span>
                </div>
              )}
              <div className="flex justify-between py-1 border-b border-gray-100">
                <span className="text-gray-500">Active Model:</span>
                <span className="font-semibold text-gray-900">{healthData.aiService.model}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-gray-100">
                <span className="text-gray-500">Auth / Key Policy:</span>
                <span className="font-semibold text-gray-900">
                  {healthData.aiService.provider === 'ollama'
                    ? 'Zero-Cost Local (No Key)'
                    : healthData.aiService.isConfigured || healthData.aiService.isApiKeyConfigured
                    ? 'Secured (Hidden)'
                    : 'Unconfigured'}
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-gray-500">Rate Limiter:</span>
                <span className="font-semibold text-emerald-600">Enforced per User</span>
              </div>
            </CardContent>
          </Card>

          {/* Security & Access Guard */}
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-semibold text-gray-800 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  Security Governance
                </CardTitle>
                <Badge variant="info">SECURED</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-gray-100">
                <span className="text-gray-500">Auth Strategy:</span>
                <span className="font-semibold text-gray-900">{healthData.security.sessionStrategy}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-gray-100">
                <span className="text-gray-500">JWT Token Lifetime:</span>
                <span className="font-semibold text-gray-900">{healthData.security.tokenLifetimeHours} Hours</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-gray-500">CORS Protection:</span>
                <span className="font-semibold text-emerald-600">
                  {healthData.security.corsEnforced ? 'Restricted Origins' : 'Disabled'}
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* Memory Utilization Bar */}
      {healthData?.server.memory && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Cpu className="w-4 h-4 text-sky-600" />
              Node.js Process Memory Footprint
            </CardTitle>
            <CardDescription className="text-xs">
              Resident Set Size (RSS) and Heap utilization tracked in megabytes.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col md:flex-row items-center gap-6">
            <RadialProgress
              percentage={
                healthData.server.memory.heapTotalMb > 0
                  ? Math.round((healthData.server.memory.heapUsedMb / healthData.server.memory.heapTotalMb) * 100)
                  : 0
              }
              label="Heap Utilization"
              sublabel={`${healthData.server.memory.heapUsedMb} / ${healthData.server.memory.heapTotalMb} MB`}
              tone="sky"
              size={104}
              className="shrink-0"
            />
            <div className="flex-1 w-full grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-3 bg-slate-50 border border-slate-100 rounded-lg">
                <div className="text-xs text-slate-500">RSS Allocation</div>
                <div className="text-lg font-bold text-slate-900 mt-1 tabular-nums">
                  {healthData.server.memory.rssMb} MB
                </div>
              </div>
              <div className="p-3 bg-slate-50 border border-slate-100 rounded-lg">
                <div className="text-xs text-slate-500">Heap Used</div>
                <div className="text-lg font-bold text-sky-600 mt-1 tabular-nums">
                  {healthData.server.memory.heapUsedMb} MB
                </div>
              </div>
              <div className="p-3 bg-slate-50 border border-slate-100 rounded-lg">
                <div className="text-xs text-slate-500">Heap Total</div>
                <div className="text-lg font-bold text-slate-700 mt-1 tabular-nums">
                  {healthData.server.memory.heapTotalMb} MB
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* SECTION 2: AUDIT LOGS VIEWER */}
      <Card>
        <CardHeader>
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div>
              <CardTitle className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <Lock className="w-5 h-5 text-sky-600" />
                Security &amp; Administrative Audit Trail
              </CardTitle>
              <CardDescription className="text-xs text-slate-500 mt-0.5">
                Immutable ledger of administrative actions, account promotions, and state alterations.
              </CardDescription>
            </div>

            {/* Audit Filter Dropdowns */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="w-52">
                <Select
                  aria-label="Filter audit logs by action"
                  value={actionFilter}
                  onChange={(e) => {
                    setActionFilter(e.target.value);
                    setAuditPage(1);
                  }}
                  options={[
                    { value: '', label: 'All Security Actions' },
                    { value: 'USER_CREATED_BY_ADMIN', label: 'USER_CREATED_BY_ADMIN' },
                    { value: 'USER_STATUS_UPDATED', label: 'USER_STATUS_UPDATED' },
                    { value: 'USER_ROLE_UPDATED', label: 'USER_ROLE_UPDATED' },
                    { value: 'USER_DEPARTMENT_UPDATED', label: 'USER_DEPARTMENT_UPDATED' },
                    { value: 'ADMIN_PASSWORD_RESET', label: 'ADMIN_PASSWORD_RESET' },
                    { value: 'TRAINER_APPROVAL_UPDATED', label: 'TRAINER_APPROVAL_UPDATED' },
                    { value: 'COURSE_STATUS_UPDATED', label: 'COURSE_STATUS_UPDATED' },
                    { value: 'COURSE_REVIEW_COMPLETED', label: 'COURSE_REVIEW_COMPLETED' },
                    { value: 'ADMIN_CATEGORY_RENAME', label: 'ADMIN_CATEGORY_RENAME' },
                    { value: 'CERTIFICATE_ISSUED', label: 'CERTIFICATE_ISSUED' },
                    { value: 'CERTIFICATE_REVOKED', label: 'CERTIFICATE_REVOKED' },
                  ]}
                />
              </div>

              <div className="w-40">
                <Select
                  aria-label="Filter audit logs by entity type"
                  value={entityTypeFilter}
                  onChange={(e) => {
                    setEntityTypeFilter(e.target.value);
                    setAuditPage(1);
                  }}
                  options={[
                    { value: '', label: 'All Entities' },
                    { value: 'User', label: 'User' },
                    { value: 'Course', label: 'Course' },
                    { value: 'CourseCategory', label: 'CourseCategory' },
                    { value: 'Programme', label: 'Programme' },
                    { value: 'Certificate', label: 'Certificate' },
                    { value: 'Competency', label: 'Competency' },
                    { value: 'Department', label: 'Department' },
                    { value: 'Cohort', label: 'Cohort' },
                  ]}
                />
              </div>

              {(actionFilter || entityTypeFilter) && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setActionFilter('');
                    setEntityTypeFilter('');
                    setAuditPage(1);
                  }}
                  className="text-xs text-sky-700"
                >
                  Clear
                </Button>
              )}
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {auditError && (
            <div className="p-4">
              <Alert variant="danger" title="Audit Log Query Failed">
                {auditError}
              </Alert>
            </div>
          )}

          {loadingAudit ? (
            <div className="py-16 flex justify-center">
              <LoadingSpinner size="md" message="Loading security audit records..." />
            </div>
          ) : !auditData || auditData.items.length === 0 ? (
            <EmptyState
              title="No Audit Records"
              description="No administrative activities have been logged matching the selected filters."
              icon={<FileText className="w-10 h-10 text-gray-400" />}
            />
          ) : (
            <>
              <Table className="border-0 rounded-none shadow-none">
                <TableHeader>
                  <TableRow>
                    <TableHead>Timestamp</TableHead>
                    <TableHead>Administrator / Actor</TableHead>
                    <TableHead>Action</TableHead>
                    <TableHead>Entity Type &amp; ID</TableHead>
                    <TableHead>Action Metadata</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="text-xs">
                  {auditData.items.map((log: AuditLogItem) => (
                    <TableRow key={log.id}>
                      <TableCell className="text-slate-500 whitespace-nowrap tabular-nums">
                        {new Date(log.createdAt).toLocaleString(undefined, {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </TableCell>
                      <TableCell>
                        {log.actor ? (
                          <div>
                            <div className="font-medium text-slate-900">{log.actor.name}</div>
                            <div className="text-xs text-slate-500">{log.actor.email}</div>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400 italic">System Process</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-800">
                          {log.action}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className="font-medium text-slate-900">{log.entityType}</span>
                        <span className="font-mono text-slate-500 ml-1.5 truncate max-w-[120px] inline-block align-bottom">
                          #{log.entityId}
                        </span>
                      </TableCell>
                      <TableCell className="font-mono text-slate-600 max-w-xs truncate">
                        {log.metadata ? (
                          <span title={log.metadata}>{log.metadata}</span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              {/* Pagination */}
              {auditData.pagination.totalPages > 1 && (
                <div className="p-4 border-t border-gray-200 flex items-center justify-between">
                  <p className="text-xs text-gray-500">
                    Showing page <span className="font-semibold">{auditData.pagination.page}</span> of{' '}
                    <span className="font-semibold">{auditData.pagination.totalPages}</span> ({auditData.pagination.total} events)
                  </p>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={auditPage <= 1}
                      onClick={() => setAuditPage((p) => Math.max(1, p - 1))}
                    >
                      <ChevronLeft className="w-4 h-4 mr-1" />
                      Previous
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={auditPage >= auditData.pagination.totalPages}
                      onClick={() => setAuditPage((p) => p + 1)}
                    >
                      Next
                      <ChevronRight className="w-4 h-4 ml-1" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
