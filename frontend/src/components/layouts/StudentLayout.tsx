import React from 'react';
import { DashboardLayout, DashboardNavItem } from './DashboardLayout';
import {
  BookOpen,
  GraduationCap,
  Sparkles,
  BarChart3,
  LayoutDashboard,
  Bell,
  User,
} from 'lucide-react';

export const StudentLayout: React.FC = () => {
  const navItems: DashboardNavItem[] = [
    {
      label: 'Student Dashboard',
      path: '/student/dashboard',
      icon: <LayoutDashboard className="w-4 h-4" />,
    },
    {
      label: 'Course Catalogue',
      path: '/student/courses',
      icon: <BookOpen className="w-4 h-4" />,
    },
    {
      label: 'My Enrolled Courses',
      path: '/student/my-courses',
      icon: <GraduationCap className="w-4 h-4" />,
    },
    {
      label: 'AI Learning Assistant',
      path: '/student/ai',
      icon: <Sparkles className="w-4 h-4 text-purple-400" />,
      badge: 'AI',
    },
    {
      label: 'Employability Progress',
      path: '/student/progress',
      icon: <BarChart3 className="w-4 h-4" />,
    },
    {
      label: 'Notifications',
      path: '/student/notifications',
      icon: <Bell className="w-4 h-4" />,
    },
    {
      label: 'Profile & Account',
      path: '/student/profile',
      icon: <User className="w-4 h-4" />,
    },
  ];

  return (
    <DashboardLayout
      roleLabel="Student Learner"
      badgeVariant="info"
      navItems={navItems}
    />
  );
};
