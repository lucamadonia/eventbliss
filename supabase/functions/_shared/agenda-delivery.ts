export interface Delivery {
  receipt: string;
  platform: 'ios' | 'android';
  token: string;
  locale: string;
  event_id: string;
  day: string;
  due: string;
}

const messages: Record<string,string> = {
  de: 'Dein Termin beginnt. Öffne den Ablauf für Details.',
  en: 'Your event is starting. Open the schedule for details.',
  fr: 'C’est le moment. Consulte le programme pour les détails.',
  es: 'Es la hora. Abre el programa para ver los detalles.',
  it: 'È il momento. Apri il programma per i dettagli.',
  pt: 'Chegou a hora. Consulta o programa para saber mais.',
  pl: 'Już czas. Otwórz harmonogram, aby zobaczyć szczegóły.',
  nl: 'Het is zover. Open het programma voor meer informatie.',
  tr: 'Etkinlik zamanı. Ayrıntılar için programı aç.',
  ar: 'حان الموعد. افتح الجدول لمعرفة التفاصيل.',
};

export function pushPayload(job: Delivery) {
  const alert = { title: 'EventBliss', body: messages[job.locale] || messages.en };
  const data = { kind: 'agenda', eventId: job.event_id, day: job.day };
  const collapse = job.event_id + '-' + Date.parse(job.due);
  return job.platform === 'ios'
    ? { aps: { alert, sound: 'default' }, ...data }
    : { message: { token: job.token, data, notification: alert,
        android: { ttl: '120s', notification: { tag: collapse } } } };
}

export async function sendReminder(job: Delivery, bearer: string, project: string, sandbox: boolean, post = fetch) {
  const apple = job.platform === 'ios';
  const base = sandbox ? 'https://api.sandbox.push.apple.com' : 'https://api.push.apple.com';
  const url = apple ? base + '/3/device/' + encodeURIComponent(job.token) :
    'https://fcm.googleapis.com/v1/projects/' + encodeURIComponent(project) + '/messages:send';
  const headers = new Headers({ authorization: 'Bearer ' + bearer, 'content-type': 'application/json' });
  if (apple) {
    headers.set('apns-topic', 'app.eventbliss');
    headers.set('apns-push-type','alert');
    headers.set('apns-collapse-id',job.event_id + '-' + Date.parse(job.due));
    headers.set('apns-expiration',String(Math.floor(Date.parse(job.due)/1000)+600));
  }
  const response = await post(url, { method:'POST', headers, body: JSON.stringify(pushPayload(job)),
    redirect: 'error', signal: AbortSignal.timeout(6000) });
  if (response.ok) {
    await response.body?.cancel();
    return 'sent';
  }
  const result = await response.json().catch(() => null);
  // Never drop a device on a provider auth/configuration error.
  if (apple ? response.status === 410 && result?.reason === 'Unregistered'
    : response.status === 404 && result?.error?.details?.some((d: { errorCode?: string }) => d.errorCode === 'UNREGISTERED')) {
    return 'invalid';
  }
  return 'retry';
}
