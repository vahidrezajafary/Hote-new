import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_HOTEL } from "./hotel-settings";
import { EMPTY_SETUP } from "./setup-rules";
const mock = vi.hoisted(() => ({
  allowed: true,
  version: 1, activatedAt: null as string|null, conflict: false,
  cfg: {} as Record<string, unknown>,
  saved: null as any,
}));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => ({
    inputValidator: (validate: (x: unknown) => unknown) => ({
      handler:
        (fn: (x: any) => unknown) =>
        ({ data }: any) =>
          fn({ data: validate(data) }),
    }),
  }),
}));
vi.mock("./launch.server", () => ({launchState:async()=>({revision:mock.version,activated_at:mock.activatedAt})}));
vi.mock("./installation.functions", () => ({
  installer: async () => {
    if (!mock.allowed) throw Error("Forbidden");
    const records = (table: string) =>
      table === "app_config"
        ? [
            { id: "main", data: mock.cfg },
            {
              id: "installation",
              data: {
                country: "IR",
                staffLanguage: "fa",
                calendar: "persian",
                dayCutoffMinutes: 0,
              },
            },
            ...(mock.saved ? [{ id: "installation_setup", data: mock.saved }] : []),
          ]
        : table === "hotel_rooms" ? [{id:"room1",number:"101",active:true,capacity:2,room_type:"",floor:""}] : table === "profiles"
          ? [{ id: "admin", username: "manager", display_name: "Manager", active: true }]
          : [{ user_id: "admin", role: "admin" }];
    return {
      user: { id: "installer" },
      sb: {
        rpc: async (_name:string, args:any) => {
          if(mock.conflict)return {error:Error("conflict")};
          mock.saved=args.p_document;
          if(args.p_finish)mock.activatedAt ||= new Date().toISOString();
          return {error:null};
        },
        from: (table: string) => ({
          select: () => ({
            in: async () => ({ data: records(table), error: null }),
            order: async () => ({ data: records(table), error: null }),
          }),
          upsert: async (row: any) => {
            mock.saved = row.data;
            return { error: null };
          },
        }),
      },
    };
  },
}));
import { apiSetupLoad, apiSetupSave } from "./setup.functions";
const checked = {
  ...EMPTY_SETUP,
  checks: { prices: true, staff: true, guest: true, cash: true, backup: true },
};
beforeEach(() => {
  mock.allowed = true; mock.version=1;mock.activatedAt=null;mock.conflict=false;
  mock.saved = null;
  mock.cfg = {
    hotel: { ...DEFAULT_HOTEL, phone: "123", address: "Address" },
    depts: [{ id: "r", kind: "reception", name: { fa: "پذیرش" } }],
    menu: [],
  };
});
describe("installer handover authorization and freshness", () => {
  it("denies both load and save to a non-installer", async () => {
    mock.allowed = false;
    await expect(apiSetupLoad({ data: { token: "x" } })).rejects.toThrow("Forbidden");
    await expect(
      apiSetupSave({ data: { token: "x", state: checked, finish: true, revision: "x" } }),
    ).rejects.toThrow("Forbidden");
    expect(mock.saved).toBeNull();
  });
  it("does not accept unchecked tests or a stale review", async () => {
    const r = await apiSetupLoad({ data: { token: "x" } });
    await expect(
      apiSetupSave({
        data: { token: "x", state: EMPTY_SETUP, finish: true, revision: r.revision },
      }),
    ).rejects.toThrow("setup_review_required");
    mock.cfg["rates"] = { usd: 100 };
    await expect(
      apiSetupSave({ data: { token: "x", state: checked, finish: true, revision: r.revision } }),
    ).rejects.toThrow("setup_review_required");
    expect(mock.saved).toBeNull();
  });
  it("records completion and flags later configuration changes", async () => {
    const r = await apiSetupLoad({ data: { token: "x" } });
    await apiSetupSave({
      data: { token: "x", state: checked, finish: true, revision: r.revision },
    });
    expect((await apiSetupLoad({ data: { token: "x" } })).completedAt).toBeTruthy();
    mock.cfg["rates"] = { usd: 20 };
    expect((await apiSetupLoad({ data: { token: "x" } })).stale).toBe(true);
  });
  it("clears old manual checks when checkpointing a changed installation", async () => {
    const r = await apiSetupLoad({ data: { token: "x" } });
    mock.cfg["rates"] = { usd: 200 };
    await apiSetupSave({
      data: { token: "x", state: checked, finish: false, revision: r.revision },
    });
    expect(mock.saved.state.checks).toEqual(EMPTY_SETUP.checks);
    expect(mock.saved.completedAt).toBeNull();
  });
  it("preserves completion on simple navigation but invalidates changed handover details", async () => {
    const r = await apiSetupLoad({ data: { token: "x" } });
    await apiSetupSave({
      data: { token: "x", state: checked, finish: true, revision: r.revision },
    });
    const at = mock.saved.completedAt;
    await apiSetupSave({
      data: { token: "x", state: { ...checked, step: 2 }, finish: false, revision: r.revision },
    });
    expect(mock.saved.completedAt).toBe(at);
    await apiSetupSave({
      data: {
        token: "x",
        state: { ...checked, notes: "printer pending" },
        finish: false,
        revision: r.revision,
      },
    });
    expect(mock.saved.completedAt).toBeNull();
  });
});

it("does not activate a draft, and later draft saves preserve the launch latch", async()=>{
 const r=await apiSetupLoad({data:{token:"x"}});
 await apiSetupSave({data:{token:"x",state:checked,finish:false,revision:r.revision}});
 expect(mock.activatedAt).toBeNull();
 await apiSetupSave({data:{token:"x",state:checked,finish:true,revision:r.revision}});
 const first=mock.activatedAt;expect(first).toBeTruthy();
 mock.version++;
 const latest=await apiSetupLoad({data:{token:"x"}});
 expect(latest.stale).toBe(true);
 await apiSetupSave({data:{token:"x",state:EMPTY_SETUP,finish:false,revision:latest.revision}});
 expect(mock.activatedAt).toBe(first);
});
it("rejects a concurrent configuration write before the database commit", async()=>{
 const r=await apiSetupLoad({data:{token:"x"}});mock.conflict=true;
 await expect(apiSetupSave({data:{token:"x",state:checked,finish:true,revision:r.revision}})).rejects.toThrow("setup_save_failed");
 expect(mock.saved).toBeNull();expect(mock.activatedAt).toBeNull();
});
it("invalidates review when connection settings change even if menu stays identical", async()=>{
 const r=await apiSetupLoad({data:{token:"x"}});mock.version++;
 await expect(apiSetupSave({data:{token:"x",state:checked,finish:true,revision:r.revision}})).rejects.toThrow("setup_review_required");
});
