import React from 'react';
import { DashboardLayout, DashboardNavItem } from './DashboardLayout';
import {
  LayoutDashboard,
  BookOpenCheck,
  Users,
  Award,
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
  ];

  return (
    <DashboardLayout
      roleLabel="Instructor / Trainer"
      badgeVariant="warning"
      navItems={navItems}
    />
  );
};
