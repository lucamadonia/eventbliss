// Browser-only adapter. No operating-system notification is sent.
type Notice = { id: number; body: string; extra: {slug:string;day:string} };
export const LocalNotifications = {
  pending: [] as Notice[],
  allowed: false,
  tapped: null as null | ((event:{notification:Notice})=>void),
  async checkPermissions() { return {display:this.allowed?'granted':'denied'}; },
  async requestPermissions() { return this.checkPermissions(); },
  async getPending() { return {notifications:[...this.pending]}; },
  async cancel({notifications}:{notifications:{id:number}[]}) {
    this.pending=this.pending.filter(n=>!notifications.some(p=>p.id===n.id));
  },
  async schedule({notifications}:{notifications:Notice[]}) { this.pending.push(...notifications); },
  async addListener(_event:string,callback:typeof LocalNotifications.tapped) {
    this.tapped=callback;
    return {remove:async()=>{ if (this.tapped===callback) this.tapped=null; }};
  },
};
