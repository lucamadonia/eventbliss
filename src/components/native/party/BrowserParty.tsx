import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Check, Gamepad2, Loader2, LogOut, Wifi } from 'lucide-react';
import { createWebSeat, rememberWebSeat, savedWebSeat } from '@/games/party/web-invitation';
import { currentWebPlayer, joinBrowserParty, leaveControllerParty, ownMember, retryControllerConnection, useControllerParty } from '@/games/party/controller-session';
import { useGameRoom } from '@/games/multiplayer/useGameRoom';
import { controllerErrorCode } from '@/games/party/controller-errors';
import { derivePartyStandings } from '@/games/party/standings';
import { playableGames } from '@/lib/playable-games';
import { usePartySession } from '@/hooks/usePartySession';
import { ControllerPartyCoordinator } from './ControllerPartyCoordinator';
import { PartyMoodPoll } from './PartyMoodPoll';
import './party-show.css';

interface Props {
  code: string;
  invite?: string;
  setActive: (code?: string) => void;
  children: ReactNode;
}

export default function BrowserParty({ code, invite, setActive, children }: Props) {
  const { t } = useTranslation();
  const controller = useControllerParty();
  const { data, busy, error, removed } = controller;
  const room = useGameRoom();
  const { session } = usePartySession();
  const navigate = useNavigate();
  const [name, setName] = useState(() => {
    const saved = savedWebSeat();
    return saved?.code === code ? saved.name : '';
  });
  const [pendingSeat, setPendingSeat] = useState(savedWebSeat);
  const [requestId, setRequestId] = useState(() => invite && pendingSeat?.code === code ? pendingSeat.requestId : undefined);
  const resumed = useRef(false);
  const user = currentWebPlayer();
  const me = ownMember(data, user);
  const current = data?.party.code === code;
  const ready = room.players.find(p => p.id === me?.player_id)?.isReady;
  const connected = room.connection === 'connected';
  const finished = data?.party.status === 'finished';
  const next = playableGames.find(g => g.id === data?.party.playlist[data.results.length]);
  const late = data?.party.status === 'playing' && !room.room?.participantIds.includes(room.myPlayerId);
  const reason = controllerErrorCode(error);
  const networkError = !!error && (navigator.onLine === false || /failed to fetch|network(?:error| request failed)|load failed|timeout/i.test(error));
  const last = data?.results.at(-1);
  const standings = session ? derivePartyStandings(session.players, session.gameHistory) : [];

  useEffect(() => {
    if (resumed.current || data || !pendingSeat || pendingSeat.code !== code || busy) return;
    resumed.current = true;
    void joinBrowserParty(pendingSeat, invite, pendingSeat.requestId).then(setRequestId)
      .catch(() => setRequestId(undefined));
  }, [code, invite, pendingSeat, data, busy]);

  // Only an explicit host decision turns the shared seat into a phone seat.
  // Reply with the same request ID so a refusal cannot create a fresh request.
  useEffect(() => {
    if (!requestId || !invite || !pendingSeat || pendingSeat.code !== code || data || busy) return;
    const timer = window.setTimeout(() => {
      void joinBrowserParty(pendingSeat, invite, requestId).then(setRequestId)
        .catch(() => setRequestId(undefined));
    }, 2200);
    return () => window.clearTimeout(timer);
  }, [code, requestId, pendingSeat, invite, data, busy]);

  async function retrySeat() {
    if (!pendingSeat || pendingSeat.code !== code || busy || data) return;
    await joinBrowserParty(pendingSeat, invite, pendingSeat.requestId).then(setRequestId).catch(() => {});
  }

  async function leave() {
    await leaveControllerParty();
    rememberWebSeat();
    setActive(undefined);
    navigate('/games', { replace: true });
  }
  async function join() {
    if (!invite || busy || !name.trim()) return;
    if (data && !current) await leaveControllerParty();
    resumed.current = true;
    const seat = pendingSeat?.code === code ? { ...pendingSeat, name: name.trim() } : createWebSeat(code, name.trim());
    setPendingSeat(seat);
    setActive(code);
    await joinBrowserParty(seat, invite).then(setRequestId).catch(() => {});
  }

  return <>
    {user && current && <ControllerPartyCoordinator webPlayer={user} />}
    {children && me && current && room.room?.status === 'playing' && data?.party.status === 'playing' && !late ? children :
    <main className="show-guest" data-testid="browser-party">
      <section>
        <div className="show-guest-brand"><Gamepad2 aria-hidden /> EventBliss <bdi dir="ltr">{code}</bdi></div>
        {current && me && data ? <>
          <div className="show-guest-avatar">{me.avatar}</div>
          <h1><bdi>{me.name}</bdi></h1>
          <p role="status">{finished ? t('tvLobby.partyEnded') : late ? t('partyControllers.waitNext')
            : connected ? t('tvLobby.waitingForHost') : t('partyPlay.lobby.connecting')}</p>
          {!finished && next && <div className="show-next">
            <img src={next.image} alt="" /><div><small>{t('tvLobby.nextUp')}</small><strong>{t(next.nameKey)}</strong></div>
          </div>}
          {!finished && !late && <button className="show-cta" data-testid="browser-ready" aria-pressed={!!ready}
            disabled={busy} onClick={() => connected ? room.setReady(!ready) : void retryControllerConnection().catch(() => {})}>
            {connected ? <Check /> : <Wifi />}{connected ? ready ? t('partyPlay.ready.done') : t('partyPlay.ready.cta') : t('partyControllers.retry')}
          </button>}
          {last && !finished && <PartyMoodPoll key={last.match_id} data={data} />}
          {(last || finished) && <ol aria-label={t('tv.partyNight.finalTable')} className="show-standings">{standings.map(p =>
            <li key={p.id} data-self={me.player_id === p.id}><span>{p.rank}</span> <bdi>{p.name}</bdi><strong>{p.points}</strong></li>)}</ol>}
          <button type="button" data-testid="browser-leave" className="show-exit" onClick={() => void leave()}><LogOut size={18}/>{t('partyControllers.leave')}</button>
        </> : requestId && pendingSeat?.code === code ? <div data-testid="phone-wait" role="status">
          <div className="show-guest-avatar">{pendingSeat.name.slice(0,1)}</div>
          <h1>{t('partyHub.waitTitle', { name: pendingSeat.name })}</h1>
          <p>{t('partyHub.waitHint')}</p>
          <strong className="my-4 block font-mono text-3xl tracking-widest">{requestId.slice(0,4).toUpperCase()}</strong>
        </div> : <>
          <img className="show-guest-welcome" alt="" width="200" height="200" src="/images/party/party-guest.webp" />
          <h1>{t('partyShow.guestTitle')}</h1>
          <p>{t('partyShow.guestHint')}</p>
          {invite && !removed && <form onSubmit={e => { e.preventDefault(); void join(); }}>
            <label htmlFor="guest-name">{t('partyControllers.name')}</label>
            <input id="guest-name" data-testid="browser-name" dir="auto" autoComplete="nickname" value={name}
              onChange={e => setName(e.target.value)} maxLength={24} required />
            <button type="submit" className="show-cta" data-testid="browser-join" disabled={busy || !name.trim()}>
              {busy ? <Loader2 className="motion-safe:animate-spin" /> : <ArrowRight />}{busy ? t('smartHost.connecting') : data && !current ? t('smartHost.switchParty') : t('smartHost.joinNow')}
            </button>
          </form>}
          {busy && !invite && <p role="status">{t('smartHost.connecting')}</p>}
          {!invite && pendingSeat?.code === code && error && !removed && !busy &&
            <button type="button" className="show-cta" data-testid="browser-retry" onClick={() => void retrySeat()}>
              <Wifi />{t('partyControllers.retry')}
            </button>}
          {(removed || error || (!invite && !pendingSeat)) && <p role="alert">{removed ? t('partyShow.removed')
            : error === 'name_taken' ? t('partyHub.nameTaken')
            : error === 'request_closed' ? t('partyHub.closed')
            : networkError ? t('native.events.loadErrorDesc')
            : reason ? t(`partyPlay.error.${reason}`, t('partyShow.scanAgain')) : t('partyShow.scanAgain')}</p>}
          {(!invite || removed) && !busy && <button className="show-exit" onClick={() => void leave()}>{t('common.back')}</button>}
        </>}
      </section>
    </main>}
  </>;
}
