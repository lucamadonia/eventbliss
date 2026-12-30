import { describe, expect, it } from 'vitest';
import { eventTime, planReminders, reminderChanges, REMINDER_LIMIT, type ReminderEvent } from './event-reminders';
import { fittingGames, gameWindows, minuteOfDay, previousDay, scheduledGame, scheduledGameLink, timeLabel } from './schedule-games';
import { playableGames } from './playable-games';

const day = '2027-07-14';
const event: ReminderEvent = { id: 'a', slug: 'summer', name: 'Sommerfest', status: 'planning', event_date: day, timezone: 'Europe/Zurich' };
const now = Date.parse(day + 'T04:00Z');
const activity = (start_time: string | null, title: string) => ({ day_date: day, event_id: event.id, start_time, title });
const busy = (start_time: string | null, end_time: string | null, day_date = day) => ({ day_date, start_time, end_time });

describe('Event and activity reminders', () => {
  it.each([
    ['2027-03-28', '02:30', 'Europe/Zurich', '01:30'],
    ['2027-03-28', '09:00', 'Europe/Zurich', '07:00'],
    ['2027-10-31', '02:30', 'Europe/Zurich', '00:30'],
    ['2027-10-31', '09:00', 'Europe/Zurich', '08:00'],
    ['2027-12-01', '09:00:00', 'America/New_York', '14:00'],
    ['2027-07-14', '09:00', 'America/New_York', '13:00'],
    ['2027-07-14', '09:00', 'Asia/Kathmandu', '03:15'],
    ['2027-07-14', '09:00', 'invalid', '07:00'],
  ])('converts %s %s in %s to %s UTC', (date, time, zone, utc) => {
    expect(eventTime(date, time, zone)).toBe(Date.parse(date + 'T' + utc + 'Z'));
  });

  it('orders multiple events and collapses simultaneous items within one event', () => {
    const other = { ...event, id: 'b', slug: 'birthday', timezone: 'America/New_York' };
    const plans = planReminders([other, event], [
      activity('11:00', 'Apéro'), activity('11:00:00', 'Bombe'), activity('11:00', 'Apéro'),
      activity(null, 'No time'), activity('09:00', 'Brunch'),
      {...activity('10:00','Quiz'), day_date:'2027-07-15'},
    ], now, 'Heute');
    expect(plans.map(p=>p.body)).toEqual(['Brunch', 'Apéro · Bombe', 'Heute', 'Quiz']);
    expect(plans[2].slug).toBe('birthday');
    expect(plans[3].day).toBe('2027-07-15');
  });

  it('never sends a second morning alert after an early start or replays elapsed slots', () => {
    expect(planReminders([event], [activity('07:00', 'Start')], Date.parse(day+'T06:00Z'), 'Heute')).toEqual([]);
    expect(planReminders([{...event,event_date:null}], [activity('13:00','Quiz')], now, 'Heute')).toHaveLength(1);
  });

  it('skips archived, cancelled, declined, deleted and finished events including activities', () => {
    for (const change of [{archived_at: day}, {status:'cancelled'}, {declined:true}, {deleted_at:day}, {status:'completed'}]) {
      expect(planReminders([{...event,...change}], [activity('15:00','Quiz')], now, 'Heute')).toEqual([]);
    }
  });

  it('keeps unchanged reminders, reschedules edits and removes only agenda items on sign-out', () => {
    const first = planReminders([event], [activity('12:00','Quiz')], now, 'Heute');
    const pending = reminderChanges(first, []).schedule;
    const foreign = { id: 120, title:'Other', body:'Timer' };
    expect(reminderChanges(first, pending)).toEqual({cancel:[],schedule:[],count:2});
    const second = planReminders([event], [activity('13:00','Quiz')], now, 'Heute');
    const diff = reminderChanges(second, [...pending, foreign]);
    expect(diff.cancel).toEqual([{id:pending[1].id}]);
    expect(diff.schedule).toHaveLength(1);
    expect(diff.schedule[0].schedule?.at?.getTime()).toBe(second[1].at);
    expect(reminderChanges([], [...pending,foreign]).cancel).toEqual(pending.map(({id})=>({id})));
  });

  it('keeps the earliest notifications, leaving room for other timers and refilling later', () => {
    const plans = planReminders(Array.from({length:80}, (_,i)=>({...event,slug:'event'+i})), [], now, 'Heute');
    const full = reminderChanges(plans, []);
    expect(full.count).toBe(REMINDER_LIMIT);
    const limited = reminderChanges(plans,Array.from({length:20},(_,id)=>({id, title:'Other',body:'Timer'})));
    expect(limited.count).toBe(44);
    const refill = reminderChanges(plans.slice(1),full.schedule.slice(1));
    expect(refill.schedule.at(-1)?.extra.slug).toBe(plans[REMINDER_LIMIT].slug);
  });
});

describe('Planning games in a timeline', () => {
  it('merges overlaps, adjacency and nested activities before proposing gaps', () => {
    const {gaps,available} = gameWindows(day, [busy('19:30','20:00'),busy('18:10','18:20'),busy('17:00','18:30'),
      busy('18:25','18:45'),busy('18:45','19:00'),busy(null,null)]);
    expect(gaps).toEqual([{ start:1140, end:1170 }]);
    expect(available(1140)).toBe(30);
    expect(available(1139)).toBe(0);
    expect(available(1170)).toBe(0);
    expect(available(1200)).toBeGreaterThan(0);
    expect(timeLabel(1140)).toBe('19:00');
    expect(minuteOfDay('24:00')).toBeUndefined();
  });

  it('respects overnight activities, unknown end times and date boundaries', () => {
    expect(previousDay('2028-03-01')).toBe('2028-02-29');
    const { gaps, available } = gameWindows(day, [busy('22:00','01:00',previousDay(day)),busy('01:30',null)]);
    expect(gaps).toEqual([{start:60,end:90}]);
    expect(available(30)).toBe(0);
    expect(available(100)).toBe(0);
    expect(gameWindows(day,[]).gaps).toEqual([]);
    expect(gameWindows(day,[]).available(1438)).toBe(1);
  });

  it('uses the game registry and rounds estimates up to whole minutes', () => {
    const game = playableGames.find(g=>g.id==='this-or-that')!;
    expect(fittingGames([game],5,6)).toEqual([{game,duration:6}]);
    expect(fittingGames([game],5,5)).toEqual([]);
    expect(fittingGames([game],game.maxPlayers+1,120)).toEqual([]);
    expect(fittingGames([game],game.minPlayers-1,120)).toEqual([]);
    expect(scheduledGame(scheduledGameLink(game.id))).toBe(game);
    expect(scheduledGame(scheduledGameLink('unknown'))).toBeUndefined();
    expect(scheduledGame('https://example.net/games/this-or-that')).toBeUndefined();
  });
});
