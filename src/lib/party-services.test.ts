import { describe, expect, it, vi } from "vitest";
import { PARTY_PASS_ID, passReceipt, subscriptionPlan } from "../../supabase/functions/_shared/party-pass";
import { pushPayload, sendReminder, type Delivery } from "../../supabase/functions/_shared/agenda-delivery";

const account = "01234567-1234-1234-1234-123456789abc";
const event = {
  product_id: PARTY_PASS_ID, app_user_id: account, transaction_id: "one",
  store: "APP_STORE", environment: "PRODUCTION", type: "NON_RENEWING_PURCHASE", purchased_at_ms: 1720000000000,
};
describe("Party pass routing", () => {
  it("uses the original transaction and purchase time on delayed delivery", () => {
    expect(passReceipt(event)).toEqual({ p_account:account, p_store:"APP_STORE", p_environment:"PRODUCTION",
      p_transaction:"one", p_purchased_at:new Date(event.purchased_at_ms).toISOString(), p_revoke:false });
    expect(passReceipt({...event, store:"PLAY_STORE"})?.p_store).toBe("PLAY_STORE");
  });
  it("does not grant lifetime or substitute an unrecognized product", () => {
    expect(subscriptionPlan(PARTY_PASS_ID)).toBeNull();
    expect(subscriptionPlan("other_lifetime")).toBeNull();
    expect(subscriptionPlan("eventbliss_premium_lifetime")).toBe("lifetime");
    expect(subscriptionPlan("eventbliss_premium_monthly:standard")).toBe("monthly");
    expect(subscriptionPlan("eventbliss_premium_lifetime:base")).toBeNull();
  });
  it.each([{store:"OTHER"},{type:"INITIAL_PURCHASE"},{environment:"SANDBOX"},{app_user_id:"anonymous"},
    {purchased_at_ms:Date.now()+3600000},{purchased_at_ms:null},{transaction_id:""},{product_id:"other"}])("ignores invalid grant %j", patch => {
    expect(passReceipt({...event,...patch})).toBeNull();
  });
  it("allows explicit sandbox testers and revokes even after an account is unlinked", () => {
    expect(passReceipt({...event,environment:"SANDBOX"},account)?.p_environment).toBe("SANDBOX");
    expect(passReceipt({...event,type:"CANCELLATION",app_user_id:null})?.p_revoke).toBe(true);
  });
});

const job: Delivery = {receipt:"worker-only",platform:"ios",event_id:account,day:"2026-12-30",
  due:"2026-12-30T09:00:00Z",locale:"de",token:"test-device"};
describe("Agenda push provider adapters", () => {
  it("sends a generic notification and safe agenda target over APNs", async () => {
    const post = vi.fn(async (_url: string, _init: RequestInit) => new Response(null));
    expect(await sendReminder(job,"secret","",false,post)).toBe("sent");
    const [url, init] = post.mock.calls[0];
    expect(url).toBe("https://api.push.apple.com/3/device/test-device");
    expect(new Headers(init.headers).get("apns-topic")).toBe("app.eventbliss");
    expect(JSON.parse(String(init.body))).toEqual(pushPayload(job));
    expect(String(init.body)).not.toMatch(/secret|worker-only|test-device/);
  });
  it("sends FCM v1 with the same destination and no account data", async () => {
    const post = vi.fn(async (_url: string, _init: RequestInit) => new Response("{}"));
    await sendReminder({...job, platform:"android"},"secret","test-project",false,post);
    const [url, init] = post.mock.calls[0];
    expect(url).toBe("https://fcm.googleapis.com/v1/projects/test-project/messages:send");
    expect(JSON.parse(String(init.body)).message.data).toEqual({kind:"agenda",eventId:account,day:job.day});
  });
  it("keeps tokens on transient errors and retires only confirmed unregistrations", async () => {
    const respond = (status:number, body:object) => async () => new Response(JSON.stringify(body),{status});
    expect(await sendReminder(job,"","",true,respond(403,{}))).toBe("retry");
    expect(await sendReminder(job,"","",false,respond(410,{reason:"Unregistered"}))).toBe("invalid");
    expect(await sendReminder({...job,platform:"android"},"","p",false,
      respond(404,{error:{details:[{errorCode:"UNREGISTERED"}]}}))).toBe("invalid");
  });
});
