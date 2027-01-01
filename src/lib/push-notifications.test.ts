import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  permission: "granted",
  account: "account-a",
  listeners: new Map<string, (event: unknown) => void>(),
  register: vi.fn(),
  rpc: vi.fn(),
}));
vi.mock("@capacitor/core", () => ({ registerPlugin: () => ({}) }));
vi.mock("./platform", () => ({ isNative: () => true, isAndroid: () => false }));
vi.mock("@capacitor/push-notifications", () => ({
  PushNotifications: {
    addListener: (name: string, handler: (event: unknown) => void) => mocks.listeners.set(name, handler),
    checkPermissions: async () => ({ receive: mocks.permission }),
    register: mocks.register,
  },
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getSession: async () => ({ data: { session: { user: { id: mocks.account } } } }) },
    rpc: mocks.rpc,
  },
}));

const plan = { account: "account-a", locale: "de-CH", planned: [{ id: "event", at: 123 }] };
const registration = () => mocks.listeners.get("registration")?.({ value: "a".repeat(64) });

describe("agenda device lifecycle", () => {
  beforeEach(() => {
    vi.resetModules();
    const storage = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => storage.get(key),
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key),
    });
    mocks.permission = "granted";
    mocks.account = plan.account;
    mocks.listeners.clear();
    mocks.register.mockReset();
    mocks.rpc.mockReset().mockResolvedValue({ error: null });
  });

  it("binds a token to the current session, retries revocation and ignores late callbacks", async () => {
    const { syncAgendaDevice } = await import("./push-notifications");
    syncAgendaDevice(plan);
    await vi.waitFor(() => expect(mocks.register).toHaveBeenCalledOnce());
    registration();
    await vi.waitFor(() => expect(mocks.rpc).toHaveBeenCalledOnce());
    const id = localStorage.getItem("eventbliss:agenda-device");
    expect(id).toBeTruthy();
    expect(mocks.rpc).toHaveBeenCalledWith("register_agenda_device", {
      p_installation: id, p_platform: "ios", p_planned: plan.planned, p_locale: "de", p_token: "a".repeat(64),
    });
    mocks.rpc.mockResolvedValueOnce({ error: "offline" });
    syncAgendaDevice();
    registration();
    await vi.waitFor(() => expect(mocks.rpc).toHaveBeenCalledTimes(2));
    expect(localStorage.getItem("eventbliss:agenda-device")).toBe(id);
    syncAgendaDevice();
    await vi.waitFor(() => expect(mocks.rpc).toHaveBeenCalledTimes(3));
    expect(mocks.rpc).toHaveBeenLastCalledWith("revoke_agenda_device", { p_installation: id });
    expect(localStorage.getItem("eventbliss:agenda-device")).toBeFalsy();
  });

  it("rejects a registration when the user has switched accounts", async () => {
    const { syncAgendaDevice } = await import("./push-notifications");
    syncAgendaDevice(plan);
    await vi.waitFor(() => expect(mocks.register).toHaveBeenCalledOnce());
    mocks.account = "account-b";
    registration();
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("never registers without permission", async () => {
    const { syncAgendaDevice } = await import("./push-notifications");
    mocks.permission = "denied";
    syncAgendaDevice(plan);
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(mocks.register).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("delivers a cold-start agenda tap once and ignores unrelated notifications", async () => {
    const { onAgendaTap, syncAgendaDevice } = await import("./push-notifications");
    syncAgendaDevice(plan);
    await vi.waitFor(() => expect(mocks.register).toHaveBeenCalledOnce());
    const tap = mocks.listeners.get("pushNotificationActionPerformed")!;
    const target = { eventId: "e", day: "2027-01-03" };
    tap({ notification: { data: { ...target, kind: "agenda" } } });
    const callback = vi.fn();
    onAgendaTap(callback)();
    onAgendaTap(callback);
    tap({ notification: { data: { ...target, kind: "other" } } });
    expect(callback).toHaveBeenCalledExactlyOnceWith(target);
  });
});
