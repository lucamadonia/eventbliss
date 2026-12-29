import { identityStorage } from '../multiplayer/room-identity';

const invitation = /^#guest=([0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12})$/;

export function guestInvite(hash: string): string | undefined {
  return invitation.exec(hash)?.[1];
}

export function invitePath(code: string, token?: string) {
  const hash = token && guestInvite('#guest=' + token) ? '#guest=' + token : '';
  return '/party/join/' + code + hash;
}

export type WebSeat = { code: string; secret: string; name: string; requestId?: string };
const key = 'eventbliss.party.web-seat';

export function savedWebSeat(): WebSeat | undefined {
  try {
    const seat = JSON.parse(sessionStorage.getItem(key) || 'null');
    if (seat && /^[A-HJ-NP-Z2-9]{6}$/.test(seat.code) && /^[a-f0-9]{64}$/.test(seat.secret)
        && typeof seat.name === 'string') return seat;
  } catch { /* private browsing can disable storage */ }
}

export function rememberWebSeat(seat?: WebSeat) {
  try {
    const old = savedWebSeat();
    if (old && old.code !== seat?.code) identityStorage('browser:' + old.code)?.removeItem('eventbliss_room_identity');
    if (seat) sessionStorage.setItem(key, JSON.stringify(seat));
    else sessionStorage.removeItem(key);
  } catch { /* the current connection still works */ }
}

export function createWebSeat(code: string, name: string): WebSeat {
  const secret = Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, '0')).join('');
  return { code, name, secret };
}
