import { lazy, Suspense, useState } from 'react';
import { CalendarPlus, Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useHaptics } from '@/hooks/useHaptics';
import { getActivePartySession, usePartySession } from '@/hooks/usePartySession';
import { MAX_PARTY_PLAYERS, PLAYER_NAME_MAX } from '../party/session-schema';
import { useGamePartySession } from './useGamePartySession';
import type { EventSeat } from './event-import';

// Reordering local seats must not initialize the signed-in event client.
const EventParticipantPicker = lazy(() => import('./EventParticipantPicker'));

interface Props {
  onSelect: (names: string[]) => void | Promise<void>;
  remaining: number;
  taken?: readonly EventSeat[];
  nameLimit?: number;
  accent?: string;
  busy?: boolean;
  hint?: string;
  fullText?: string;
}

export function EventRosterImport({ onSelect, remaining, taken, nameLimit, accent = '#a78bfa', busy, hint, fullText }: Props) {
  const { t } = useTranslation();
  const haptics = useHaptics();
  const [open, setOpen] = useState(false);
  return (
    <div style={{ ['--accent' as string]: accent }}>
      <button type="button" aria-haspopup="dialog" data-testid="event-import" disabled={busy || remaining <= 0}
        onClick={() => { void haptics.light(); setOpen(true); }}
        className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-[var(--accent)]/30 bg-[var(--accent)]/10 px-3 py-3 text-sm font-semibold text-[var(--accent)] transition-transform active:scale-[0.98] disabled:cursor-not-allowed disabled:border-white/15 disabled:text-slate-300 disabled:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]/60">
        <CalendarPlus className="h-4 w-4 shrink-0" aria-hidden />
        <span>{t('games.setup.importFromEvent')}
          {remaining <= 0 && <span className="block text-xs font-normal">{fullText ?? t('partyPlay.roster.full')}</span>}
        </span>
      </button>
      {open && (
        <Suspense fallback={<Loader2 role="status" aria-label={t('games.setup.importFromEvent')} className="mx-auto mt-2 h-5 w-5 animate-spin" />}>
          <EventParticipantPicker open onClose={() => setOpen(false)} onSelect={onSelect}
            remaining={remaining} taken={taken} nameLimit={nameLimit} accent={accent} hint={hint} />
        </Suspense>
      )}
    </div>
  );
}

export function GameEventImport({ players, max, nameLimit, accent, append, onImport }: {
  players: readonly EventSeat[];
  max: number;
  nameLimit: number;
  accent: string;
  append: boolean;
  onImport: (names: string[]) => void;
}) {
  const party = useGamePartySession();
  if (party?.playMode === 'controllers') return null;
  if (party) {
    // Replace-style game setups need the complete list. Append-style games only need new names.
    return <LocalPartyImport current={players} max={max} accent={accent} nameLimit={nameLimit}
      onAdded={names => onImport(append ? names : [...players.map(p => p.name), ...names])} />;
  }
  return <EventRosterImport remaining={max} taken={append ? players : undefined}
    nameLimit={nameLimit} accent={accent} onSelect={onImport} />;
}

/** Local lobby, evening preview and in-game setup share the same party seats. */
export function LocalPartyImport({ current, max = MAX_PARTY_PLAYERS, accent, onAdded, nameLimit }: {
  current?: readonly EventSeat[];
  max?: number;
  accent?: string;
  nameLimit?: number;
  onAdded?: (names: string[]) => void;
}) {
  const { session, addPlayer } = usePartySession();
  const { t } = useTranslation();
  if (!session?.isActive || session.playMode === 'controllers') return null;
  const seats = session.players;
  const remaining = Math.min(MAX_PARTY_PLAYERS - seats.length, max - (current ?? seats).length);
  return <EventRosterImport accent={accent} remaining={remaining} taken={current ? [...seats, ...current] : seats}
    nameLimit={Math.min(nameLimit ?? PLAYER_NAME_MAX, PLAYER_NAME_MAX)}
    fullText={seats.length < MAX_PARTY_PLAYERS ? t('tvLobby.setlist.tooMany', { count: max }) : undefined}
    onSelect={names => {
      if (getActivePartySession() !== session) throw new Error('stale_party');
      names.forEach(name => addPlayer(name));
      onAdded?.(names);
    }} />;
}
