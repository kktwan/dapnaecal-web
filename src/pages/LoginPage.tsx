import { CalendarDays, CheckCircle2, Loader2, Sparkles, Users } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { Button, Input } from '@/core/ui';
import { apiEmailLogin, apiGetOAuthAuthorizeUrl, apiSocialLogin } from '@/features/api/client';
import type { AuthProvider } from '@/features/auth/AuthModal';
import { setStoredAuthSession } from '@/features/auth/auth-store';

const PROVIDER_META: Record<
  Exclude<AuthProvider, 'LOCAL'>,
  { name: string; email: string; avatarColor: string }
> = {
  KAKAO: { name: '김민수', email: 'minsu@kakao.com', avatarColor: '#FEE500' },
  NAVER: { name: '김민수', email: 'minsu@naver.com', avatarColor: '#03C75A' },
  GOOGLE: { name: 'Minsu Kim', email: 'minsu.kim@gmail.com', avatarColor: '#4285F4' },
};

export function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 브라우저 뒤로가기(bfcache 복원) 시 로딩 스피너 멈춤 방지
  useEffect(() => {
    const resetLoading = () => setLoading(false);
    window.addEventListener('pageshow', resetLoading);
    return () => window.removeEventListener('pageshow', resetLoading);
  }, []);

  const handleSocial = async (provider: Exclude<AuthProvider, 'LOCAL'>) => {
    setLoading(true);
    setError(null);
    if (provider === 'KAKAO' || provider === 'GOOGLE') {
      try {
        const authorizeUrl = await apiGetOAuthAuthorizeUrl(
          provider === 'KAKAO' ? 'kakao' : 'google',
        );
        window.location.href = authorizeUrl;
        return;
      } catch {
        setError(`${provider === 'KAKAO' ? '카카오' : 'Google'} OAuth 설정을 확인해 주세요.`);
        setLoading(false);
        return;
      }
    }

    const meta = PROVIDER_META[provider];
    try {
      const data = await apiSocialLogin(provider, meta.email, meta.name);
      setStoredAuthSession(
        {
          name: data.user.name,
          email: data.user.email,
          provider,
          avatarColor: meta.avatarColor,
        },
        data.accessToken,
      );
      void navigate('/calendar');
    } catch {
      setStoredAuthSession({ ...meta, provider }, null);
      void navigate('/calendar');
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const data = await apiEmailLogin(email.trim(), password);
      setStoredAuthSession(
        {
          name: data.user.name,
          email: data.user.email,
          provider: 'LOCAL',
          avatarColor: '#3B82F6',
        },
        data.accessToken,
      );
      void navigate('/calendar');
    } catch {
      setError('이메일 또는 비밀번호를 확인해 주세요.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="h-[100dvh] overflow-hidden bg-[#F2F3F6] dark:bg-[#0B0D11] flex items-center justify-center p-3 sm:p-4 lg:p-8">
      <div className="grid w-full max-w-[960px] overflow-hidden rounded-2xl sm:rounded-3xl border border-border/80 bg-card shadow-xl lg:grid-cols-[1.1fr_1fr]">
        <div className="hidden lg:flex flex-col justify-between bg-[#14171F] p-10 text-white">
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-xl bg-white text-[#14171F]">
              <CalendarDays className="size-4" />
            </div>
            <span className="text-base font-bold tracking-tight">답내캘</span>
            <span className="rounded-md bg-violet-500/25 px-2 py-0.5 text-[10px] font-semibold text-violet-300">
              AI
            </span>
          </div>

          <div className="space-y-5">
            <h1 className="text-3xl font-bold leading-tight tracking-tight">
              답답해서 내가 만든
              <br />
              가장 편한 AI 캘린더
            </h1>
            <p className="text-sm leading-relaxed text-white/65">
              채팅하듯 말하면 AI가 일정을 등록해 주고,
              <br />
              개인 일정부터 커플·팀 공유 캘린더까지 실시간 동기화됩니다.
            </p>

            <div className="space-y-2.5 pt-2 text-xs text-white/80">
              <p className="flex items-center gap-2">
                <Sparkles className="size-4 text-violet-400" />
                실제 Gemini AI 채팅으로 일정 등록 · 브리핑 · 빈 시간 조회
              </p>
              <p className="flex items-center gap-2">
                <Users className="size-4 text-rose-400" />
                초대 링크 하나로 커플·가족·팀 공유 캘린더 동기화
              </p>
              <p className="flex items-center gap-2">
                <CheckCircle2 className="size-4 text-emerald-400" />
                장소 검색 지도 연동 &amp; 할 일(Todo) 통합 관리
              </p>
            </div>
          </div>

          <p className="text-[11px] text-white/40">© 2026 Dapnaecal. All rights reserved.</p>
        </div>

        <div className="flex flex-col justify-center p-5 sm:p-10 space-y-4 sm:space-y-6">
          <div className="space-y-1">
            <div className="flex lg:hidden items-center gap-2 pb-1">
              <div className="flex size-7 items-center justify-center rounded-lg bg-foreground text-background">
                <CalendarDays className="size-3.5" />
              </div>
              <span className="text-sm font-bold tracking-tight">답내캘</span>
              <span className="rounded-md bg-violet-500/12 px-1.5 py-0.5 text-[10px] font-semibold text-violet-600 dark:text-violet-400">
                AI
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight">로그인</h2>
            <p className="text-[11px] sm:text-xs text-muted-foreground">
              로그인하면 모든 일정과 할 일이 서버 DB에 안전하게 저장됩니다.
            </p>
          </div>

          <div className="space-y-2 sm:space-y-2.5">
            <button
              type="button"
              disabled={loading}
              onClick={() => void handleSocial('KAKAO')}
              className="flex h-10 sm:h-11 w-full items-center justify-center gap-2.5 rounded-xl bg-[#FEE500] px-4 text-[13px] font-semibold text-[#191919] transition hover:brightness-95 disabled:opacity-60"
            >
              <svg viewBox="0 0 24 24" className="size-4 fill-current">
                <path d="M12 3C6.48 3 2 6.58 2 11c0 2.83 1.87 5.32 4.68 6.74-.2.74-.74 2.68-.85 3.1-.13.52.19.51.4.37.16-.11 2.6-1.76 3.65-2.48.69.1 1.4.15 2.12.15 5.52 0 10-3.58 10-8s-4.48-8-10-8z" />
              </svg>
              카카오로 계속하기
            </button>

            <button
              type="button"
              disabled
              className="flex h-10 sm:h-11 w-full cursor-not-allowed items-center justify-center gap-2.5 rounded-xl bg-[#03C75A]/45 px-4 text-[13px] font-semibold text-white/90"
            >
              <svg viewBox="0 0 24 24" className="size-3.5 fill-current opacity-80">
                <path d="M16.273 12.845 7.376 0H0v24h7.727V11.155L16.624 24H24V0h-7.727v12.845z" />
              </svg>
              <span>네이버로 계속하기</span>
              <span className="rounded bg-black/15 px-1.5 py-0.5 text-[10px] font-medium">
                준비중
              </span>
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={() => void handleSocial('GOOGLE')}
              className="flex h-10 sm:h-11 w-full items-center justify-center gap-2.5 rounded-xl border border-border bg-white px-4 text-[13px] font-semibold text-neutral-800 transition hover:bg-neutral-50 disabled:opacity-60"
            >
              <svg viewBox="0 0 24 24" className="size-4">
                <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
                <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
                <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
              </svg>
              Google로 계속하기
            </button>
          </div>

          <div className="relative flex items-center">
            <div className="flex-1 border-t border-border" />
            <span className="px-3 text-[11px] text-muted-foreground">또는 이메일</span>
            <div className="flex-1 border-t border-border" />
          </div>

          <form onSubmit={(e) => void handleEmailSubmit(e)} className="space-y-2.5 sm:space-y-3">
            <Input
              type="email"
              required
              placeholder="이메일 주소"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-9 sm:h-10 text-xs sm:text-sm"
            />
            <Input
              type="password"
              required
              placeholder="비밀번호"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-9 sm:h-10 text-xs sm:text-sm"
            />
            {error && <p className="text-xs text-destructive">{error}</p>}
            <Button type="submit" disabled={loading} className="w-full h-9 sm:h-10 text-xs sm:text-sm">
              {loading ? <Loader2 className="size-4 animate-spin" /> : '이메일로 로그인 / 시작하기'}
            </Button>
          </form>

          <button
            type="button"
            onClick={() => void navigate('/calendar')}
            className="text-center text-xs text-muted-foreground hover:text-foreground underline-offset-4 hover:underline"
          >
            로그인 없이 먼저 둘러보기 →
          </button>
        </div>
      </div>
    </div>
  );
}
