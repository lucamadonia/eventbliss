import { useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Check, ChevronRight, Copy, Gamepad2, Loader2, Play, Share2, Users } from 'lucide-react';
import { useAuthContext } from "@/components/auth/auth-context";
import { PartySheet } from '@/components/native/party/PartySheet';
import { FREE_SETLIST_LIMIT } from '@/components/native/party/setlist';
import { eventGameMessage, eventRoundFor, plannedGames, rememberEventRound } from '@/games/multiplayer/event-game-invite';
import { shareGameMessage } from '@/games/multiplayer/share-game-message';
import { gameRoomSession, useGameRoom } from '@/games/multiplayer/useGameRoom';
import type { EventData } from '@/hooks/useEvent';
import { useHiddenGames } from '@/hooks/useHiddenGames';
import { getActivePartySession, usePartySession } from '@/hooks/usePartySession';
import { usePartyAccess } from '@/hooks/usePartyAccess';
import { visibleGames } from '@/lib/app-switches';
import { useBackGuard } from '@/lib/back-guard';
import { getBaseUrl, isNative } from '@/lib/platform';
import { gameAvailability, playableGames } from '@/lib/playable-games';

type EventInfo = Pick<EventData, 'id' | 'name' | 'event_date'>;
const action = 'flex min-h-12 items-center justify-center gap-2 rounded-2xl px-3 py-3 text-sm font-bold motion-safe:transition-transform active:scale-[.98] disabled:opacity-50';
const primary = action + ' bg-[hsl(var(--on-dark))] text-[hsl(var(--on-light))]';
const secondary = action + ' bg-white/10 text-white';

export function EventGameCard({ event, scheduled }: { event: EventInfo; scheduled?: { id: string; time: string } }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { user } = useAuthContext();
  const { isPremium, loading } = usePartyAccess();
  const hidden = useHiddenGames();
  const games = visibleGames(playableGames, hidden);
  const { session } = usePartySession();
  const { room, connection, isHost, createRoom, selectGames, leaveRoom, reconnect } = useGameRoom();
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<string[]>(scheduled ? [scheduled.id] : []);
  const [busy, setBusy] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const [feedback, setFeedback] = useState('');
  const lock = useRef(false);
  const [name, setName] = useState(() => String(user?.user_metadata?.display_name || user?.user_metadata?.full_name || '').trim().slice(0, 24));
  const selected = picked.filter(id => games.some(game => game.id === id));
  const current = isHost ? eventRoundFor(room, user?.id) : undefined;
  const round = current?.eventId === event.id ? current : undefined;
  const [note, setNote] = useState(round?.note ?? scheduled?.time ?? '');
  const activeParty = isNative() && session;
  const otherRoom = !round && !!(room || activeParty);
  const invite = round && room ? eventGameMessage({ ...round, note }, room, getBaseUrl(), t, i18n.language) : '';
  const isLive = connection === 'connected';
  const canPlan = (id: string) => gameAvailability(id, {
    mode: 'online-room', hostPlays: true, hostPremium: isPremium, phonePlayers: 0, guestPlayers: 0,
  }).plannable;
  const ready = selected.length > 0 && selected.every(canPlan) && (isPremium || selected.length <= FREE_SETLIST_LIMIT);
  const close = () => { if (!lock.current) { setOpen(false); setConfirmClose(false); } };
  useBackGuard(() => { close(); return true; }, open);

  function resume() {
    if (round && !isLive) {
      setFeedback('');
      void reconnect().catch(() => setFeedback(t('eventGame.failed')));
      return;
    }
    if (activeParty && (activeParty.playMode === 'controllers' || !room)) {
      navigate(activeParty.playMode === 'controllers' ? '/party/controllers' : '/party');
    } else if (room) navigate('/games/' + room.gameId + '?room=' + room.roomCode);
  }

  async function prepare() {
    if (lock.current || !user || loading || !ready || gameRoomSession.getSnapshot().room ||
        (isNative() && getActivePartySession())) return;
    lock.current = true;
    setBusy(true);
    setFeedback('');
    try {
      const code = await createRoom(selected[0], isPremium, name.trim() || t('eventGame.host'));
      const live = gameRoomSession.getSnapshot();
      if (!live.room || live.room.roomCode !== code || live.room.hostId !== live.myPlayerId) throw new Error();
      rememberEventRound({ eventId: event.id, dashboardPath: pathname, organizer: user.id, name: event.name, date: event.event_date,
        roomCode: code, sessionId: live.room.sessionId, note });
      selectGames(selected);
    } catch {
      const failed = gameRoomSession.getSnapshot();
      if (failed.connection === 'disconnected' && failed.room?.hostId === failed.myPlayerId &&
          !failed.room.settings.controllerParty) leaveRoom();
      setFeedback(t('eventGame.failed'));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  async function share(copy = false) {
    if (!invite || !isLive || lock.current || !round || !room) return;
    lock.current = true;
    setBusy(true);
    setFeedback('');
    try {
      const result = await shareGameMessage(copy ? room.roomCode : invite, copy);
      if (result === 'copied') setFeedback(t(copy ? 'eventGame.codeCopied' : 'eventGame.copied'));
      if (result === 'failed') setFeedback(t('eventGame.shareFailed'));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  const lineup = round && room ? plannedGames(room) : [];
  const plan = lineup.map(game => t(game.nameKey)).join(' · ');
  return <>
    <button type="button" aria-haspopup={otherRoom ? undefined : 'dialog'} data-testid="event-games"
      onClick={() => {
        if (otherRoom) return resume();
        if (round) setNote(round.note);
        setFeedback('');
        setOpen(true);
      }}
      className="relative flex w-full items-center gap-3 overflow-hidden rounded-2xl border border-primary/25 bg-primary/[.06] p-4 text-start text-foreground motion-safe:transition-transform active:scale-[.99]">
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-card text-primary"><Gamepad2 aria-hidden /></span>
      <span className="min-w-0 flex-1">
        <strong className="block font-display text-base">{!round && !otherRoom && scheduled
          ? scheduled.time + ' · ' + t(playableGames.find(g => g.id === scheduled.id)?.nameKey ?? 'eventGame.title')
          : t(otherRoom ? 'eventGame.resume' : round ? 'eventGame.invite' : 'eventGame.title')}</strong>
        <span className="mt-1 block text-xs text-foreground/80">{round ? room?.roomCode + ' · ' + plan : t(otherRoom ? 'eventGame.active' : scheduled ? 'eventGame.title' : 'eventGame.subtitle')}</span>
      </span>
      <ChevronRight className="shrink-0 rtl:rotate-180" aria-hidden />
    </button>
    <PartySheet open={open} onClose={close} testId="event-games-sheet"
      title={t(round ? 'eventGame.invite' : 'eventGame.choose')}
      footer={<div className="space-y-2">
        {!round && !otherRoom && !loading && selected.length > 0 && !ready &&
          <p role="status" className="text-sm text-[#ffd79a]">{t('eventGame.locked')}</p>}
        {feedback && <p role="status" className="text-sm text-[#98f0eb]">{feedback}</p>}
        {busy ? <div role="status" className={secondary}><Loader2 className="animate-spin motion-reduce:animate-none" />{t('partyControllers.loading')}</div>
          : otherRoom ? <button type="button" onClick={resume} className={primary + ' w-full'}>{t('eventGame.resume')}</button>
          : round ? <>
            <button type="button" data-testid="event-share" disabled={!isLive} onClick={() => void share()} className={primary + ' w-full'}>
              <Share2 size={18} />{t('eventGame.share')}
            </button>
            <button type="button" data-testid="event-lobby" onClick={resume} disabled={connection === 'connecting'} className={secondary + ' w-full'}>{t(isLive ? 'eventGame.lobby' : 'common.retry')}<ChevronRight size={18} /></button>
          </> : <>
            <button type="button" data-testid="event-prepare" disabled={!ready || loading} onClick={() => void prepare()} className={primary + ' w-full'}>
              <Users size={18} />{t('eventGame.invite')}{selected.length > 0 && ' (' + selected.length + ')'}
            </button>
            <button type="button" data-testid="event-local" disabled={selected.length !== 1} onClick={() => navigate('/games/' + selected[0])} className={secondary + ' w-full'}>
              <Play size={16} />{t('eventGame.local')}
            </button>
          </>}
      </div>}>
      {round && room ? <div className="space-y-4">
        <div className="overflow-hidden rounded-2xl border border-white/10 bg-[hsl(var(--on-light))]">
          <div className="flex items-center gap-3 p-4">
            <div className="flex shrink-0 -space-x-5 rtl:space-x-reverse">
              {lineup.slice(0, 3).map(game => <img key={game.id} alt="" src={game.image}
                className="h-16 w-12 rounded-lg border-2 border-[#322052] object-cover shadow-md" />)}
            </div>
            <div className="min-w-0 [overflow-wrap:anywhere]">
              <strong className="block font-display text-lg leading-tight">{round.name}</strong>
              <span className="mt-1 block text-sm text-[hsl(var(--on-dark))]">{plan}</span>
            </div>
          </div>
          <button type="button" data-testid="event-code" disabled={!isLive || busy} onClick={() => void share(true)}
            className="flex w-full flex-wrap items-center justify-between gap-2 border-t border-dashed border-white/20 bg-black/15 px-4 py-3 text-[hsl(var(--on-dark))]">
            <bdi dir="ltr" className="font-game text-2xl tracking-widest">{room.roomCode}</bdi>
            <span className="flex items-center gap-2 text-sm"><Copy size={16} />{t('eventGame.copy')}</span>
          </button>
        </div>
        <p className="text-sm text-white/75">{t(isLive ? 'eventGame.live' : 'eventGame.offline')}</p>
        <label className="block text-sm">{t('eventGame.note')}
          <input value={note} maxLength={240} placeholder={t('eventGame.example')}
            onChange={e => { setNote(e.target.value); rememberEventRound({ ...round, note: e.target.value }); setFeedback(''); }}
            className="mt-2 min-h-12 w-full rounded-xl bg-white/10 px-3 text-base" />
        </label>
        <p dir="auto" data-testid="event-message" className="select-text whitespace-pre-wrap break-words rounded-2xl bg-white/[.06] p-4 text-sm leading-relaxed [overflow-wrap:anywhere]">{invite}</p>
        {confirmClose ? <div className="space-y-2">
          <p>{t('eventGame.confirm')}</p>
          <button type="button" className={secondary + ' w-full'} onClick={() => setConfirmClose(false)}>{t('eventGame.keep')}</button>
          <button type="button" className={secondary + ' w-full text-rose-300'} disabled={busy}
            onClick={() => { leaveRoom(); setConfirmClose(false); setFeedback(''); }}>{t('eventGame.close')}</button>
        </div> : <button type="button" className={secondary + ' w-full'} disabled={busy}
          onClick={() => setConfirmClose(true)}>{t('eventGame.close')}</button>}
      </div> : !otherRoom && !busy ? <div className="space-y-3">
        <p className="text-sm text-white/70">{t('eventGame.hint')}</p>
        <label className="flex items-center gap-3 text-sm">{t('eventGame.name')}
          <input maxLength={24} placeholder={t('eventGame.host')} value={name} onChange={e => setName(e.target.value)}
            className="min-h-11 min-w-0 flex-1 rounded-xl bg-white/10 px-3 text-base" />
        </label>
        <div className="space-y-1">
          {games.map(game => {
            const index = selected.indexOf(game.id);
            const locked = !canPlan(game.id) && !loading;
            return <button type="button" key={game.id} aria-pressed={index >= 0} data-testid={'event-game-' + game.id}
              onClick={() => setPicked(index >= 0 ? selected.filter(id => id !== game.id) : [...selected, game.id])}
              className="flex w-full items-center gap-3 rounded-2xl border border-transparent p-2 text-start aria-pressed:border-[hsl(var(--on-dark))] aria-pressed:bg-white/10">
              <img src={game.image} alt="" className="h-14 w-12 rounded-xl object-cover" loading="lazy" />
              <span className="min-w-0 flex-1"><strong className="block text-sm">{t(game.nameKey)}</strong>
                <span className="text-xs text-white/80">{game.minPlayers}–{game.maxPlayers} {t('eventGame.players')}{locked && ' · Premium'}</span>
              </span>
              <span aria-hidden className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-white/30 text-[hsl(var(--on-dark))]">
                {index >= 0 && (selected.length > 1 ? index + 1 : <Check size={17} />)}
              </span>
            </button>;
          })}
        </div>
      </div> : null}
    </PartySheet>
  </>;
}
