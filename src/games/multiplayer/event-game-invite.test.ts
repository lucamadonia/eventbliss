import { afterEach, describe, expect, it, vi } from 'vitest';
import type { TFunction } from 'i18next';
import type { GameRoom } from './room-types';
import { ANDROID_STORE, IOS_STORE, backAtHostingEvent, eventGameMessage, eventRoundFor, plannedGames, rememberEventRound } from './event-game-invite';
import { shareGameMessage } from './share-game-message';

const round = { eventId:'event', dashboardPath:'/e/example/dashboard', organizer:'host', name:'Sommerfest', date:'2027-07-14',
  roomCode:'YCRE72', sessionId:'session', note:'  Pizza um 19 Uhr  ' };
const room: GameRoom = { roomCode:'YCRE72', gameId:'bomb', sessionId:'session', status:'lobby',
  hostId:'me', players:[], participantIds:[], settings:{ selectedGameIds:['bomb','taboo','bomb','missing'] } };
const t = ((key:string, args?:Record<string,string>) => args?.code || args?.games || key) as TFunction;

describe('event game invitations', () => {
  it('only associates the host with this exact live lobby', () => {
    rememberEventRound(round);
    expect(eventRoundFor(room,'host')).toEqual(round);
    expect(backAtHostingEvent(room,round.dashboardPath)).toBe(true);
    expect(backAtHostingEvent(room,'/e/other/dashboard')).toBe(false);
    expect(backAtHostingEvent({...room,status:'playing'},round.dashboardPath)).toBe(false);
    expect(eventRoundFor(null,'host')).toBeUndefined();
    expect(eventRoundFor(room,'guest')).toBeUndefined();
    expect(eventRoundFor({...room,sessionId:'new'},'host')).toBeUndefined();
    expect(eventRoundFor({...room,roomCode:'K7QM4X'},'host')).toBeUndefined();
    expect(eventRoundFor({...room,status:'finished'},'host')).toBeUndefined();
    expect(eventRoundFor({...room,settings:{controllerParty:true}},'host')).toBeUndefined();
  });
  it('uses the live selection in order and never shares participant or event credentials', () => {
    expect(plannedGames(room).map(g=>g.id)).toEqual(['bomb','taboo']);
    const input = {...round, access_code:'private', slug:'private-link', participants:['Private User']};
    const message = eventGameMessage(input,room,'https://event-bliss.com',t,'de');
    expect(message).toContain('Sommerfest · 14. Juli 2027');
    expect(message).toContain('Pizza um 19 Uhr');
    expect(message).not.toMatch(/private/i);
    expect(message.match(/https:\/\/\S+/g)).toEqual(['https://event-bliss.com/games?room=YCRE72', IOS_STORE, ANDROID_STORE]);
    const changed = eventGameMessage({...round,date:null,note:''},{...room,gameId:'headup',settings:{}},'https://event-bliss.com',t,'de');
    expect(changed).not.toMatch(/undefined|Invalid Date|Pizza|\.bomb/);
    expect(changed).toContain('Sommerfest\n');
  });
});

describe('sharing an invitation', () => {
  afterEach(()=>{ vi.unstubAllGlobals(); });
  it('delivers the exact preview and never copies a dismissed share',async()=>{
    const writeText=vi.fn();
    const share=vi.fn().mockRejectedValue(Object.assign(new Error('dismissed'),{name:'AbortError'}));
    vi.stubGlobal('navigator',{share,clipboard:{writeText}});
    expect(await shareGameMessage('preview')).toBe('cancelled');
    expect(share).toHaveBeenCalledWith({title:'EventBliss',text:'preview'});
    expect(writeText).not.toHaveBeenCalled();
    expect(await shareGameMessage('YCRE72',true)).toBe('copied');
    expect(writeText).toHaveBeenCalledWith('YCRE72');
  });
  it('copies the complete message without a share sheet and reports unavailable clipboard',async()=>{
    const writeText=vi.fn();
    vi.stubGlobal('navigator',{clipboard:{writeText}});
    expect(await shareGameMessage('all links')).toBe('copied');
    expect(writeText).toHaveBeenCalledWith('all links');
    vi.stubGlobal('navigator',{});
    expect(await shareGameMessage('all links')).toBe('failed');
  });
});
