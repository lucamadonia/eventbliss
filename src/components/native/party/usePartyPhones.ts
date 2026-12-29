import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuthContext } from '@/components/auth/AuthProvider';
import { upgradeControllerParty, useControllerParty } from '@/games/party/controller-session';
import type { PartySession } from '@/games/party/session-schema';
import { getActivePartySession } from '@/hooks/usePartySession';
import { describeControllerError } from '@/games/party/controller-errors';

// The device that owns the evening activates phones. A TV is only a viewer.
export function usePartyPhones(session: PartySession | null, tvCode: string | null) {
  const { t } = useTranslation();
  const { user, isLoading } = useAuthContext();
  const { busy } = useControllerParty();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const lock = useRef(false);
  const resumed = useRef(false);
  const [error,setError] = useState('');
  const enable = useCallback(async (plan?: string[]) => {
    if (!session || session.playMode !== 'local' || lock.current || busy || isLoading) return;
    if (getActivePartySession() !== session) return;
    setError('');
    if (!user) {
      // Only a signed-in host can create a room. Persist a single pick too.
      if (plan) sessionStorage.setItem('party:phone-plan',JSON.stringify({id:session.id,plan}));
      else sessionStorage.removeItem('party:phone-plan');
      navigate('/auth?redirect=' + encodeURIComponent('/party?phones=' + encodeURIComponent(session.id)));
      return;
    }
    lock.current = true;
    try {
      localStorage.setItem('eventbliss_party_local_backup', JSON.stringify(session));
      const next = plan ?? session.playlist.slice(session.playlistIndex);
      const upcoming = session.currentGameId && !next.includes(session.currentGameId)
        ? [session.currentGameId, ...next] : next;
      const name = String(user.user_metadata?.display_name || user.user_metadata?.full_name ||
        user.email?.split('@')[0] || t('partyControllers.player')).trim().slice(0,24);
      await upgradeControllerParty(user.id, name, session, upcoming, tvCode || session.tvCode);
    } catch (e) {
      setError(describeControllerError(e instanceof Error ? e.message : '', (key, fallback) => t(key,fallback))
        || t('partyHub.failed'));
    } finally { lock.current = false; }
  }, [session,tvCode,user,busy,isLoading,navigate,t]);

  useEffect(() => {
    if (!session || !params.has('phones') || resumed.current || isLoading || busy) return;
    resumed.current = true;
    const matches = params.get('phones') === session.id;
    setParams({}, { replace:true });
    if (!matches || !user) return;
    const saved = sessionStorage.getItem('party:phone-plan');
    sessionStorage.removeItem('party:phone-plan');
    let plan: string[] | undefined;
    try {
      const parsed = saved && JSON.parse(saved);
      if (parsed?.id === session.id && Array.isArray(parsed.plan)) plan = parsed.plan;
    } catch { /* use the saved evening */ }
    void enable(plan);
  }, [params,session,setParams,enable,isLoading,busy,user]);
  return { enable, busy: busy || isLoading, error };
}
