import TVRankStage from './components/TVRankStage';
import { partyChampions } from '@/games/party/standings';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Crown } from 'lucide-react';
import { serverClock } from '@/games/party/scene-clock';
import type { useTVAudio } from './TVAudioManager';
import TVFinaleAward from './components/TVFinaleAward';
import { FINALE_AT, finaleSchedule, type FinaleBeat } from './cinema/finale-timeline';
import { computePartyAwards } from './partyAwards';
import { finaleHighlight } from './cinema/finale-highlight';
import { playableGames } from '@/lib/playable-games';
import type { PartyNightState } from './party-types';


/**
 * TVPartyFinale — die Siegerehrung am Ende des Party-Abends.
 *
 * Der Ablauf haengt an der gemeinsamen Szenenzeit (`startsAt`): Trommelwirbel,
 * dann Podest + Konfetti genau in dem Moment, in dem auch die Telefone feiern
 * (`startsAt + afterDrumrollMs`), danach Auszeichnungen und Endstand. Waehrend
 * des Wirbels steht nichts Leeres im Bild — die Seitenleisten kommen erst mit
 * ihrem Beat. Ein spaet verbundener Fernseher zeigt sofort das fertige Bild.
 *
 * Neben dem Podest gibt es Titel aus dem ganzen Abend (`partyAwards.ts`), die
 * auf verschiedene Leute fallen — so bekommen moeglichst viele einen Moment.
 */
export default function TVPartyFinale({ party, startsAt = null, audio }: {
  party: PartyNightState;
  startsAt?: number | null;
  audio?: ReturnType<typeof useTVAudio>;
}) {
  const { t, i18n } = useTranslation();
  const audioRef = useRef(audio);
  audioRef.current = audio;

  const standings = useMemo(
    () => [...party.standings].sort((a, b) => a.rank - b.rank || b.points - a.points),
    [party.standings],
  );
  const champions = useMemo(() => partyChampions(standings), [standings]);
  const champion = champions[0];
  const winnerNames = new Intl.ListFormat(i18n.language, { type: 'conjunction' }).format(champions.map(entry => entry.name));
  const awards = useMemo(() => {
    if (!champion) return [];
    return computePartyAwards(party.history ?? [], standings.map((s) => s.id), { excludeIds: champions.map((entry) => entry.id), max: 3 });
  }, [party.history, standings, champion, champions]);
  const byId = useMemo(() => new Map(standings.map((s) => [s.id, s])), [standings]);
  const highlight = useMemo(() => finaleHighlight(standings, party.history ?? []), [standings, party.history]);

  // Einmal beim Einblenden festlegen: Wo im Ablauf steht der Abend gerade?
  const [schedule] = useState(() => finaleSchedule(startsAt !== null ? serverClock.now() - startsAt : 0));
  const [beat, setBeat] = useState<FinaleBeat>(schedule.beat);
  useEffect(() => {
    const stopDrumroll = schedule.live ? audioRef.current?.playDrumroll() : undefined;
    const timers = schedule.next.map(({ beat: b, inMs }) => setTimeout(() => {
      if (b === 1) {
        stopDrumroll?.();
        audioRef.current?.playFanfare();
      }
      setBeat(b);
    }, inMs));
    return () => {
      stopDrumroll?.();
      timers.forEach(clearTimeout);
    };
  }, [schedule]);

  const totalPoints = standings.reduce((sum, s) => sum + s.points, 0);
  const gameLabel = (id: string, fallback: string) => {
    const key = playableGames.find((g) => g.id === id)?.nameKey;
    return key ? t(key, fallback) : fallback;
  };
  // Neue Information statt Wiederholung: das Highlight des Abends wie im Handy-Rueckblick.
  const highlightLine = highlight.kind === 'closest'
    ? t('partyPlay.recap.closest', 'Knappster Sieg: {{name}} in {{game}} (+{{margin}})', {
      name: new Intl.ListFormat(i18n.language, { type: 'conjunction' }).format(highlight.names),
      game: gameLabel(highlight.gameId, highlight.gameName),
      margin: highlight.margin,
    })
    : highlight.kind === 'mostWins'
      ? t('partyPlay.recap.mostWins', 'Meiste Siege: {{name}} ({{count}})', { name: highlight.name, count: highlight.wins })
      : t('tv.partyNight.recapOnPhones', 'Euer Rückblick ist auf den Handys');
  const gamesPlayed = party.history?.length ?? party.playlist.filter((p) => p.done).length;
  const revealed = beat >= 1;
  const tied = champions.length > 1;
  const winnerLine = champions.length > 3
    ? t('tvCinema.wordpress.points', { count: champion.points })
    : champion && t(tied ? 'tv.partyNight.championsLine' : 'tv.partyNight.championLine', {
        name: winnerNames, points: champion.points.toLocaleString(i18n.language),
      });

  return <TVRankStage kind="finale" entries={standings} beat={beat}
    label={t('tv.partyNight.finaleEyebrow')}
    title={!champion ? t('tv.partyNight.title') : revealed
      ? t(tied ? 'tv.partyNight.champions' : 'tv.partyNight.champion')
      : t('tv.partyNight.drumroll') + ' …'}
    tableTitle={t('tv.partyNight.finalTable')}
    reveal={revealed} showTable={beat >= 3} celebrate={revealed && schedule.live} instant={!schedule.live}
    detail={<>
      <p data-testid="tv-finale-winner" className="tv-result-line"><Crown aria-hidden />{winnerLine}</p>
      {beat >= 2 && <p className="tv-result-line" data-testid="tv-finale-highlight">{highlightLine}</p>}
    </>}
    stats={<footer className="tv-score-stats">
      <span>{t('tv.partyNight.gamesPlayed')}<strong>{gamesPlayed}</strong></span>
      <span>{t('tv.partyNight.totalPoints')}<strong>{totalPoints.toLocaleString(i18n.language)}</strong></span>
    </footer>}
    footer={awards.length > 0 && <footer className="tv-ranks-footer">
      {beat >= 2 && <>
        <h2>{t('tv.partyNight.awardsTitle')}</h2>
        {awards.map((award, i) => {
          const player = byId.get(award.playerId);
          return player ? <TVFinaleAward key={award.key} award={award} player={player} index={i} /> : null;
        })}
      </>}
    </footer>} />;
}
