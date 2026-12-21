import { CalendarDays, CheckCircle2, Loader2, Users } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Button } from '@/core/ui';
import { apiJoinCalendarByInviteCode } from '@/features/api/client';
import { getStoredAccessToken, getStoredAuthUser } from '@/features/auth/auth-store';

export function InviteJoinPage() {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();
  const user = getStoredAuthUser();
  const hasToken = Boolean(getStoredAccessToken());

  const [joining, setJoining] = useState(false);
  const [joinedName, setJoinedName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleJoin = async () => {
    if (!code) return;
    if (!user || !hasToken) {
      sessionStorage.setItem('dapnaecal_pending_invite', code);
      void navigate('/login');
      return;
    }

    setJoining(true);
    setError(null);
    try {
      const cal = await apiJoinCalendarByInviteCode(code);
      setJoinedName(cal.name);
      setTimeout(() => void navigate('/calendar', { replace: true }), 1200);
    } catch {
      setError('유효하지 않은 초대 코드이거나 이미 만료되었습니다.');
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F2F3F6] dark:bg-[#0B0D11] p-4">
      <div className="w-full max-w-md rounded-3xl border border-border/80 bg-card p-8 text-center shadow-xl space-y-5">
        <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-violet-500/12 text-violet-600 dark:text-violet-400">
          <Users className="size-6" />
        </div>

        <div className="space-y-1.5">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <CalendarDays className="size-3.5" /> 답내캘 공유 캘린더 초대
          </p>
          <h1 className="text-xl font-bold tracking-tight">공유 캘린더에 초대되었습니다</h1>
          <p className="text-xs text-muted-foreground">
            초대 코드: <strong className="font-mono text-foreground">{code}</strong>
          </p>
        </div>

        {joinedName ? (
          <div className="rounded-xl bg-emerald-500/10 p-4 text-xs text-emerald-700 dark:text-emerald-400 space-y-1">
            <CheckCircle2 className="mx-auto size-6" />
            <p className="font-semibold">&lsquo;{joinedName}&rsquo;에 참여했습니다!</p>
            <p className="opacity-80">잠시 후 캘린더로 이동합니다...</p>
          </div>
        ) : (
          <div className="space-y-3">
            {error && <p className="text-xs text-destructive">{error}</p>}
            <Button
              type="button"
              disabled={joining}
              onClick={() => void handleJoin()}
              className="w-full h-11"
            >
              {joining ? (
                <Loader2 className="size-4 animate-spin" />
              ) : user && hasToken ? (
                '공유 캘린더 참여하기'
              ) : (
                '로그인하고 캘린더 참여하기'
              )}
            </Button>
            <button
              type="button"
              onClick={() => void navigate('/calendar')}
              className="text-xs text-muted-foreground hover:text-foreground"
            >
              내 캘린더로 돌아가기
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
