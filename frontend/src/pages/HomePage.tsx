import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/ui/Button';
import { Card, CardContent } from '../components/ui/Card';
import {
  Sparkles,
  ShieldCheck,
  Briefcase,
  CheckCircle2,
  ArrowRight,
  Activity,
  BookOpen,
  Layers,
} from 'lucide-react';

export const HomePage: React.FC = () => {
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const handleCtaClick = () => {
    if (isAuthenticated && user) {
      if (user.role === 'ADMIN') navigate('/admin/dashboard');
      else if (user.role === 'INSTRUCTOR') navigate('/instructor/dashboard');
      else navigate('/student/dashboard');
    } else {
      navigate('/login');
    }
  };

  return (
    <div className="space-y-16 py-8 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      {/* Hero Section */}
      <section className="text-center max-w-4xl mx-auto pt-6 pb-4">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-100 text-sky-800 text-xs font-semibold mb-6 border border-sky-200">
          <Sparkles className="w-3.5 h-3.5 text-sky-600" />
          <span>Thakral Global Learning • Next-Gen Employability Platform</span>
        </div>

        <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-slate-900 tracking-tight leading-tight sm:leading-tight">
          AI-Powered Learning for Modern{' '}
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-sky-600 to-indigo-600">
            Workplace Success
          </span>
        </h1>

        <p className="mt-6 text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl mx-auto">
          Equipping students and professionals with high-impact vocational competencies,
          workplace communication mastery, and 24/7 course-grounded AI academic tutoring.
        </p>

        <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
          <Button
            size="lg"
            variant="primary"
            icon={<ArrowRight className="w-5 h-5" />}
            onClick={handleCtaClick}
          >
            {isAuthenticated ? 'Open Your Dashboard' : 'Explore Platform & Sign In'}
          </Button>

          <Button
            size="lg"
            variant="outline"
            icon={<Layers className="w-5 h-5 text-sky-600" />}
            onClick={() => navigate('/programmes')}
          >
            Certification Programmes
          </Button>

          <Button
            size="lg"
            variant="outline"
            icon={<BookOpen className="w-5 h-5 text-sky-600" />}
            onClick={() => navigate('/courses')}
          >
            Browse Course Catalogue
          </Button>

          <Button
            size="lg"
            variant="outline"
            icon={<Activity className="w-5 h-5 text-sky-600" />}
            onClick={() => navigate('/diagnostics')}
          >
            System Diagnostics
          </Button>
        </div>
      </section>

      {/* Platform Pillars Grid */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card hoverEffect>
          <CardContent className="space-y-3">
            <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
              <Briefcase className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-slate-900 text-base">Vocational Employability Focus</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Targeted programmes designed in collaboration with corporate leadership—building workplace
              readiness, presentation skills, executive writing, and ethical teamwork.
            </p>
          </CardContent>
        </Card>

        <Card hoverEffect>
          <CardContent className="space-y-3">
            <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-slate-900 text-base">Course-Grounded AI Tutor</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Instant academic question answering, concept deep-dives with workplace scenarios, lesson
              syntheses, and dynamic practice quizzes with prompt injection defense.
            </p>
          </CardContent>
        </Card>

        <Card hoverEffect>
          <CardContent className="space-y-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-slate-900 text-base">Enterprise Security & RBAC</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
              Decoupled architecture with bcrypt password hashing, HttpOnly session cookies, per-user rate
              limits, strict role authorization, and complete assessment isolation.
            </p>
          </CardContent>
        </Card>
      </section>

      {/* User Journey Banner */}
      <section className="bg-slate-900 rounded-3xl p-8 sm:p-12 text-white shadow-xl">
        <div className="max-w-3xl">
          <span className="text-sky-400 font-bold text-xs uppercase tracking-wider block mb-2">
            Seamless Role Experiences
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight mb-4">
            Unified Architecture Tailored to Every Learner and Educator
          </h2>
          <p className="text-slate-300 text-sm leading-relaxed mb-8">
            Experience dedicated portals with customized views for students, instructors, and system administrators.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-800 text-xs">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Student Learning & AI Practice</span>
            </div>
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Trainer Curriculum & Gradebook</span>
            </div>
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-rose-400 shrink-0" />
              <span>Admin Analytics & Governance</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
