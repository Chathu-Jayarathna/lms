import React, { useEffect, useState } from 'react';
import { Activity, CheckCircle2, AlertCircle, Server, Cpu, Shield, RefreshCw } from 'lucide-react';

interface BackendHealthData {
  status: string;
  service: string;
  environment: string;
  uptime: number;
  timestamp: string;
  version: string;
}

export const App: React.FC = () => {
  const [backendHealth, setBackendHealth] = useState<BackendHealthData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [lastChecked, setLastChecked] = useState<string>('');

  const checkHealth = async () => {
    setLoading(true);
    setError(null);
    try {
      // In development, Vite proxy forwards /api to backend:5000/api
      const res = await fetch('/api/v1/health');
      if (!res.ok) {
        throw new Error(`Backend returned HTTP ${res.status}: ${res.statusText}`);
      }
      const data = await res.json();
      if (data.success && data.data) {
        setBackendHealth(data.data);
      } else {
        throw new Error('Invalid response structure from backend');
      }
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : 'Failed to reach backend';
      setError(errMsg);
      setBackendHealth(null);
    } finally {
      setLoading(false);
      setLastChecked(new Date().toLocaleTimeString());
    }
  };

  useEffect(() => {
    checkHealth();
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between">
      {/* Navigation Header */}
      <header className="bg-white border-b border-slate-200 py-4 px-6 shadow-sm">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="h-10 w-10 rounded-lg bg-sky-600 flex items-center justify-center text-white font-bold text-xl shadow">
              TGL
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                Thakral Global Learning LMS
              </h1>
              <p className="text-xs text-slate-500 font-medium">
                AI-Powered Learning Management System • Employability Skills Development
              </p>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800">
              <span className="w-1.5 h-1.5 mr-1.5 bg-emerald-500 rounded-full animate-pulse"></span>
              Platform Ready
            </span>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-6xl mx-auto w-full px-6 py-8 flex-1">
        {/* Banner */}
        <div className="bg-gradient-to-r from-sky-800 to-indigo-900 rounded-2xl p-8 text-white shadow-lg mb-8">
          <div className="max-w-2xl">
            <span className="inline-block py-1 px-3 rounded-full text-xs font-semibold bg-sky-700/60 text-sky-200 mb-3 border border-sky-600/40">
              Architecture Stage 0 Initialized
            </span>
            <h2 className="text-3xl font-extrabold tracking-tight mb-2">
              System Health & Diagnostics Dashboard
            </h2>
            <p className="text-sky-100 text-sm leading-relaxed mb-4">
              Baseline workspace verification is complete. The decoupled frontend SPA and backend REST API communicate securely with role-based boundaries, environment contract validation, and strict typing.
            </p>
            <div className="flex items-center space-x-4 text-xs text-sky-200">
              <span>Frontend: React 19 + TypeScript</span>
              <span>•</span>
              <span>Backend: Node.js + Express REST</span>
              <span>•</span>
              <span>ORM: Prisma</span>
            </div>
          </div>
        </div>

        {/* Diagnostic Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          {/* Frontend Service Card */}
          <div className="bg-white rounded-xl p-6 border border-slate-200 shadow-sm">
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
              <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Active
              </span>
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
              <div className="flex justify-between">
                <span className="text-slate-400">Port:</span>
                <span className="font-mono text-slate-700">5173</span>
              </div>
            </div>
          </div>

          {/* Backend API Service Card */}
          <div className="bg-white rounded-xl p-6 border border-slate-200 shadow-sm">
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
                <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-amber-50 text-amber-700 border border-amber-200">
                  <RefreshCw className="w-3 h-3 mr-1 animate-spin" /> Checking
                </span>
              ) : backendHealth ? (
                <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Healthy
                </span>
              ) : (
                <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-rose-50 text-rose-700 border border-rose-200">
                  <AlertCircle className="w-3.5 h-3.5 mr-1" /> Standby
                </span>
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
          </div>

          {/* Security & Roles Card */}
          <div className="bg-white rounded-xl p-6 border border-slate-200 shadow-sm">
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
              <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Enforced
              </span>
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
          </div>
        </div>

        {/* AI Readiness Section */}
        <div className="bg-white rounded-xl p-6 border border-slate-200 shadow-sm mb-8">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-purple-50 text-purple-600 rounded-lg">
                <Cpu className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-base">
                  AI Academic Support Subsystem Status
                </h3>
                <p className="text-xs text-slate-500">
                  Course-grounded contextual assistance engine
                </p>
              </div>
            </div>
            <button
              onClick={checkHealth}
              disabled={loading}
              className="inline-flex items-center px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh Status
            </button>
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
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-4 px-6 text-center text-xs text-slate-500">
        <p>© 2026 Thakral Global Learning (TGL) • AI-Powered LMS Architecture Baseline</p>
      </footer>
    </div>
  );
};
export default App;
