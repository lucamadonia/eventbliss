import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CalendarPlus, Check, Clock, Gamepad2, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { PartySheet } from '@/components/native/party/PartySheet';
import { useHiddenGames } from '@/hooks/useHiddenGames';
import { usePartyAccess } from '@/hooks/usePartyAccess';
import { supabase } from '@/integrations/supabase/client';
import { visibleGames } from '@/lib/app-switches';
import { useBackGuard } from '@/lib/back-guard';
import { playableGames } from '@/lib/playable-games';
import { fittingGames, gameWindows, minuteOfDay, previousDay, scheduledGame, scheduledGameLink, timeLabel, type TimedActivity } from '@/lib/schedule-games';
import { EventGameCard } from './EventGameCard';

interface Props {
  eventId: string;
  eventName: string;
  currency: string;
  day: string;
  activities: TimedActivity[];
  players: number;
  onSaved: (date: string) => Promise<void>;
}

export function ScheduleGames({eventId,eventName,currency,day,activities,players,onSaved}: Props) {
  const { t, i18n } = useTranslation();
  const hidden = useHiddenGames();
  const { isPremium, loading } = usePartyAccess();
  const games = visibleGames(playableGames, hidden);
  const [open,setOpen] = useState(false);
  const [date,setDate] = useState(day);
  const [time,setTime] = useState('');
  const [size,setSize] = useState('');
  const [pick,setPick] = useState('');
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  const lock = useRef(false);
  const count = Number(size);
  const group = Number.isInteger(count) && count >= 2 ? count : 0;
  const forGroup = (n: number) => games.filter(g => (isPremium || g.tier === 'free') && n >= g.minPlayers && n <= g.maxPlayers);
  const validDay = /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date));
  const windows = gameWindows(validDay ? date : day,activities);
  const start = minuteOfDay(time);
  const choices = start == null || !validDay ? [] : fittingGames(forGroup(group),group,windows.available(start));
  const chosen = choices.find(c => c.game.id === pick);
  const gapsFor = (d: string,n: number) => gameWindows(d,activities).gaps.filter(gap =>
    fittingGames(forGroup(n),n,gap.end-gap.start).length > 0);
  const initialSize = Math.max(2, players);
  const first = gapsFor(day,initialSize)[0];
  const planned = activities.filter(a => a.day_date === day).flatMap(a => {
    const game = scheduledGame(a.description);
    return game && !hidden.has(game.id) ? [{game, time:[a.start_time,a.end_time].filter(Boolean).map(s=>s!.slice(0,5)).join('–')}] : [];
  });
  const close = () => { if (!lock.current) setOpen(false); };
  useBackGuard(() => { close(); return true; },open);
  function resetPick() { setError(''); setPick(''); }
  function show() {
    setDate(day);
    setSize(String(initialSize));
    setTime(first ? timeLabel(first.start) : '18:00');
    resetPick();
    setOpen(true);
  }

  async function save() {
    if (!chosen || start == null || lock.current || loading) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      // Check the whole unfiltered day again in case another organizer changed it.
      const current = await supabase.from('schedule_activities')
        .select('day_date,start_time,end_time').eq('event_id',eventId).in('day_date',[previousDay(date),date]);
      if (current.error) throw current.error;
      if (gameWindows(date,current.data).available(start) < chosen.duration) {
        setError(t('agenda.conflict'));
        toast.error(t('agenda.conflict'));
        await onSaved(date);
        return;
      }
      const {data,error: writeError} = await supabase.from('schedule_activities').insert({
        event_id:eventId, title:'🎮 ' + t(chosen.game.nameKey), description:scheduledGameLink(chosen.game.id),
        day_date:date, start_time:timeLabel(start), end_time:timeLabel(start+chosen.duration),
        category:'party', currency,
      }).select('id');
      if (writeError || !data?.length) throw writeError ?? new Error('No activity saved');
      window.dispatchEvent(new Event('eventbliss:agenda-change'));
      setOpen(false);
      toast.success(t('agenda.added'));
      await onSaved(date);
    } catch { setError(t('nativeSchedule.saveFailed')); }
    finally { lock.current=false; setBusy(false); }
  }

  return <section className="space-y-2" aria-label={t('agenda.plan')}>
    {planned.map(({game,time},index) => <EventGameCard key={game.id+time+index}
      event={{ id:eventId, name:eventName, event_date:day }} scheduled={{id:game.id,time}} />)}
    <button type="button" onClick={show} data-testid="schedule-game"
      className="flex min-h-16 w-full items-center gap-3 rounded-2xl border border-primary/25 bg-primary/[.07] p-3 text-start">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary"><Gamepad2 /></span>
      <span className="flex-1"><strong className="block text-sm">{t('agenda.plan')}</strong>
        <span className="block text-xs text-muted-foreground">{first
          ? t('agenda.free',{ time:timeLabel(first.start)+'–'+timeLabel(first.end), minutes:first.end-first.start })
          : new Date(day+'T12:00:00').toLocaleDateString(i18n.language,{dateStyle:'medium'})}</span>
      </span>
      <Plus size={19} aria-hidden />
    </button>
    <PartySheet open={open} onClose={close} title={t('agenda.plan')} testId="schedule-picker"
      footer={<div className="space-y-2">
        {error && <p role="alert" className="text-sm text-rose-200">{error}</p>}
        <button type="button" data-testid="schedule-save" disabled={busy || loading || !chosen} onClick={() => void save()}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[hsl(var(--on-dark))] p-3 text-sm font-bold text-[hsl(var(--on-light))] disabled:opacity-50">
          <CalendarPlus size={18}/>{t('agenda.save')}{chosen && start != null && ' · ' + time + '–' + timeLabel(start+chosen.duration)}
        </button>
      </div>}>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 text-sm">
          <label className="col-span-2 min-w-0">{t('agenda.day')}
            <input type="date" value={date} onChange={e=>{setDate(e.target.value);resetPick();}}
              className="mt-1 block min-h-12 w-full min-w-0 rounded-xl bg-white/10 px-3 text-base [color-scheme:dark]" /></label>
          <label className="min-w-0">{t('agenda.start')}
            <input type="time" value={time} onChange={e=>{setTime(e.target.value);resetPick();}}
              className="mt-1 block min-h-12 w-full min-w-0 rounded-xl bg-white/10 px-2 text-base [color-scheme:dark]" /></label>
          <label>{t('eventGame.players')}
            <input type="number" min={2} inputMode="numeric" value={size} onChange={e=>{setSize(e.target.value);resetPick();}}
              className="mt-1 block min-h-12 w-full rounded-xl bg-white/10 px-3 text-base" /></label>
        </div>
        {validDay && <div className="flex flex-wrap gap-2">
          {gapsFor(date,group).map(gap => <button type="button" key={gap.start} data-testid={'gap-'+gap.start}
            onClick={()=>{setTime(timeLabel(gap.start));resetPick();}} aria-pressed={start===gap.start}
            className="flex min-h-11 items-center gap-2 rounded-xl border border-white/10 px-3 text-sm aria-pressed:border-[hsl(var(--on-dark))] aria-pressed:text-[hsl(var(--on-dark))]">
            <Clock size={15}/>{timeLabel(gap.start)}–{timeLabel(gap.end)} · {gap.end-gap.start} min
          </button>)}
        </div>}
        {!choices.length && !loading && <p role="status" className="rounded-xl bg-white/5 p-3 text-sm text-white/80">{t('agenda.none')}</p>}
        {choices.map(({game,duration}) => <button type="button" key={game.id} aria-pressed={pick===game.id}
          data-testid={'schedule-pick-'+game.id} onClick={()=>{setPick(game.id);setError('');}}
          className="flex w-full items-center gap-3 rounded-2xl border border-white/10 p-2 text-start aria-pressed:border-[hsl(var(--on-dark))] aria-pressed:bg-white/10">
          <img alt="" src={game.image} className="h-14 w-12 rounded-lg object-cover" loading="lazy" />
          <span className="flex-1"><strong className="block text-sm">{t(game.nameKey)}</strong>
            <span className="text-xs text-white/70">≈ {duration} min · {game.minPlayers}–{game.maxPlayers} {t('eventGame.players')}</span></span>
          {pick===game.id && <Check size={18} className="text-[hsl(var(--on-dark))]"/>}
        </button>)}
      </div>
    </PartySheet>
  </section>;
}
