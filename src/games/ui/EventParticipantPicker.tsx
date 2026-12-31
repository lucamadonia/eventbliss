import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { X, Calendar, Users, Check, Loader2, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { NativeOverlayPortal } from '@/components/native/NativeOverlayPortal';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
import { useAuthContext } from "@/components/auth/auth-context";
import { useBackGuard } from '@/lib/back-guard';
import { importChoices, selectedGuests, type EventSeat, type Participant } from './event-import';

interface EventRow { id: string; name: string; honoree_name: string | null; event_type: string | null }
interface Props {
  open: boolean;
  onClose: () => void;
  onSelect: (names: string[]) => void | Promise<void>;
  accent?: string;
  taken?: readonly EventSeat[];
  remaining: number;
  nameLimit?: number;
  hint?: string;
}

// Reset the entire selection on close or account change, even during a slow request.
export function EventParticipantPicker(props: Props) {
  const { user, isLoading } = useAuthContext();
  if (!props.open) return null;
  return <Picker key={user?.id ?? 'guest'} {...props} userId={user?.id} pending={isLoading} />;
}

function Picker({ onClose, onSelect, userId, pending, taken = [], remaining, nameLimit, hint, accent = '#a78bfa' }:
  Props & { userId?: string; pending: boolean }) {
  const { t } = useTranslation();
  const reduced = useReducedMotion();
  const [events, setEvents] = useState<EventRow[]>([]);
  const [event, setEvent] = useState<EventRow | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [selection, setSelection] = useState<Set<string> | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const submitting = useRef(false);

  useEffect(() => {
    if (!userId || pending) return;
    let active = true;
    async function load(owner: string) {
      try {
        if (event) {
          const result = await supabase.from('participants').select('id, name').eq('event_id', event.id);
          if (result.error) throw result.error;
          if (active) setParticipants(result.data ?? []);
        } else {
          const result = await supabase.from('events').select('id, name, honoree_name, event_type')
            .eq('created_by', owner).is('deleted_at', null).order('created_at', { ascending: false });
          if (result.error) throw result.error;
          if (active) setEvents(result.data ?? []);
        }
      } catch {
        if (active) setFailed(true);
      } finally {
        if (active) setLoading(false);
      }
    }
    void load(userId);
    return () => { active = false; };
  }, [userId, pending, event, retry]);

  const change = (next: EventRow | null) => {
    setFailed(false);
    setSaveError(false);
    setSelection(null);
    setParticipants([]);
    setLoading(true);
    setEvent(next);
  };
  const back = () => { if (!submitting.current) { if (event) change(null); else onClose(); } };
  useBackGuard(() => { back(); return true; });
  useEffect(() => {
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape' && !submitting.current) onClose(); };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [onClose]);

  const choices = importChoices(participants, taken, nameLimit);
  const selected = selectedGuests(choices, selection, remaining);
  const checked = new Set(selected.map(p => p.id));
  const confirm = async () => {
    if (!selected.length || submitting.current || pending || !userId) return;
    submitting.current = true;
    setSaving(true);
    setSaveError(false);
    try {
      await onSelect(selected.map(p => p.name));
      onClose();
    } catch {
      setSaveError(true);
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  };

  const row = 'flex min-h-12 w-full items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-start hover:border-[var(--accent)]/50 disabled:opacity-50';
  const notice = 'py-6 text-center text-sm text-gray-300';
  return (
    <NativeOverlayPortal>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: reduced ? 0 : .14 }}
        className="fixed inset-0 z-[200] flex items-end justify-center bg-black/70 sm:items-center sm:p-6"
        onClick={() => { if (!saving) onClose(); }}>
        <motion.div role="dialog" aria-modal="true" aria-labelledby="event-picker-heading" data-testid="event-picker"
          initial={reduced ? false : { y: 24 }} animate={{ y: 0 }} transition={{ duration: .22, ease: [.23, 1, .32, 1] }}
          onClick={e => e.stopPropagation()} style={{ ['--accent' as string]: accent }}
          className="flex max-h-[85dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-white/10 bg-[#14101f] text-white sm:max-w-md sm:rounded-3xl">
          <div className="flex shrink-0 items-center gap-3 border-b border-white/10 px-5 py-3">
            {event ? <Users className="h-5 w-5 text-[var(--accent)]" /> : <Calendar className="h-5 w-5 text-[var(--accent)]" />}
            <div className="min-w-0 flex-1">
              <h3 id="event-picker-heading" className="font-bold">{t(event ? 'games.importPicker.selectParticipants' : 'games.importPicker.selectEvent')}</h3>
              {event && <p className="truncate text-sm text-gray-300">{event.name || event.honoree_name}</p>}
            </div>
            <button type="button" disabled={saving} onClick={onClose} className="grid h-11 w-11 place-items-center rounded-xl bg-white/5" aria-label={t('games.importPicker.close')}>
              <X className="h-5 w-5" />
            </button>
          </div>
          <div key={event?.id} className="min-h-0 space-y-2 overflow-y-auto overscroll-contain p-4">
            {hint && <p className="mb-3 text-sm text-gray-300">{hint}</p>}
            {pending || (userId && loading) ? <div role="status" className="grid place-items-center py-10"><Loader2 className="h-6 w-6 animate-spin text-[var(--accent)]" /></div>
              : !userId ? <p className={notice}>{t('games.importPicker.loginRequired')}</p>
              : failed ? <div className={notice}>
                <p role="alert">{t(event ? 'games.importPicker.errParticipants' : 'games.importPicker.errEvents')}</p>
                <button type="button" className="mt-2 min-h-11 px-4 text-[var(--accent)]" onClick={() => { change(event); setRetry(n => n + 1); }}>{t('common.retry')}</button>
              </div>
              : !event ? (!events.length ? <p className={notice}>{t('games.importPicker.noEvents')}</p>
                : events.map(ev => <button key={ev.id} type="button" className={row} onClick={() => change(ev)}>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{ev.name || ev.honoree_name || t('games.importPicker.eventFallback')}</span>
                    {ev.event_type && <span className="text-xs capitalize text-gray-400">{ev.event_type}</span>}
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-gray-500 rtl:rotate-180" />
                </button>))
              : !choices.length ? <p className={notice}>{t('games.importPicker.noParticipants')}</p>
              : choices.map(p => {
                const on = checked.has(p.id);
                return <button key={p.id} type="button" aria-pressed={on} className={row}
                  disabled={saving || !!p.reason || (!on && checked.size >= remaining)}
                  onClick={() => {
                    const next = new Set(checked);
                    if (on) next.delete(p.id); else next.add(p.id);
                    setSelection(next);
                  }}>
                  <span className={cn('grid h-6 w-6 shrink-0 place-items-center rounded-md border-2',
                    on ? 'border-[var(--accent)] bg-[var(--accent)]' : 'border-gray-600')}>
                    {on && <Check className="h-4 w-4 text-[#15111f]" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{p.name}</span>
                    {p.reason && <span className="text-xs text-gray-300">{p.reason === 'long' ? t('games.importPicker.tooLong', { count: nameLimit }) : t('games.importPicker.duplicate')}</span>}
                  </span>
                </button>;
              })}
          </div>
          <div className="shrink-0 px-4" style={{ paddingBottom: 'calc(.85rem + env(safe-area-inset-bottom, 0px))' }}>
            {event && <>
              {saveError && <p role="alert" className="pb-2 text-sm text-red-200">{t('games.importPicker.saveError')}</p>}
              {choices.length > remaining && <p className="pb-2 text-center text-xs text-gray-300">{t('tvLobby.setlist.tooMany', { count: remaining })}</p>}
              <div className="flex items-center gap-3 border-t border-white/10 pt-3">
                <button type="button" onClick={back} disabled={saving} className="min-h-11 rounded-xl bg-white/5 px-4 text-sm font-semibold">{t('games.importPicker.back')}</button>
                <button type="button" data-testid="event-import-confirm" onClick={confirm} disabled={!checked.size || saving || pending || loading}
                  className="flex min-h-11 flex-1 items-center justify-center rounded-xl bg-[var(--accent)] px-2 font-bold text-[#100e18] disabled:opacity-40">
                  {saving ? <Loader2 className="h-5 w-5 animate-spin" /> : t('games.importPicker.confirm', { count: checked.size })}
                </button>
              </div>
            </>}
          </div>
        </motion.div>
      </motion.div>
    </NativeOverlayPortal>
  );
}

export default EventParticipantPicker;
