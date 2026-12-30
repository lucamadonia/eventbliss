import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { Check, Coffee, Feather, Flame, ThumbsUp } from 'lucide-react';
import type { ControllerPartyData } from '@/games/party/controller-api';
import { partyMood } from '@/games/party/controller-session';
import { useHiddenGames } from '@/hooks/useHiddenGames';
import { smartPlan } from './smart-plan';

const options = { quiet: Feather, same: ThumbsUp, action: Flame, pause: Coffee };

export function PartyMoodPoll({ data, host = false }: { data: ControllerPartyData; host?: boolean }) {
  const { t } = useTranslation();
  const hidden = useHiddenGames();
  const [busy, setBusy] = useState(false);
  const [error,setError] = useState(false);
  const match = data.results.at(-1)?.match_id;
  const show = !!match && data.party.status === 'lobby';
  const query = useQuery({
    queryKey: ['party-mood', data.party.id, match, host],
    queryFn: () => partyMood(data.party.code,match!),
    enabled: show,
    refetchInterval: host && show ? 12000 : false,
    retry: false, gcTime: 0,
  });
  if (!show || !query.data) return null;
  const { mine, trend } = query.data;
  const canVote = !host || data.party.host_plays;
  const suggestion = host && (trend === 'quiet' || trend === 'action') ? smartPlan({
    people: data.members.length, room:data, premium:data.party.premium, hidden, minutes:30,
    mood:trend==='quiet'?'social':'compete'
  }).games.find(game=>game.id!==data.results.at(-1)?.game_id) : undefined;
  async function vote(choice: string) {
    if (!match || busy || mine) return;
    setBusy(true);
    setError(false);
    try {
      await partyMood(data.party.code,match,choice);
      await query.refetch();
    } catch { setError(true); }
    finally { setBusy(false); }
  }
  if (!canVote && !trend) return null;
  return <section className="my-3 rounded-2xl border border-white/15 bg-white/5 p-3 text-start text-white" data-testid="party-mood">
    {canVote && <><strong className="text-sm">{t('evening.feeling')}</strong>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {Object.entries(options).map(([key,Icon]) => <button key={key} type="button" aria-pressed={mine===key}
          disabled={busy || !!mine} onClick={()=>void vote(key)}
          className="flex min-h-11 items-center gap-2 rounded-xl bg-white/10 px-2 py-1 text-start text-xs font-semibold aria-pressed:bg-[#9bf6e5] aria-pressed:text-[#101a25]">
          {mine===key?<Check size={16}/>:<Icon size={16}/>} {t(`evening.${key}`)}
        </button>)}
      </div>
      <p className="mt-2 text-xs text-white/70">{t(error?'partyControllers.retry':'evening.private')}</p>
    </>}
    {host && trend && <p className="mt-2 text-sm font-bold text-[#9bf6e5]" role="status">
      {t('evening.wish')} · {t(`evening.${trend}`)}{suggestion && ' · '+t(suggestion.nameKey)}
    </p>}
  </section>;
}
