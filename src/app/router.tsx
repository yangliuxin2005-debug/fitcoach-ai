import { lazy } from 'react';
import { createBrowserRouter } from 'react-router-dom';
import { AppShell } from './layout/AppShell';

const DashboardPage = lazy(() => import('@/pages/dashboard/DashboardPage'));
const ProfilePage = lazy(() => import('@/pages/profile/ProfilePage'));
const TrainingPlanPage = lazy(() => import('@/pages/training/TrainingPlanPage'));
const WorkoutDayPage = lazy(() => import('@/pages/training/WorkoutDayPage'));
const NutritionPage = lazy(() => import('@/pages/nutrition/NutritionPage'));
const ProgressPage = lazy(() => import('@/pages/progress/ProgressPage'));
const CoachPage = lazy(() => import('@/pages/coach/CoachPage'));
const NotFoundPage = lazy(() => import('@/pages/not-found/NotFoundPage'));

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppShell />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: 'profile', element: <ProfilePage /> },
      { path: 'training', element: <TrainingPlanPage /> },
      { path: 'training/day/:dayIndex', element: <WorkoutDayPage /> },
      { path: 'nutrition', element: <NutritionPage /> },
      { path: 'progress', element: <ProgressPage /> },
      { path: 'coach', element: <CoachPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
