import { MotionConfig } from 'framer-motion';
import { TVCodeEntry } from '@/games/tv/TVCodeEntry';
import TVLeaderboard from '@/games/tv/TVLeaderboard';
import TVLobby from '@/games/tv/TVLobby';
import TVPartyReady from '@/games/tv/TVPartyReady';
import TVPartyMap from '@/games/tv/components/TVPartyMap';
import TVPartyFinale from '@/games/tv/TVPartyFinale';
import TVPartyStandings from '@/games/tv/TVPartyStandings';
import TVGameOver from '@/games/tv/TVGameOver';
import TVLatecomerQR from '@/games/tv/components/TVLatecomerQR';
import { TVRosterContext, buildRoster } from '@/games/tv/cinema/tv-roster';
import type { PartyNightState } from '@/games/tv/party-types';
import '@/games/tv/tv-broadcast.css';

/** Local fixture, no real room and no network traffic. */
export default function TVPreview({ scene, party, join, live }: {
  scene: string; party: PartyNightState; join: boolean; live: boolean;
}) {
  const code = 'DEMO42';
  const url = 'https://example.invalid/party/join/' + code;
  const players = party.standings.map(({ id, name, avatar, color }, i) => ({
    id, name, color, avatar: avatar ?? '', ready: i !== 2, connected: true, isHost: i === 0, seat: 'phone' as const,
  }));
  const scores = party.standings.map(({ name, color, points }) => ({ name, color, score: points }));
  return <MotionConfig reducedMotion="user"><TVRosterContext.Provider value={buildRoster(players)}>
    <div className="tv-broadcast font-game" data-tv-join={join}>
      {join && scene !== 'lobby' && <TVLatecomerQR docked url={url} code={code} expandKey={scene} players={players} />}
      <div className="relative h-screen w-full tv-cut">
        {scene === 'pair' && <TVCodeEntry />}
        {scene === 'lobby' && <TVLobby isConnected setlist={party.playlist} lobby={{
          mode: join ? 'controller-party' : 'local-party', code, joinUrl: join ? url : null, players,
          gamesPlanned: party.playlist.length, readyMissing: 1,
          nextGame: { id: 'category', name: 'Zeit-Kategorie', minPlayers: 2, maxPlayers: 15 },
        }} />}
        {scene === 'ready' && <TVPartyReady party={party} />}
        {scene === 'map' && <TVPartyMap playlist={party.playlist} index={party.finishedThrough} standings={party.standings} />}
        {scene === 'round' && <TVLeaderboard scores={scores} party={party} />}
        {scene === 'game' && <TVGameOver scores={scores} gameId="bomb" />}
        {scene === 'between' && <TVPartyStandings party={party} />}
        {scene === 'finale' && <TVPartyFinale party={party} startsAt={live ? null : Date.now() - 6000} />}
      </div>
    </div>
  </TVRosterContext.Provider></MotionConfig>;
}
