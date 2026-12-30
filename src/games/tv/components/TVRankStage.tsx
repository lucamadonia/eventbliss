import { type CSSProperties, type ReactNode } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { ChartNoAxesColumn, Crown, Flame, Trophy, Users } from 'lucide-react';
import { partySpring } from '@/lib/party-motion';
import { avatarFor, useTVRoster } from '../cinema/tv-roster';
import TVPlayerAvatar from '../cinema/TVPlayerAvatar';
import TVRankDelta from './TVRankDelta';
import type { RankingEntry } from '../tv-ranking';
import './tv-rank-stage.css';

type StageProps = {
  entries: RankingEntry[];
  kind: 'round' | 'game' | 'between' | 'finale';
  label: string;
  title: string;
  tableTitle: string;
  reveal?: boolean;
  showTable?: boolean;
  celebrate?: boolean;
  instant?: boolean;
  unit?: string;
  detail?: ReactNode;
  stats?: ReactNode;
  footer?: ReactNode;
  accent?: string;
  beat?: number;
};

// A single piece of metal with a fine laurel either side of the engraved place.
function Laurel() {
  return (
    <svg viewBox="0 0 42 70" fill="currentColor" aria-hidden="true">
      <path d="M40 68Q5 56 10 12Q8 54 40 65Z" />
      {[0, 1, 2, 3].map(i => (
        <g key={i} transform={`rotate(${-18 * i} 53 19)`}>
          <path d="M10 26Q-1 22 1 11Q10 16 10 26ZM11 26Q10 17 20 12Q21 21 11 26Z" />
        </g>
      ))}
      <path d="M10 15Q6 6 16 0Q18 9 10 15Z" />
    </svg>
  );
}

function Podium({ entries, unit, reveal }: Pick<StageProps, 'entries' | 'unit' | 'reveal'>) {
  const { i18n } = useTranslation();
  const roster = useTVRoster();
  const winners = entries.filter(entry => entry.rank === 1);
  // Four or more shared winners get one step with every face, never a false second place.
  const joint = winners.length > 3;
  const displayed = joint ? winners : entries.slice(0, 3);
  const order = displayed.length === 3 ? [1, 0, 2] : displayed.map((_, i) => i);
  return (
    <div className="tv-plinths" data-testid={joint ? 'joint-podium' : undefined}
      data-joint={joint} data-count={displayed.length} aria-hidden={!reveal}
      style={joint ? { gridTemplateColumns: `repeat(${Math.ceil(winners.length / Math.ceil(winners.length / 5))}, minmax(0,1fr))` } : undefined}>
      {order.map(i => {
        const entry = displayed[i];
        const first = entry.rank === 1;
        return (
          <div className="tv-step" key={entry.id} data-rank={entry.rank} data-testid={joint ? 'joint-champion' : undefined}
            style={{ animationDelay: (joint ? Math.min(i, 6) * 40 : (3 - entry.rank) * 80) + 'ms' }}>
            {reveal && <>
              <div className="tv-medallion">
                {first && avatarFor(roster, entry) !== "👑" && <Crown aria-hidden className="tv-crown" strokeWidth={1.6} />}
                <TVPlayerAvatar id={entry.id} name={entry.name} avatar={entry.avatar} color={entry.color} size="var(--face)" />
              </div>
              <bdi className="tv-step-name">{entry.name}</bdi>
              {!joint && <strong data-testid={`tv-podium-points-${entry.id}`} className="tv-step-points">
                {entry.points.toLocaleString(i18n.language)}{unit && ' ' + unit}
              </strong>}
            </>}
            {!joint && <div className="tv-metal">
              {reveal && <><Laurel /><b>{entry.rank}</b><Laurel /></>}
            </div>}
          </div>
        );
      })}
      {joint && winners.length <= 10 && <div className="tv-metal tv-shared-step">
        {reveal && <><Laurel /><b>1</b><Laurel /></>}
      </div>}
    </div>
  );
}

function Ranking({ entries, tableTitle, kind, stats, unit, instant }: StageProps) {
  const { i18n } = useTranslation();
  const reduced = useReducedMotion();
  const columns = entries.length > 10 ? 2 : 1;
  const rows = Math.ceil(entries.length / columns);
  const top = entries[0].points;
  return (
    <section className="tv-table" data-testid={kind === 'finale' ? 'tv-finale-board' : 'tv-ranking'}
      data-rows={rows} aria-label={tableTitle}>
      <header>
        <ChartNoAxesColumn aria-hidden strokeWidth={3} />
        <h2>{tableTitle}</h2>
        <span><Users aria-hidden />{entries.length}</span>
      </header>
      <div className="tv-table-rows" role="list" style={{
        gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
        gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
        height: `${rows * (rows > 6 ? 8.6 : 11)}vh`,
      }}>
        {entries.map((entry, i) => (
          <motion.div key={entry.id} className="tv-place" data-rank={entry.rank} data-points={entry.points} role="listitem"
            layout={reduced || instant ? false : 'position'} transition={{ layout: partySpring.settle }}>
            <div className="tv-place-body" style={{ animationDelay: Math.min(7, i) * 40 + 'ms' }}>
              <span className="tv-place-number">{entry.rank}</span>
              <TVPlayerAvatar id={entry.id} name={entry.name} avatar={entry.avatar} color={entry.color} size="var(--badge)" />
              <bdi>{entry.name}</bdi>
              {kind === 'between' && entry.streak >= 2 && <span className="tv-streak"><Flame aria-hidden />{entry.streak}</span>}
              {(kind === 'round' || kind === 'between') && <TVRankDelta rank={entry.rank} prevRank={entry.prevRank} size="0.88em" />}
              {typeof entry.partyRank === 'number' && <span className="tv-total"><Trophy aria-hidden />{entry.partyRank} · {entry.partyPoints}</span>}
              <strong key={entry.points}>{entry.points.toLocaleString(i18n.language)}{unit && ' ' + unit}</strong>
              {top > 0 && <span className="tv-score-track" aria-hidden><span style={{
                background: entry.rank === 1 ? 'var(--gold)' : entry.color,
                transform: `scaleX(${Math.max(0, entry.points / top)})`,
              }} /></span>}
            </div>
          </motion.div>
        ))}
      </div>
      {stats}
    </section>
  );
}

/** All timed scenes own their clock. This stage never delays or replays a score. */
export default function TVRankStage(props: StageProps) {
  const { entries, kind, label, title, reveal = true, showTable = true, detail, footer, beat,
    celebrate, instant, unit, accent = '#bf92ff' } = props;
  const { t } = useTranslation();
  const dense = entries.length > 10;
  return (
    <main className="tv-ranks" data-kind={kind} data-dense={dense} data-revealed={reveal}
      data-table={showTable} data-with-footer={!!footer} data-instant={!!instant} data-beat={beat} data-testid={kind === 'finale' ? 'tv-party-finale' : 'tv-rank-stage'}
      style={{ '--show-color': kind === 'finale' ? 'var(--gold)' : accent } as CSSProperties}>
      <div className="tv-house-lights" aria-hidden><i /><i /><i /><i /></div>
      <section className="tv-ceremony">
        <div className="tv-arch" aria-hidden><i /><i /><i /></div>
        {celebrate && !instant && <div className="tv-pyro" aria-hidden>
          {Array.from({ length: 32 }, (_, i) => (
            <i key={i} style={{
              left: i % 2 ? '92%' : '8%',
              '--rise': -24 - (i * 13 % 34) + 'vh',
              '--drift': (i % 2 ? -1 : 1) * ((i * 17 % 42) - 7) + 'vw',
              animationDelay: (i * 37 % 240) + 'ms',
            } as CSSProperties} />
          ))}
        </div>}
        <header>
          <div className="tv-ranks-label"><Trophy aria-hidden />{label}</div>
          <h1 key={title} data-testid={!reveal && kind === 'finale' ? 'tv-finale-drumroll' : undefined}>{title}</h1>
        </header>
        {!!entries.length && <Podium entries={entries} reveal={reveal} unit={unit} />}
        {reveal && detail}
      </section>
      <div className="tv-table-slot">
        {showTable && !!entries.length && <Ranking {...props} />}
        {!entries.length && <h2>{t('tv.partyNight.noStandings', 'Noch keine Punkte')}</h2>}
      </div>
      {footer}
    </main>
  );
}
