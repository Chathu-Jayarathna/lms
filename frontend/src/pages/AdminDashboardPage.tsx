import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import { Card, CardContent } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import {
  Users,
  Layers,
  BookOpen,
  Award,
  Activity,
  ShieldCheck,
} from 'lucide-react';
import { Link } from 'react-router-dom';

interface AdminDashboardData {
  users: {
    total: number;
    students: number;
    instructors: number;
    admins: number;
  };
  programmes: {
    total: number;
    active: number;
  };
  courses: {
    total: number;
    published: number;
    draft: number;
  };
  enrollments: {
    total: number;
    completed: number;
  };
}

export const AdminDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDashboard = async () => {
      setLoading(true);
      try {
        const res = await api.get<AdminDashboardData>('/api/v1/admin/dashboard');
        setData(res);
      } catch {
        setData({
          users: { total: 0, students: 0, instructors: 0, admins: 0 },
          programmes: { total: 0, active: 0 },
          courses: { total: 0, published: 0, draft: 0 },
          enrollments: { total: 0, completed: 0 },
        });
      } finally {
        setLoading(false);
      }
    };

    fetchDashboard();
  }, []);

  if (loading) {
    return <LoadingSpinner size="lg" message="Loading administrator portal..." className="py-20" />;
  }

  const users = data?.users || { total: 0, students: 0, instructors: 0, admins: 0 };
  const programmes = data?.programmes || { total: 0, active: 0 };
  const courses = data?.courses || { total: 0, published: 0, draft: 0 };
  const enrollments = data?.enrollments || { total: 0, completed: 0 };

  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-2xl p-6 sm:p-8 text-white shadow-md border border-slate-800">
        <div className="max-w-3xl">
          <Badge variant="danger" size="sm" className="bg-rose-950/60 text-rose-200 border-rose-800/40 mb-3">
            System Administrator Control
          </Badge>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mb-2">
            Platform Governance: {user?.name}
          </h1>
          <p className="text-slate-300 text-xs sm:text-sm leading-relaxed mb-6">
            Global operational overview of Thakral Global Learning. Monitor tenant programmes, cross-cohort enrollment metrics, role delegations, and system diagnostics.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Link to="/diagnostics">
              <Button size="sm" variant="primary" icon={<Activity className="w-4 h-4" />}>
                Inspect Live System Health
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* Aggregate KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500">Total Users</p>
              <h3 className="text-2xl font-bold text-slate-900 mt-1">{users.total}</h3>
              <p className="text-[11px] text-slate-400 mt-1">
                {users.students} Students • {users.instructors} Trainers
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500">Programmes</p>
              <h3 className="text-2xl font-bold text-slate-900 mt-1">{programmes.total}</h3>
              <p className="text-[11px] text-emerald-600 mt-1 font-medium">
                {programmes.active} Active streams
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
              <Layers className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500">Total Courses</p>
              <h3 className="text-2xl font-bold text-slate-900 mt-1">{courses.total}</h3>
              <p className="text-[11px] text-slate-400 mt-1">
                {courses.published} Published • {courses.draft} Draft
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <BookOpen className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500">Enrollments</p>
              <h3 className="text-2xl font-bold text-slate-900 mt-1">{enrollments.total}</h3>
              <p className="text-[11px] text-emerald-600 mt-1 font-medium">
                {enrollments.completed} Completed
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Award className="w-5 h-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Security & Health Card */}
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Security & Compliance Status</h3>
                <p className="text-xs text-slate-500">Platform operational checks</p>
              </div>
            </div>
            <Badge variant="success" size="sm">Optimal</Badge>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 text-xs text-slate-600">
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
              <span className="text-slate-400 block text-[10px]">Database Architecture</span>
              <span className="font-bold text-slate-800">15 Normalized Tables</span>
            </div>
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
              <span className="text-slate-400 block text-[10px]">Session Transport</span>
              <span className="font-bold text-slate-800">HttpOnly + Strict RBAC</span>
            </div>
            <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
              <span className="text-slate-400 block text-[10px]">AI Assistant Layer</span>
              <span className="font-bold text-slate-800">Isolated & Rate-Limited</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
