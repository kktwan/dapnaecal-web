import { Loader2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { apiExchangeOAuthCode } from '@/features/api/client';
import { setStoredAuthSession } from '@/features/auth/auth-store';

export function OAuthCallbackPage() {
  const { provider } = useParams<{ provider: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const calledRef = useRef(false);

  useEffect(() => {
    if (calledRef.current) return;
    calledRef.current = true;

    const code = searchParams.get('code');
    const oauthError = searchParams.get('error');

    if (oauthError || !code || (provider !== 'kakao' && provider !== 'google')) {
      setError('소셜 로그인이 취소되었거나 인가 코드가 올바르지 않습니다.');
      return;
    }

    void (async () => {
      try {
        const data = await apiExchangeOAuthCode(provider, code);
        setStoredAuthSession(
          {
            name: data.user.name,
            email: data.user.email,
            provider: provider === 'kakao' ? 'KAKAO' : 'GOOGLE',
            avatarColor: provider === 'kakao' ? '#FEE500' : '#4285F4',
            avatarUrl: data.user.avatarUrl ?? undefined,
          },
          data.accessToken,
        );
        void navigate('/calendar', { replace: true });
      } catch {
        setError('로그인 토큰 교환에 실패했습니다. 다시 시도해 주세요.');
      }
    })();
  }, [provider, searchParams, navigate]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F2F3F6] dark:bg-[#0B0D11] p-4">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-8 text-center shadow-lg space-y-4">
        {error ? (
          <>
            <p className="text-sm font-semibold text-destructive">{error}</p>
            <button
              type="button"
              onClick={() => void navigate('/login', { replace: true })}
              className="rounded-xl bg-foreground px-4 py-2 text-xs font-semibold text-background"
            >
              로그인 페이지로 돌아가기
            </button>
          </>
        ) : (
          <>
            <Loader2 className="mx-auto size-8 animate-spin text-violet-500" />
            <p className="text-sm font-semibold">
              {provider === 'kakao' ? '카카오' : 'Google'} 계정으로 로그인 중...
            </p>
            <p className="text-xs text-muted-foreground">잠시만 기다려 주세요.</p>
          </>
        )}
      </div>
    </div>
  );
}
