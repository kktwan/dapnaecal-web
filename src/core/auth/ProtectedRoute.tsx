import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from './auth-context';

type Props = {
  /** 감쌀 화면. 없으면 하위 라우트(<Outlet />)를 그린다 */
  children?: ReactNode;
  /** 로그인 화면 경로 (기본: '/login') */
  redirectTo?: string;
};

/** 로그인 후 돌아올 위치를 넘기는 state 모양 */
export type FromState = { from?: { pathname: string; search?: string; hash?: string } };

/**
 * 로그인해야 들어갈 수 있는 라우트를 감싼다.
 * 미로그인 시 redirectTo 로 이동하며 원래 경로를 state.from 에 보관한다.
 */
export function ProtectedRoute({ children, redirectTo = '/login' }: Props) {
  const { isAuthenticated } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    const state: FromState = {
      from: { pathname: location.pathname, search: location.search, hash: location.hash },
    };
    return <Navigate to={redirectTo} replace state={state} />;
  }
  return children ?? <Outlet />;
}
