import { PushNotifications } from '@capacitor/push-notifications';
import { registerPlugin } from '@capacitor/core';
import { supabase } from '@/integrations/supabase/client';
import { isAndroid, isNative } from './platform';

const FirebaseStatus = registerPlugin<{ isConfigured(): Promise<{ configured: boolean }> }>('FirebaseStatus');
const installationKey = 'eventbliss:agenda-device';
type Plan = { account: string; locale: string; planned: {id:string; at:number}[] };
type Target = { eventId:string; day:string };
let current: Plan | undefined;
let token: string | undefined;
let writes = Promise.resolve();
let listening: Promise<void> | undefined;
let onTap: ((target: Target) => void) | undefined;
let queued: Target | undefined;

export function onAgendaTap(listener: (target: Target) => void) {
  onTap = listener;
  if (queued) listener(queued);
  queued = undefined;
  return () => { if (onTap === listener) onTap = undefined; };
}

async function register(plan: Plan, value: string) {
  const {data} = await supabase.auth.getSession();
  if (current !== plan || data.session?.user.id !== plan.account) return;
  const id = localStorage.getItem(installationKey) || crypto.randomUUID();
  localStorage.setItem(installationKey,id);
  const {error} = await supabase.rpc('register_agenda_device', {
    p_installation:id, p_platform:isAndroid() ? 'android' : 'ios', p_token:value,
    p_locale:plan.locale.split('-')[0].slice(0,12), p_planned:plan.planned,
  });
  if (error) throw error;
}

async function listen() {
  await PushNotifications.addListener('registration', ({value}) => {
    token = value;
    const plan = current;
    if (plan) writes = writes.then(() => register(plan,value)).catch(() => undefined);
  });
  await PushNotifications.addListener('registrationError', () => { token = undefined; });
  await PushNotifications.addListener('pushNotificationActionPerformed', ({notification}) => {
    const data = notification.data;
    if (data?.kind !== 'agenda' || typeof data.eventId !== 'string' ||
      typeof data.day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(data.day)) return;
    const target = { eventId:data.eventId,day:data.day };
    if (onTap) onTap(target);
    else queued = target;
  });
}

// Keep local notifications independent of network and provider availability.
// A failed revocation retains the installation capability for the next retry.
export function syncAgendaDevice(plan?: Plan) {
  if (!isNative()) return;
  current = plan;
  writes = writes.then(async () => {
    if (!plan) {
      const id = localStorage.getItem(installationKey);
      if (id) {
        const {error} = await supabase.rpc('revoke_agenda_device',{p_installation:id});
        if (!error) localStorage.removeItem(installationKey);
      }
      token = undefined;
      return;
    }
    if (current !== plan) return;
    if (isAndroid() && !(await FirebaseStatus.isConfigured()).configured) return;
    if ((await PushNotifications.checkPermissions()).receive !== 'granted') {
      if (current === plan) syncAgendaDevice();
      return;
    }
    await (listening ??= listen());
    if (token) await register(plan,token);
    else if (current === plan) await PushNotifications.register();
  }).catch(() => undefined);
}
