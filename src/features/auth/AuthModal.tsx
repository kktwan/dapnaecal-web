import { CalendarDays, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Button, Input } from '@/core/ui';

export type AuthProvider = 'KAKAO' | 'NAVER' | 'GOOGLE' | 'LOCAL';

export interface AuthUser {
  name: string;
  email: string;
  provider: AuthProvider;
  avatarColor: string;
  avatarUrl?: string;
}

const PROVIDER_META: Record<Exclude<AuthProvider, 'LOCAL'>, { name: string; email: string; avatarColor: string }> = {
  KAKAO: { name: '김민수', email: 'minsu@kakao.com', avatarColor: '#FEE500' },
  NAVER: { name: '김민수', email: 'minsu@naver.com', avatarColor: '#03C75A' },
  GOOGLE: { name: 'Minsu Kim', email: 'minsu.kim@gmail.com', avatarColor: '#4285F4' },
};

export function AuthModal({
  onClose,
  onLogin,
}: {
  onClose: () => void;
  onLogin: (user: AuthUser) => void;
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleSocialLogin = (provider: Exclude<AuthProvider, 'LOCAL'>) => {
    const meta = PROVIDER_META[provider];
    onLogin({
      name: meta.name,
      email: meta.email,
      provider,
      avatarColor: meta.avatarColor,
    });
    onClose();
  };

  const handleEmailLogin = (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    onLogin({
      name: email.split('@')[0],
      email: email.trim(),
      provider: 'LOCAL',
      avatarColor: '#3182F6',
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[390px] rounded-2xl border border-border bg-card p-6 shadow-2xl space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-xl bg-foreground text-background">
              <CalendarDays className="size-4" />
            </div>
            <div>
              <h2 className="text-base font-bold tracking-tight">답내캘 시작하기</h2>
              <p className="text-xs text-muted-foreground">소셜 계정으로 3초 만에 동기화하세요</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* 소셜 로그인 버튼 3종 */}
        <div className="space-y-2.5">
          {/* 카카오 */}
          <button
            type="button"
            onClick={() => handleSocialLogin('KAKAO')}
            className="flex h-11 w-full items-center justify-center gap-2.5 rounded-xl bg-[#FEE500] px-4 text-[13px] font-semibold text-[#191919] transition hover:brightness-95"
          >
            <svg viewBox="0 0 24 24" className="size-4 fill-current">
              <path d="M12 3C6.48 3 2 6.58 2 11c0 2.83 1.87 5.32 4.68 6.74-.2.74-.74 2.68-.85 3.1-.13.52.19.51.4.37.16-.11 2.6-1.76 3.65-2.48.69.1 1.4.15 2.12.15 5.52 0 10-3.58 10-8s-4.48-8-10-8z" />
            </svg>
            카카오로 계속하기
          </button>

          {/* 네이버 */}
          <button
            type="button"
            onClick={() => handleSocialLogin('NAVER')}
            className="flex h-11 w-full items-center justify-center gap-2.5 rounded-xl bg-[#03C75A] px-4 text-[13px] font-semibold text-white transition hover:brightness-95"
          >
            <svg viewBox="0 0 24 24" className="size-3.5 fill-current">
              <path d="M16.273 12.845 7.376 0H0v24h7.727V11.155L16.624 24H24V0h-7.727v12.845z" />
            </svg>
            네이버로 계속하기
          </button>

          {/* 구글 */}
          <button
            type="button"
            onClick={() => handleSocialLogin('GOOGLE')}
            className="flex h-11 w-full items-center justify-center gap-2.5 rounded-xl border border-border bg-white px-4 text-[13px] font-semibold text-neutral-800 transition hover:bg-neutral-50"
          >
            <svg viewBox="0 0 24 24" className="size-4">
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
              />
            </svg>
            Google로 계속하기
          </button>
        </div>

        <div className="relative flex items-center py-1">
          <div className="flex-1 border-t border-border" />
          <span className="px-3 text-[11px] text-muted-foreground">또는 이메일로 로그인</span>
          <div className="flex-1 border-t border-border" />
        </div>

        <form onSubmit={handleEmailLogin} className="space-y-2.5">
          <Input
            type="email"
            required
            placeholder="이메일 주소"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Input
            type="password"
            placeholder="비밀번호"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <Button type="submit" variant="secondary" className="w-full h-10">
            이메일로 로그인
          </Button>
        </form>
      </div>
    </div>
  );
}
