import React from 'react';
import { DashboardLayout, DashboardNavGroup, DashboardNavItem } from './DashboardLayout';
import { AiTutorProvider } from '../../context/AiTutorContext';
import { FloatingAiTutor } from '../ai/FloatingAiTutor';
import {
  BookOpen,
  Layers,
  GraduationCap,
  Sparkles,
  BarChart3,
  LayoutDashboard,
  Bell,
  User,
} from 'lucide-react';

export const StudentLayout: React.FC = () => {
  const navGroups: DashboardNavGroup[] = [
    {
      title: 'Learning & Courses',
      items: [
        {
          label: 'Dashboard',
          path: '/student/dashboard',
          icon: <LayoutDashboard className="w-4 h-4" />,
        },
        {
          label: 'My Programmes',
          path: '/student/programmes',
          icon: <Layers className="w-4 h-4" />,
        },
        {
          label: 'My Enrolled Courses',
          path: '/student/my-courses',
          icon: <GraduationCap className="w-4 h-4" />,
        },
        {
          label: 'Course Catalogue',
          path: '/student/courses',
          icon: <BookOpen className="w-4 h-4" />,
        },
      ],
    },
    {
      title: 'Progress & Support',
      items: [
        {
          label: 'Grades & Progress',
          path: '/student/progress',
          icon: <BarChart3 className="w-4 h-4" />,
        },
        {
          label: 'AI Tutor',
          path: '/student/ai',
          icon: <Sparkles className="w-4 h-4 text-purple-400" />,
          badge: 'AI',
        },
        {
          label: 'Notifications',
          path: '/student/notifications',
          icon: <Bell className="w-4 h-4" />,
        },
        {
          label: 'Profile & Settings',
          path: '/student/profile',
          icon: <User className="w-4 h-4" />,
        },
      ],
    },
  ];

  const navItems: DashboardNavItem[] = navGroups.flatMap((g) => g.items);

  return (
    <AiTutorProvider>
      <DashboardLayout
        roleLabel="Student Learner"
        badgeVariant="info"
        navItems={navItems}
        navGroups={navGroups}
      />
      <FloatingAiTutor />
    </AiTutorProvider>
  );
};
