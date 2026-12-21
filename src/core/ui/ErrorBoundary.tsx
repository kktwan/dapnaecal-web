import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RefreshCw, RotateCcw } from 'lucide-react';
import { Button } from './button';
import { ErrorFallback } from './ErrorFallback';

type FallbackProps = { error: Error; reset: () => void };

type Props = {
  children: ReactNode;
  /** 에러 화면을 바꾸고 싶을 때 */
  fallback?: (props: FallbackProps) => ReactNode;
  /** 로깅(Sentry 등) 연결 지점 */
  onError?: (error: Error, info: ErrorInfo) => void;
};

type State = { error: Error | null };

/**
 * 렌더링 중 예외로 흰 화면이 되는 것을 막는다.
 * 라우트 안의 에러는 router 의 errorElement(RouteErrorPage)가 먼저 받고,
 * 이 컴포넌트는 그 바깥(Provider 등)의 에러를 받는 마지막 안전망이다.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    this.props.onError?.(error, info);
    if (import.meta.env?.DEV) console.error('[ErrorBoundary]', error, info.componentStack);
  }

  reset = () => this.setState({ error: null });

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    if (this.props.fallback) return this.props.fallback({ error, reset: this.reset });

    return (
      <ErrorFallback
        fullScreen
        title="화면을 표시하는 중 오류가 발생했습니다"
        description="잠시 후 다시 시도하거나 새로고침해 주세요."
        detail={error.message}
        actions={
          <>
            <Button onClick={this.reset}>
              <RotateCcw aria-hidden />
              다시 시도
            </Button>
            <Button variant="outline" onClick={() => window.location.reload()}>
              <RefreshCw aria-hidden />
              새로고침
            </Button>
          </>
        }
      />
    );
  }
}
