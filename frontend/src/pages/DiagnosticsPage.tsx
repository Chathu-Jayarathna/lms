import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { Card, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import {
  Activity,
  CheckCircle2,
  AlertCircle,
  Server,
  Cpu,
  Shield,
  RefreshCw,
} from 'lucide-react';

interface BackendHealthData {
  status: string;
  service: string;
  environment: string;
  uptime: number;
  timestamp: string;
  version: string;
  database?: {
    connected: boolean;
    latencyMs?: number;
  };
}

interface AiStatusData {
  status: string;
  provider: string;
  model: string;
  installedModels?: string[];
  isConfigured: boolean;
  zeroCostMode?: boolean;
  message?: string;
}

export const DiagnosticsPage: React.FC = () => {
  const [backendHealth, setBackendHealth] = useState<BackendHealthData | null>(null);
  const [aiStatus, setAiStatus] = useState<AiStatusData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [lastChecked, setLastChecked] = useState<string>('');

  const checkHealth = async () => {
    setLoading(true);
    setError(null);
    const [healthRes, aiRes] = await Promise.allSettled([
      api.health.check(),
      api.get<AiStatusData>('/api/v1/ai/status'),
    ]);

    if (healthRes.status === 'fulfilled') {
      setBackendHealth(healthRes.value);
    } else {
      const err = healthRes.reason;
      const errMsg = err instanceof Error ? err.message : 'Failed to reach backend';
      setError(errMsg);
      setBackendHealth(null);
    }

    if (aiRes.status === 'fulfilled') {
      setAiStatus(aiRes.value);
    } else {
      setAiStatus(null);
    }

    setLoading(false);
    setLastChecked(new Date().toLocaleTimeString());
  };

  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : 'active session';
  const currentPort =
    typeof window !== 'undefined'
      ? window.location.port || (window.location.protocol === 'https:' ? '443' : '80')
      : 'active';

  useEffect(() => {
    checkHealth();
  }, []);

  return (
    <div className="space-y-8 py-4 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      {/* Banner */}
      <div className="bg-gradient-to-r from-sky-800 to-indigo-900 rounded-2xl p-6 sm:p-8 text-white shadow-lg">
        <div className="max-w-3xl">
          <Badge variant="info" size="sm" className="bg-sky-700/60 text-sky-200 border-sky-600/40 mb-3">
            System Architecture Status
          </Badge>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mb-2">
            System Health & Diagnostics Dashboard
          </h1>
          <p className="text-sky-100 text-xs sm:text-sm leading-relaxed mb-4">
            The decoupled frontend SPA and backend Express REST service communicate securely with role-based boundaries, environment contract validation, and strict typing.
          </p>
          <div className="flex flex-wrap items-center gap-3 text-xs text-sky-200">
            <span>Frontend: React 19 + TypeScript</span>
            <span>•</span>
            <span>Backend: Node.js + Express REST</span>
            <span>•</span>
            <span>ORM: Prisma 6</span>
          </div>
        </div>
      </div>

      {/* Diagnostics Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Frontend Service Card */}
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-3">
                <div className="p-2.5 bg-sky-50 text-sky-600 rounded-lg">
                  <Activity className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-semibold text-slate-800 text-sm">Frontend SPA</h3>
                  <p className="text-xs text-slate-400">Vite + React Client</p>
                </div>
              </div>
              <Badge variant="success" size="sm">
                <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Active
              </Badge>
            </div>
            <div className="space-y-2 text-xs text-slate-600 border-t border-slate-100 pt-3">
              <div className="flex justify-between">
                <span className="text-slate-400">Status:</span>
                <span className="font-medium text-emerald-600">Operational</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">TypeScript Mode:</span>
                <span className="font-medium text-slate-700">Strict</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Origin / Port:</span>
                <span className="font-mono text-slate-700 truncate" title={currentOrigin}>
                  {currentPort}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Backend API Service Card */}
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-3">
                <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-lg">
                  <Server className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-semibold text-slate-800 text-sm">Backend API</h3>
                  <p className="text-xs text-slate-400">Express REST Service</p>
                </div>
              </div>
              {loading ? (
                <Badge variant="warning" size="sm">
                  <RefreshCw className="w-3 h-3 mr-1 animate-spin" /> Checking
                </Badge>
              ) : backendHealth ? (
                <Badge variant="success" size="sm">
                  <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Healthy
                </Badge>
              ) : (
                <Badge variant="danger" size="sm">
                  <AlertCircle className="w-3.5 h-3.5 mr-1" /> Standby
                </Badge>
              )}
            </div>
            <div className="space-y-2 text-xs text-slate-600 border-t border-slate-100 pt-3">
              {backendHealth ? (
                <>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Service:</span>
                    <span className="font-medium text-slate-700">{backendHealth.service}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Environment:</span>
                    <span className="font-medium text-slate-700 capitalize">{backendHealth.environment}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Uptime:</span>
                    <span className="font-medium text-slate-700">{Math.round(backendHealth.uptime)}s</span>
                  </div>
                </>
              ) : (
                <div className="text-slate-500 py-2">
                  {error ? (
                    <span className="text-amber-600 font-mono text-[11px] block">{error}</span>
                  ) : (
                    'Ready to start server: `npm run dev:backend`'
                  )}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Security Controls Card */}
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-3">
                <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded-lg">
                  <Shield className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-semibold text-slate-800 text-sm">Security Controls</h3>
                  <p className="text-xs text-slate-400">RBAC & API Guardrails</p>
                </div>
              </div>
              <Badge variant="success" size="sm">
                <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Enforced
              </Badge>
            </div>
            <div className="space-y-2 text-xs text-slate-600 border-t border-slate-100 pt-3">
              <div className="flex justify-between">
                <span className="text-slate-400">Roles Supported:</span>
                <span className="font-medium text-slate-700">Student • Trainer • Admin</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Headers:</span>
                <span className="font-medium text-slate-700">Helmet Secure</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">CORS Policy:</span>
                <span className="font-medium text-slate-700">Whitelisted Origin</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* AI Readiness Section */}
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-purple-50 text-purple-600 rounded-lg">
                <Cpu className="w-5 h-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-bold text-slate-900 text-base">
                    AI Academic Support Subsystem Status
                  </h3>
                  {aiStatus ? (
                    <Badge variant={aiStatus.isConfigured ? 'success' : 'warning'} size="sm">
                      {aiStatus.isConfigured
                        ? `Operational (${aiStatus.provider} · ${aiStatus.model})`
                        : `Standby (${aiStatus.provider})`}
                    </Badge>
                  ) : (
                    !loading && (
                      <Badge variant="danger" size="sm">
                        Unavailable
                      </Badge>
                    )
                  )}
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  {aiStatus?.message || 'Course-grounded contextual assistance engine'}
                </p>
              </div>
            </div>
            <Button
              onClick={checkHealth}
              disabled={loading}
              size="sm"
              variant="secondary"
              icon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            >
              Refresh Status
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 pt-2">
            <div className="bg-slate-50 p-3.5 rounded-lg border border-slate-100">
              <span className="text-xs font-semibold text-slate-500 block mb-1">Feature 1</span>
              <span className="text-sm font-medium text-slate-800">Academic Q&A</span>
              <p className="text-[11px] text-slate-400 mt-1">Course syllabus grounding</p>
            </div>
            <div className="bg-slate-50 p-3.5 rounded-lg border border-slate-100">
              <span className="text-xs font-semibold text-slate-500 block mb-1">Feature 2</span>
              <span className="text-sm font-medium text-slate-800">Concept Explanations</span>
              <p className="text-[11px] text-slate-400 mt-1">Definitions & takeaways</p>
            </div>
            <div className="bg-slate-50 p-3.5 rounded-lg border border-slate-100">
              <span className="text-xs font-semibold text-slate-500 block mb-1">Feature 3</span>
              <span className="text-sm font-medium text-slate-800">Content Summaries</span>
              <p className="text-[11px] text-slate-400 mt-1">Module review briefs</p>
            </div>
            <div className="bg-slate-50 p-3.5 rounded-lg border border-slate-100">
              <span className="text-xs font-semibold text-slate-500 block mb-1">Feature 4</span>
              <span className="text-sm font-medium text-slate-800">Practice Quiz Gen</span>
              <p className="text-[11px] text-slate-400 mt-1">Dynamic MCQs with feedback</p>
            </div>
          </div>
          {lastChecked && (
            <p className="text-[11px] text-slate-400 mt-4 text-right">
              Last diagnostics check: {lastChecked}
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
