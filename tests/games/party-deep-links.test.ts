import { describe, expect, it } from 'vitest';
import { scannedInvitation } from '@/lib/qr-invitation';
import { deepLinkTarget } from '@/lib/deep-links';

describe('native party invitations', () => {
  it('preserves party route for universal and app links', () => {
    expect(deepLinkTarget('https://event-bliss.com/party/join/ABCDEF')).toBe('/party/join/ABCDEF');
    expect(deepLinkTarget('eventbliss://party/join/ABCDEF')).toBe('/party/join/ABCDEF');
  });
  it('keeps only a valid guest pass on the invited party, including in-app scans', () => {
    const hash = '#guest=bea42eca-45a9-422a-9c0f-1530b8d5f021';
    const path = '/party/join/ABCDEF?lang=de';
    for (const base of ['https://event-bliss.com', 'eventbliss:/', 'app.eventbliss://']) {
      expect(scannedInvitation(base + path + hash)).toEqual({ kind: 'route', path: path + hash });
      expect(deepLinkTarget(base + path + hash + '&token=private')).toBe(path);
      expect(deepLinkTarget(base + '/create' + hash)).toBe('/create');
    }
    expect(scannedInvitation('https://other.invalid' + path + hash)).toBeNull();
    expect(scannedInvitation('ABCDEF')).toEqual({ kind: 'code', code: 'ABCDEF' });
  });
  it('retains the legacy room parameter in the native game stack', () => {
    expect(deepLinkTarget('https://event-bliss.com/games?room=ABCDEF&lang=de')).toBe('/games/bomb?room=ABCDEF&lang=de');
    expect(deepLinkTarget('eventbliss://join?code=ABCDEF&token=invite')).toBe('/join?code=ABCDEF&token=invite');
    expect(deepLinkTarget('app.eventbliss:///auth?type=recovery&code=private')).toBe('/auth?type=recovery');
  });
  it('ignores foreign origins and Spotify callbacks', () => {
    expect(deepLinkTarget('https://example.org/party/join/ABCDEF')).toBeNull();
    expect(deepLinkTarget('eventbliss://spotify-callback?token=private')).toBeNull();
    expect(deepLinkTarget('not-a-url')).toBeNull();
  });
});
