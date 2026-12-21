import { createBrowserRouter, Navigate } from 'react-router';
import { getStoredAuthUser } from '@/features/auth/auth-store';
import { CalendarWorkspace } from '@/features/calendar/CalendarWorkspace';
import { InviteJoinPage } from '@/pages/InviteJoinPage';
import { LoginPage } from '@/pages/LoginPage';
import { OAuthCallbackPage } from '@/pages/OAuthCallbackPage';

function RootGate() {
  return getStoredAuthUser() ? <Navigate to="/calendar" replace /> : <LoginPage />;
}

export const router = createBrowserRouter([
  { path: '/', element: <RootGate /> },
  { path: '/login', element: <LoginPage /> },
  { path: '/calendar', element: <CalendarWorkspace /> },
  { path: '/invite/:code', element: <InviteJoinPage /> },
  { path: '/oauth/callback/:provider', element: <OAuthCallbackPage /> },
]);
