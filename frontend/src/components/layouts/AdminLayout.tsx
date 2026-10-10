import React from 'react';
import { DashboardLayout, DashboardNavItem } from './DashboardLayout';
import {
  LayoutDashboard,
  Layers,
  BookOpen,
  Users,
  LineChart,
} from 'lucide-react';

export const AdminLayout: React.FC = () => {
  const navItems: DashboardNavItem[] = [
    {
      label: 'Admin Overview',
      path: '/admin/dashboard',
      icon: <LayoutDashboard className="w-4 h-4" />,
    },
    {
      label: 'Training Programmes',
      path: '/admin/programmes',
      icon: <Layers className="w-4 h-4" />,
    },
    {
      label: 'Curriculum & Courses',
      path: '/admin/courses',
      icon: <BookOpen className="w-4 h-4" />,
    },
    {
      label: 'User & Role Access',
      path: '/admin/users',
      icon: <Users className="w-4 h-4" />,
    },
    {
      label: 'Platform Reports',
      path: '/admin/reports',
      icon: <LineChart className="w-4 h-4" />,
    },
  ];

  return (
    <DashboardLayout
      roleLabel="Platform Administrator"
      badgeVariant="danger"
      navItems={navItems}
    />
  );
};
