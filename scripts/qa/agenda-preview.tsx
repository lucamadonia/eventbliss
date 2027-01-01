import { useSearchParams } from 'react-router-dom';
import { EventReminders, ReminderSwitch } from '@/components/native/EventReminders';
import NativeEventSchedule from '@/pages/native/NativeEventSchedule';
import { PlannerTab } from '@/components/dashboard/PlannerTab';
import { supabase } from './party-play-client';
import { LocalNotifications } from '@capacitor/local-notifications';

const event = {id:'test-event',name:'Sommerfest',slug:'test-event',event_date:'2027-07-14',
  status:'planning',created_at:'2027-01-01',timezone:'Europe/Zurich',currency:'EUR'};
const people=Array.from({length:6},(_,i)=>({id:String(i),name:'Gast '+i, status:'confirmed',event_id:event.id}));
const fixture = {event, notifications:LocalNotifications, rows:[
  {title:'Apéro',start_time:'18:00',end_time:'18:45'},
  {title:'Abendessen',start_time:'19:00',end_time:'20:15'},
  {title:'Karaoke',start_time:'20:35',end_time:'21:30'},
].map((row,i)=>({...row,id:String(i),event_id:event.id,category:'party',day_date:event.event_date}))};
Object.assign(window,{agendaQA:fixture});
const from = supabase.from;
supabase.from = (table?:string) => {
  if (!['events','participants','schedule_activities'].includes(table || '')) return from(table);
  let single=false;
  const query = new Proxy({}, {get(_,key) {
    if (key==='then') {
      const data = table==='events' ? (single ? event : [event]) : table==='participants' ? people : [...fixture.rows];
      return (resolve:(result:{data:typeof data;error:null})=>void)=>resolve({data,error:null});
    }
    return (args:object)=>{
      if(key==='maybeSingle') single=true;
      if(key==='insert') fixture.rows.push({...args,id:String(fixture.rows.length)} as typeof fixture.rows[number]);
      return query;
    };
  }});
  return query;
};
const fetchOriginal=window.fetch.bind(window);
window.fetch = (url,init) => String(url).includes('/get-planner-data?')
  ? Promise.resolve(Response.json({activities:fixture.rows,comments:[]})) : fetchOriginal(url,init);

export default function AgendaQA() {
  const [params]=useSearchParams();
  const canManage=!params.has('guest');
  return <div className="flex h-dvh flex-col bg-background text-foreground">
    <EventReminders>
      <div className="p-4"><ReminderSwitch /></div>
      {params.has('web') ? <div className="overflow-auto p-4"><PlannerTab event={event} participants={people} canManage={canManage} /></div>
        : <NativeEventSchedule eventSlug={event.slug} eventName={event.name} agendaDay={params.get('agenda')}
           canManage={canManage} participants={people} currency="EUR" canRecordExpense={false} />}
    </EventReminders>
  </div>;
}
