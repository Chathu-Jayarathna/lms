import React from 'react';
import { DashboardLayout, DashboardNavItem } from './DashboardLayout';
import {
  LayoutDashboard,
  BookOpenCheck,
  Users,
  Award,
  Bell,
  User,
} from 'lucide-react';

export const InstructorLayout: React.FC = () => {
  const navItems: DashboardNavItem[] = [
    {
      label: 'Instructor Dashboard',
      path: '/instructor/dashboard',
      icon: <LayoutDashboard className="w-4 h-4" />,
    },
    {
      label: 'Assigned Courses',
      path: '/instructor/courses',
      icon: <BookOpenCheck className="w-4 h-4" />,
    },
    {
      label: 'Student Gradebook',
      path: '/instructor/progress',
      icon: <Users className="w-4 h-4" />,
    },
    {
      label: 'Assessments & Quizzes',
      path: '/instructor/assessments',
      icon: <Award className="w-4 h-4" />,
    },
    {
      label: 'Notifications',
      path: '/instructor/notifications',
      icon: <Bell className="w-4 h-4" />,
    },
    {
      label: 'Profile & Security',
      path: '/instructor/profile',
      icon: <User className="w-4 h-4" />,
    },
  ];

  return (
    <DashboardLayout
      roleLabel="Instructor / Trainer"
      badgeVariant="warning"
      navItems={navItems}
    />
  );
};
