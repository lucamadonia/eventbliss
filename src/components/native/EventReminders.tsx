import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { App } from '@capacitor/app';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Bell, BellRing } from 'lucide-react';
import { useAuthContext } from "@/components/auth/auth-context";
import { useMyEvents } from '@/hooks/useMyEvents';
import { onAgendaTap, syncAgendaDevice } from '@/lib/push-notifications';
import { supabase } from '@/integrations/supabase/client';
import { planReminders, reminderChanges, reminderEligible, REMINDER_KIND, type ReminderActivity } from '@/lib/event-reminders';

const key = (account: string) => 'eventbliss:agenda:' + account;
function preference(account: string) {
  try { return account && localStorage.getItem(key(account)); } catch { return null; }
}

const controls = createContext<{
  enabled: boolean; busy: boolean; status: string; toggle: () => void;
  offerPush: boolean; push: boolean; togglePush: () => void;
} | null>(null);

// The native queue belongs to the device. Serialize changes across refresh,
// sign-out and rapid account switches, leaving other notification types alone.
let writes = Promise.resolve();
async function reconcile(plans: ReturnType<typeof planReminders>) {
  const { notifications } = await LocalNotifications.getPending();
  const changes = reminderChanges(plans, notifications);
  if (changes.cancel.length) await LocalNotifications.cancel({ notifications: changes.cancel });
  if (changes.schedule.length) await LocalNotifications.schedule({ notifications: changes.schedule });
  return changes.count;
}

export function EventReminders({ children }: { children: ReactNode }) {
  const { user, isLoading } = useAuthContext();
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const client = useQueryClient();
  const account = user?.id ?? '';
  const [revision, refresh] = useState(0);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [target, setTarget] = useState<{ slug?: string; eventId?: string; day: string }>();
  const choice = preference(account);
  const enabled = choice === 'on' || choice === 'push';
  // An existing opt-in for local reminders doesn't authorize token uploads.
  const offerPush = enabled && !user?.is_anonymous && import.meta.env.VITE_AGENDA_PUSH_ENABLED === 'true';
  const push = offerPush && choice === 'push';
  useEffect(() => onAgendaTap(setTarget), []);
  useEffect(() => {
    if (!isLoading && !push) syncAgendaDevice();
    return () => { if (push) syncAgendaDevice(); };
  }, [account, push, isLoading]);
  useEffect(() => { setStatus(''); }, [account]);
  const { events, isLoading: loadingEvents, isError } = useMyEvents(enabled);
  const eligible = useMemo(() => events.filter(reminderEligible), [events]);
  const ids = useMemo(() => eligible.map(e => e.id).sort(), [eligible]);
  const schedule = useQuery({
    queryKey: ['agenda-reminders', account, ids],
    enabled: enabled && !loadingEvents && !isError && ids.length > 0,
    queryFn: async () => {
      const results: ReminderActivity[] = [];
      const from = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
      for (let i = 0; i < ids.length; i += 75) {
        for (let offset = 0; ; offset += 500) {
          const { data, error } = await supabase.from('schedule_activities')
            .select('event_id,day_date,start_time,title').in('event_id',ids.slice(i,i+75))
            .gte('day_date',from).not('start_time','is',null)
            .order('day_date').order('start_time').order('id').range(offset,offset+499);
          if (error) throw error;
          results.push(...data);
          if (data.length < 500) break;
        }
      }
      return results;
    },
  });

  useEffect(() => {
    const listener = LocalNotifications.addListener('localNotificationActionPerformed', ({notification}) => {
      const extra = notification.extra;
      if (extra?.kind === REMINDER_KIND && typeof extra.slug === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(extra.day)) {
        setTarget({ slug: extra.slug, day: extra.day });
      }
    });
    return () => { void listener.then(l => l.remove()).catch(() => undefined); };
  }, []);
  useEffect(() => {
    if (!target || isLoading || loadingEvents) return;
    const event = eligible.find(e => target.eventId ? e.id === target.eventId : e.slug === target.slug);
    if (enabled && event) {
      navigate('/e/' + encodeURIComponent(event.slug) + '/dashboard?agenda=' + target.day);
    }
    setTarget(undefined);
  }, [target, eligible, navigate, enabled, isLoading, loadingEvents]);

  useEffect(() => {
    if (!enabled) return;
    const sync = () => {
      void client.invalidateQueries({queryKey:['my-events',account]});
      void client.invalidateQueries({queryKey:['agenda-reminders',account]});
      refresh(x => x+1);
    };
    const listener = App.addListener('appStateChange', state => { if (state.isActive) sync(); });
    const timer = window.setInterval(() => {
      if (!document.hidden) sync();
    }, 5 * 60_000);
    window.addEventListener('eventbliss:agenda-change', sync);
    return () => {
      window.removeEventListener('eventbliss:agenda-change', sync);
      window.clearInterval(timer);
      void listener.then(l => l.remove()).catch(() => undefined);
    };
  }, [enabled, account, client]);

  useEffect(() => {
    if (isLoading) return;
    let stale = false;
    writes = writes.then(async () => {
      if (stale) return;
      const owner = localStorage.getItem('eventbliss:agenda-owner');
      if (!enabled || (owner && owner !== account)) {
        if (owner) {
          await reconcile([]);
          localStorage.removeItem('eventbliss:agenda-owner');
        }
        if (!enabled || stale) return;
      }
      if (isError || schedule.isError) { setStatus(t('agenda.syncError')); return; }
      if (loadingEvents || (ids.length && !schedule.data)) return;
      if ((await LocalNotifications.checkPermissions()).display !== 'granted') {
        if (!stale) syncAgendaDevice();
        if (!stale) setStatus(t('agenda.denied'));
        return;
      }
      if (stale) return;
      localStorage.setItem('eventbliss:agenda-owner',account);
      const plans = planReminders(eligible,schedule.data ?? [],Date.now(),t('agenda.today'));
      const count = await reconcile(plans);
      if (!stale && push) {
        const bySlug = new Map(eligible.map(e => [e.slug,e.id]));
        syncAgendaDevice({account, locale:i18n.language, planned:plans.slice(0,count).map(p => ({
          id:bySlug.get(p.slug)!, at:p.at,
        }))});
      }
      if (!stale) setStatus(t('agenda.scheduled',{ count, total: plans.length }));
    }).catch(() => { if (!stale) setStatus(t('agenda.syncError')); });
    return () => { stale = true; };
  }, [isLoading,account,enabled,eligible,ids,loadingEvents,isError,schedule.data,schedule.isError,schedule.dataUpdatedAt,revision,t,i18n.language,push]);

  function togglePush() {
    if (!offerPush || busy) return;
    try {
      localStorage.setItem(key(account), push ? 'on' : 'push');
      refresh(x => x+1);
    } catch { setStatus(t('agenda.syncError')); }
  }

  async function toggle() {
    if (!account || busy) return;
    setBusy(true);
    try {
      if (!enabled && (await LocalNotifications.requestPermissions()).display !== 'granted') {
        setStatus(t('agenda.denied'));
        return;
      }
      if (enabled) localStorage.removeItem(key(account));
      else localStorage.setItem(key(account),'on');
      setStatus('');
      refresh(x => x+1);
    } catch { setStatus(t('agenda.syncError')); }
    finally { setBusy(false); }
  }
  return <controls.Provider value={{ enabled, busy, status, toggle, offerPush, push, togglePush }}>{children}</controls.Provider>;
}

export function ReminderSwitch() {
  const control = useContext(controls);
  const { t } = useTranslation();
  if (!control) return null;
  const {enabled,busy,status,toggle} = control;
  const Icon = enabled ? BellRing : Bell;
  return <div className="rounded-2xl border border-primary/20 bg-primary/5 p-3">
    <button type="button" role="switch" aria-checked={enabled} disabled={busy} data-testid="agenda-toggle" onClick={toggle}
      className="flex min-h-11 w-full items-center gap-3 text-start">
      <Icon aria-hidden className="h-5 w-5 shrink-0 text-primary" />
      <strong className="flex-1 text-sm">{t('agenda.reminders')}</strong>
      <span className={'flex h-7 w-12 shrink-0 items-center rounded-full p-1 ' + (enabled ? 'justify-end bg-primary' : 'bg-muted-foreground/50')}>
        <span className="h-5 w-5 rounded-full bg-white shadow-sm" />
      </span>
    </button>
    <p className="text-xs leading-relaxed text-muted-foreground">{t('agenda.info')}</p>
    {control.offerPush && <label className="mt-2 flex min-h-11 cursor-pointer items-center gap-3 border-t border-border pt-2 text-sm">
      <input type="checkbox" className="size-5 shrink-0 accent-primary" data-testid="agenda-remote"
        checked={control.push} disabled={busy} onChange={control.togglePush} />
      {t('agenda.remote')}
    </label>}
    {status && <p role="status" className="mt-1 text-xs">{status}</p>}
  </div>;
}
