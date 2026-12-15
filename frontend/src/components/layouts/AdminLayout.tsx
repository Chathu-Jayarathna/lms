import React from 'react';
import { DashboardLayout, DashboardNavItem } from './DashboardLayout';
import {
  LayoutDashboard,
  Layers,
  BookOpen,
  Users,
  Building2,
  LineChart,
  Activity,
  Bell,
  User,
  UserCheck,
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
      label: 'Programme Enrollments',
      path: '/admin/enrollments',
      icon: <UserCheck className="w-4 h-4" />,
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
      label: 'Organization & Cohorts',
      path: '/admin/organization',
      icon: <Building2 className="w-4 h-4" />,
    },
    {
      label: 'Platform Reports',
      path: '/admin/reports',
      icon: <LineChart className="w-4 h-4" />,
    },
    {
      label: 'System Health',
      path: '/admin/system',
      icon: <Activity className="w-4 h-4" />,
    },
    {
      label: 'Notifications',
      path: '/admin/notifications',
      icon: <Bell className="w-4 h-4" />,
    },
    {
      label: 'Profile & Security',
      path: '/admin/profile',
      icon: <User className="w-4 h-4" />,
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
