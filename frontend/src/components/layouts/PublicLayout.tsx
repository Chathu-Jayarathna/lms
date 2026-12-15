import React, { useState } from 'react';
import { Link, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../ui/Button';
import { Menu, X, LogIn, UserPlus, LogOut, LayoutDashboard, ShieldCheck, Activity, BookOpen, Layers } from 'lucide-react';

export const PublicLayout: React.FC = () => {
  const { user, isAuthenticated, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();

  const getDashboardPath = () => {
    if (!user) return '/login';
    switch (user.role) {
      case 'ADMIN':
        return '/admin/dashboard';
      case 'INSTRUCTOR':
        return '/instructor/dashboard';
      case 'STUDENT':
      default:
        return '/student/dashboard';
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between">
      {/* Top Navigation Bar */}
      <header className="bg-white/95 backdrop-blur-sm border-b border-slate-200 sticky top-0 z-40 shadow-sm">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:bg-sky-700 focus:text-white focus:rounded-lg focus:text-xs focus:font-semibold"
        >
          Skip to main content
        </a>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Logo and Brand */}
            <div className="flex items-center gap-6">
              <Link to="/" className="flex items-center gap-3 group">
                <div className="h-10 w-10 rounded-xl bg-sky-600 flex items-center justify-center text-white font-extrabold text-lg shadow-sm group-hover:bg-sky-700 transition-colors">
                  TGL
                </div>
                <div>
                  <span className="text-base font-bold text-slate-900 tracking-tight block leading-tight">
                    Thakral Global Learning
                  </span>
                  <span className="text-[11px] font-medium text-slate-500 block">
                    AI-Powered Employability LMS
                  </span>
                </div>
              </Link>

              {/* Desktop Nav Links */}
              <nav className="hidden md:flex items-center gap-1 pl-4" aria-label="Main Navigation">
                <Link
                  to="/"
                  className="px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:text-sky-600 hover:bg-slate-50 transition-colors"
                >
                  Home
                </Link>
                <Link
                  to="/programmes"
                  className="px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:text-sky-600 hover:bg-slate-50 transition-colors flex items-center gap-1.5"
                >
                  <Layers className="w-3.5 h-3.5 text-sky-600" />
                  Programmes
                </Link>
                <Link
                  to="/courses"
                  className="px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:text-sky-600 hover:bg-slate-50 transition-colors flex items-center gap-1.5"
                >
                  <BookOpen className="w-3.5 h-3.5 text-sky-600" />
                  Browse Courses
                </Link>
                <Link
                  to="/diagnostics"
                  className="px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:text-sky-600 hover:bg-slate-50 transition-colors flex items-center gap-1.5"
                >
                  <Activity className="w-3.5 h-3.5 text-sky-500" />
                  System Diagnostics
                </Link>
                <Link
                  to="/verify"
                  className="px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 hover:text-sky-600 hover:bg-slate-50 transition-colors flex items-center gap-1.5"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  Verify Credential
                </Link>
              </nav>
            </div>

            {/* Desktop Auth Controls */}
            <div className="hidden md:flex items-center gap-3">
              {isAuthenticated && user ? (
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <p className="text-xs font-bold text-slate-900 leading-none">{user.name}</p>
                    <span className="text-[10px] font-medium text-sky-600 uppercase tracking-wider">
                      {user.role}
                    </span>
                  </div>
                  <Button
                    variant="primary"
                    size="sm"
                    icon={<LayoutDashboard className="w-4 h-4" />}
                    onClick={() => navigate(getDashboardPath())}
                  >
                    Go to Dashboard
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    icon={<LogOut className="w-4 h-4" />}
                    onClick={handleLogout}
                  >
                    Sign Out
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={<LogIn className="w-4 h-4" />}
                    onClick={() => navigate('/login')}
                  >
                    Sign In
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    icon={<UserPlus className="w-4 h-4" />}
                    onClick={() => navigate('/register')}
                  >
                    Get Started
                  </Button>
                </div>
              )}
            </div>

            {/* Mobile Hamburger Button */}
            <div className="flex md:hidden items-center">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                aria-expanded={mobileMenuOpen}
                aria-label="Toggle navigation menu"
                className="p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
              >
                {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Nav Menu Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-b border-slate-200 bg-white px-4 pt-2 pb-4 space-y-2">
            <Link
              to="/"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Home
            </Link>
            <Link
              to="/programmes"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2"
            >
              <Layers className="w-4 h-4 text-sky-600" />
              Programmes
            </Link>
            <Link
              to="/courses"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2"
            >
              <BookOpen className="w-4 h-4 text-sky-600" />
              Browse Courses
            </Link>
            <Link
              to="/diagnostics"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2"
            >
              <Activity className="w-4 h-4 text-sky-500" />
              System Diagnostics
            </Link>
            <Link
              to="/verify"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2"
            >
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              Verify Credential
            </Link>

            <div className="pt-3 border-t border-slate-100 flex flex-col gap-2">
              {isAuthenticated && user ? (
                <>
                  <div className="px-3 py-1">
                    <p className="text-xs font-bold text-slate-900">{user.name}</p>
                    <p className="text-[11px] text-slate-500 capitalize">{user.role} Account</p>
                  </div>
                  <Button
                    variant="primary"
                    size="sm"
                    fullWidth
                    icon={<LayoutDashboard className="w-4 h-4" />}
                    onClick={() => {
                      setMobileMenuOpen(false);
                      navigate(getDashboardPath());
                    }}
                  >
                    Go to Dashboard
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    fullWidth
                    icon={<LogOut className="w-4 h-4" />}
                    onClick={() => {
                      setMobileMenuOpen(false);
                      handleLogout();
                    }}
                  >
                    Sign Out
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    fullWidth
                    icon={<LogIn className="w-4 h-4" />}
                    onClick={() => {
                      setMobileMenuOpen(false);
                      navigate('/login');
                    }}
                  >
                    Sign In
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    fullWidth
                    icon={<UserPlus className="w-4 h-4" />}
                    onClick={() => {
                      setMobileMenuOpen(false);
                      navigate('/register');
                    }}
                  >
                    Get Started
                  </Button>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Main Content Area */}
      <main id="main-content" className="flex-1 w-full">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-8 px-4 sm:px-6 lg:px-8 mt-12 text-slate-600">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-3">
            <div className="h-6 w-6 rounded-md bg-sky-600 flex items-center justify-center text-white font-bold text-xs">
              TGL
            </div>
            <span>© 2026 Thakral Global Learning (TGL) • Employability Skills Development LMS</span>
          </div>

          <div className="flex items-center gap-4 text-slate-500">
            <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
              <ShieldCheck className="w-3.5 h-3.5" />
              RBAC & Session Secured
            </span>
            <span>•</span>
            <Link to="/diagnostics" className="hover:text-sky-600 transition-colors">
              Health Diagnostics
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};
