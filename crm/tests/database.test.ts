import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { admin, anon, cleanup, createUser, createWorkspace, db, invite, PASSWORD } from "./local";
import { loginEmail } from "../src/lib/urls";

type User = Awaited<ReturnType<typeof createUser>>;
let ws: string, other: string, owner: User, member: User, stranger: User;

const newLead = async (by: User, values: Record<string, unknown> = {}, workspace = ws) => {
  const { data, error } = await by.client.from("leads").insert({ company_name: "Firma Test", workspace_id: workspace, ...values }).select("*").single();
  if (error) throw error;
  return data;
};
const read = async (id: string) => (await admin.from("leads").select("*").eq("id", id).single()).data!;

beforeAll(async () => {
  [ws, other] = await Promise.all([createWorkspace("A"), createWorkspace("B")]);
  owner = await createUser(ws, "Adi Owner", "owner");
  member = await createUser(ws, "Mihai Partener");
  stranger = await createUser(other, "Strain", "owner");
});
afterAll(async () => {
  await cleanup(ws);
  await cleanup(other);
  await db.end();
});

describe("acces", () => {
  const TABLES = ["workspaces", "profiles", "workspace_members", "workspace_invitations", "leads", "lead_contacts", "activities", "tasks",
    "lead_stage_history", "notifications", "audit_logs", "prospect_decisions", "prospects", "place_index", "call_list", "leads_list", "timeline"] as const;

  it("RLS este activ pe toate tabelele publice", async () => {
    const { rows } = await db.query("select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity");
    expect(rows).toEqual([]);
  });
  it.each(TABLES)("anonimii nu pot citi %s", async (table) => {
    const { data, error } = await anon().from(table as "leads").select("*").limit(1);
    expect(data ?? []).toEqual([]);
    expect(error).not.toBeNull();
  });
  it("anonimii nu pot apela funcțiile", async () => {
    for (const fn of ["finder_stats", "call_counts", "niche_stats", "dashboard_stats", "lead_facets", "sync_due_notifications", "pipeline_cards"] as const) expect((await anon().rpc(fn)).error).not.toBeNull();
  });
  it("cont nou numai cu invitație valabilă, pe emailul invitat", async () => {
    const tryCreate = async (email: string, invite_token?: string) =>
      (await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true, user_metadata: { invite_token } })).error;
    expect(await tryCreate("fara@example.test")).not.toBeNull();
    expect((await anon().auth.signUp({ email: "public@example.test", password: PASSWORD })).error).not.toBeNull();
    const token = await invite(ws, "corect@example.test");
    expect(await tryCreate("gresit@example.test", token)).not.toBeNull();
    await db.query("update public.workspace_invitations set expires_at = now() - interval '1 minute' where email = 'corect@example.test'");
    expect(await tryCreate("corect@example.test", token)).not.toBeNull();
    expect(await tryCreate(`alt-${owner.email}`, "")).not.toBeNull();
  });
  it("ambii parteneri văd aceleași lead-uri, alt workspace nu", async () => {
    const lead = await newLead(member);
    expect((await owner.client.from("leads").select("id").eq("id", lead.id)).data).toHaveLength(1);
    expect((await stranger.client.from("leads").select("id").eq("id", lead.id)).data).toEqual([]);
    expect((await stranger.client.from("leads").update({ company_name: "X" }).eq("id", lead.id).select()).data).toEqual([]);
    expect((await stranger.client.from("leads").insert({ company_name: "X", workspace_id: ws })).error).not.toBeNull();
    expect((await stranger.client.from("activities").insert({ workspace_id: ws, lead_id: lead.id, type: "note", summary: "x" })).error).not.toBeNull();
    // nici prin propriul workspace nu poate atinge lead-ul altuia
    expect((await stranger.client.from("activities").insert({ workspace_id: other, lead_id: lead.id, type: "note", summary: "x" })).error).not.toBeNull();
    expect((await stranger.client.from("timeline").select("id").eq("lead_id", lead.id)).data).toEqual([]);
    expect((await stranger.client.rpc("set_lead_status", { p_lead: lead.id, p_expected: "new", p_status: "won" })).data).toBe("not_found");
    expect((await stranger.client.from("profiles").select("id").eq("id", owner.id)).data).toEqual([]);
  });
  it("partenerul nu poate șterge lead-uri, schimba roluri, invita sau citi auditul", async () => {
    const lead = await newLead(owner);
    expect((await member.client.from("leads").update({ deleted_at: new Date().toISOString() }).eq("id", lead.id)).error?.message).toContain("Owner");
    expect((await member.client.from("leads").delete().eq("id", lead.id)).error).not.toBeNull();
    expect((await member.client.rpc("purge_lead", { p_lead: lead.id })).error).not.toBeNull();
    expect((await member.client.from("workspace_members").update({ role: "owner" }).eq("user_id", member.id).select()).data).toEqual([]);
    expect((await member.client.from("workspace_invitations").insert({ workspace_id: ws, email: "x@y.ro", token_hash: "x", invited_by: member.id })).error).not.toBeNull();
    expect((await member.client.from("audit_logs").select("id")).data).toEqual([]);
    expect((await owner.client.from("audit_logs").select("id").limit(1)).data).toHaveLength(1);
  });
  it("autorul nu poate fi falsificat, iar istoricul nu poate fi rescris", async () => {
    const lead = await newLead(member, { created_by: owner.id });
    expect(lead.created_by).toBe(member.id);
    const { data: a } = await member.client.from("activities").insert({ workspace_id: ws, lead_id: lead.id, type: "note", summary: "original", created_by: owner.id }).select().single();
    expect(a!.created_by).toBe(member.id);
    expect((await member.client.from("activities").update({ summary: "schimbat" }).eq("id", a!.id)).error).not.toBeNull();
    expect((await member.client.from("lead_stage_history").insert({ workspace_id: ws, lead_id: lead.id, new_status: "won" })).error).not.toBeNull();
  });
  it("membrul dezactivat pierde accesul imediat, cu sesiunea deschisă", async () => {
    const temp = await createUser(ws, "Temporar");
    expect((await temp.client.from("leads").select("id").limit(1)).data).toHaveLength(1);
    expect((await owner.client.from("workspace_members").update({ active: false }).eq("user_id", temp.id)).error).toBeNull();
    expect((await temp.client.from("leads").select("id").limit(1)).data).toEqual([]);
    expect((await temp.client.from("notifications").select("id").limit(1)).data).toEqual([]);
  });
  it("echipa nu poate rămâne fără Owner", async () => {
    expect((await owner.client.from("workspace_members").update({ role: "member" }).eq("user_id", owner.id)).error?.message).toContain("Owner");
  });
});

describe("scor", () => {
  it("adună punctele, explică și limitează la 100", async () => {
    const lead = await newLead(owner, {
      website_status: "none", facebook: "facebook.com/x", social_active: true, industry: "dental", phone: "0722 111 000",
      source_url: "https://exemplu.ro", verified_at: "2026-12-01", digital_need: "programări online",
    });
    expect(lead.opportunity_score).toBe(90); // 25 + 10 + 10 + 15 + 20 + 10
    expect((lead.score_explanation as { key: string }[]).map((s) => s.key)).toEqual(["no_website", "social_only", "priority_industry", "public_contact", "digital_need", "verified"]);
    const { data: m } = await member.client.from("leads").update({ score_manual: 40 }).eq("id", lead.id).select().single();
    expect(m).toMatchObject({ opportunity_score: 40, score_auto: 90, score_manual_by: member.id });
  });
  it("nu dă puncte pentru informații neverificate", async () => {
    expect((await newLead(owner, { phone: "0722111001" })).opportunity_score).toBe(0);
  });
  it("se recalculează când se schimbă nișele prioritare", async () => {
    const lead = await newLead(owner, { industry: "fitness" });
    await owner.client.from("workspaces").update({ priority_industries: ["fitness", "dental"] }).eq("id", ws);
    const after = await read(lead.id);
    expect([after.opportunity_score, after.version]).toEqual([10, 1]);
  });
});

describe("duplicate", () => {
  it("găsește după nume, website, telefon și email, indiferent de scriere", async () => {
    const lead = await newLead(owner, { company_name: "Clinica Știința Dentară S.R.L.", website: "https://www.stiinta-dentara.ro/contact", phone: "+40 (722) 333-444", email: "Office@Stiinta.ro" });
    const find = async (p: Partial<Record<"p_name" | "p_website" | "p_phone" | "p_email", string>>) =>
      (await member.client.rpc("find_duplicate_leads", { p_name: "", ...p })).data!.find((d) => d.id === lead.id)?.reasons;
    expect(await find({ p_name: "clinica stiinta dentara" })).toEqual(["name"]);
    expect(await find({ p_name: "Clinica Știința Dentar" })).toEqual(["similar_name"]);
    expect(await find({ p_website: "stiinta-dentara.ro" })).toEqual(["website"]);
    expect(await find({ p_phone: "0722333444" })).toEqual(["phone"]);
    expect(await find({ p_email: "office@stiinta.RO" })).toEqual(["email"]);
    expect(await find({ p_name: "Cu totul altceva", p_website: "facebook.com/altceva" })).toBeUndefined();
    expect((await stranger.client.rpc("find_duplicate_leads", { p_name: "clinica stiinta dentara" })).data).toEqual([]);
  });
});

describe("proces comercial", () => {
  it("mutarea scrie istoricul și refuză o etapă învechită", async () => {
    const lead = await newLead(owner, { estimated_value: 3000 });
    const move = (by: User, p_expected: string, p_status: string, extra = {}) => by.client.rpc("set_lead_status", { p_lead: lead.id, p_expected, p_status, ...extra });
    expect((await move(member, "new", "contacted")).data).toBe("ok");
    expect((await move(owner, "new", "qualified")).data).toBe("conflict");
    expect((await move(owner, "contacted", "lost")).error).not.toBeNull();
    expect((await move(owner, "contacted", "lost", { p_lost_reason: "price" })).data).toBe("ok");
    expect((await move(member, "lost", "won")).data).toBe("ok");
    const after = await read(lead.id);
    expect(after).toMatchObject({ status: "won", won_value: 3000, lost_reason: null, lost_at: null });
    const { data: history } = await owner.client.from("lead_stage_history").select("previous_status, new_status, changed_by").eq("lead_id", lead.id).order("changed_at");
    expect(history).toEqual([
      { previous_status: null, new_status: "new", changed_by: owner.id }, { previous_status: "new", new_status: "contacted", changed_by: member.id },
      { previous_status: "contacted", new_status: "lost", changed_by: owner.id }, { previous_status: "lost", new_status: "won", changed_by: member.id },
    ]);
  });
  it("versiunea crește la editare, nu la activități", async () => {
    const lead = await newLead(owner);
    await member.client.from("activities").insert({ workspace_id: ws, lead_id: lead.id, type: "call", outcome: "interested", summary: "x" });
    let now = await read(lead.id);
    expect(now.version).toBe(1);
    expect(now.contacted_at).not.toBeNull();
    expect(now.replied_at).not.toBeNull();
    await member.client.from("leads").update({ city: "Cluj-Napoca" }).eq("id", lead.id).eq("version", 1);
    now = await read(lead.id);
    expect(now).toMatchObject({ version: 2, updated_by: member.id });
    expect((await owner.client.from("leads").update({ city: "Iași" }).eq("id", lead.id).eq("version", 1).select()).data).toEqual([]);
  });
  it("feedback-ul programează revenirea, iar revenirea făcută nu mai apare restantă", async () => {
    const past = new Date(Date.now() - 86_400_000).toISOString(), future = new Date(Date.now() + 86_400_000).toISOString();
    const lead = await newLead(owner, { next_follow_up_at: past });
    const log = (v: { outcome: string; follow_up_at?: string }) => member.client.from("activities").insert({ workspace_id: ws, lead_id: lead.id, type: "call", is_feedback: true, summary: "x", ...v });
    await log({ outcome: "no_answer" });
    expect((await read(lead.id)).next_follow_up_at).not.toBeNull();
    await log({ outcome: "decision_maker" });
    expect((await read(lead.id)).next_follow_up_at).toBeNull();
    await log({ outcome: "call_back", follow_up_at: future });
    expect(Date.parse((await read(lead.id)).next_follow_up_at!)).toBe(Date.parse(future));
    expect((await owner.client.from("activities").select("id").eq("lead_id", lead.id)).data).toHaveLength(3);
  });
  it("notifică alocările, modificările colegului și termenele, fără dubluri", async () => {
    const lead = await newLead(owner, { company_name: "Notificat SRL", assigned_to: member.id, next_follow_up_at: new Date(Date.now() - 3600_000).toISOString() });
    await owner.client.from("leads").update({ estimated_value: 5000 }).eq("id", lead.id);
    await owner.client.from("tasks").insert({ workspace_id: ws, lead_id: lead.id, title: "Sună", assigned_to: member.id, due_at: new Date(Date.now() - 60_000).toISOString() });
    await member.client.rpc("sync_due_notifications");
    await member.client.rpc("sync_due_notifications");
    const { data } = await member.client.from("notifications").select("type").eq("lead_id", lead.id).order("type");
    expect(data!.map((n) => n.type)).toEqual(["follow_up_overdue", "lead_assigned", "lead_changed", "task_assigned", "task_due"]);
    expect((await owner.client.from("notifications").select("id").eq("lead_id", lead.id)).data).toEqual([]);
  });
  it("task-ul nu poate fi alocat cuiva din afara echipei", async () => {
    expect((await owner.client.from("tasks").insert({ workspace_id: ws, title: "x", assigned_to: stranger.id })).error).not.toBeNull();
  });
  it("ștergerea definitivă elimină și jurnalul cu datele firmei", async () => {
    const lead = await newLead(owner, { email: "sterge@exemplu.ro" });
    await owner.client.from("leads").update({ email: "nou@exemplu.ro" }).eq("id", lead.id);
    expect((await owner.client.rpc("purge_lead", { p_lead: lead.id })).error).not.toBeNull(); // nu este în coș
    await owner.client.from("leads").update({ deleted_at: new Date().toISOString() }).eq("id", lead.id);
    expect((await owner.client.rpc("purge_lead", { p_lead: lead.id })).error).toBeNull();
    const { rows } = await db.query("select action, changes from public.audit_logs where entity_id = $1", [lead.id]);
    expect(rows).toEqual([{ action: "delete", changes: {} }]);
  });
});

describe("rapoarte", () => {
  it("cifrele corespund cu faptele", async () => {
    const clean = await createWorkspace("Raport");
    try {
      const a = await createUser(clean, "Ana", "owner"), b = await createUser(clean, "Bogdan");
      const make = (by: User, v = {}) => newLead(by, v, clean);
      const l1 = await make(a, { source: "referral", industry: "dental", assigned_to: b.id });
      const l2 = await make(a, { source: "referral", industry: "law" });
      await make(b, { source: "event", estimated_value: 1000 });
      const act = (by: User, lead_id: string, type: string, outcome?: string) => by.client.from("activities").insert({ workspace_id: clean, lead_id, type, outcome, summary: "x" });
      await act(a, l1.id, "call", "no_answer"); await act(a, l1.id, "call", "interested"); await act(b, l2.id, "call", "wrong_number"); await act(b, l1.id, "proposal");
      await b.client.rpc("set_lead_status", { p_lead: l1.id, p_expected: "new", p_status: "proposal_sent" });
      await a.client.rpc("set_lead_status", { p_lead: l1.id, p_expected: "proposal_sent", p_status: "won", p_won_value: 4500 });
      await a.client.rpc("set_lead_status", { p_lead: l2.id, p_expected: "new", p_status: "lost", p_lost_reason: "no_need" });
      const range = { p_from: "2000-01-01T00:00:00Z", p_to: "2100-01-01T00:00:00Z" };
      const { data: users } = await a.client.rpc("report_users", range);
      expect(users).toEqual([
        { user_id: a.id, leads_found: 2, calls: 2, contacted: 1, positive: 1, meetings: 0, proposals: 0, won: 0, lost: 1, won_value: 0 },
        { user_id: b.id, leads_found: 1, calls: 1, contacted: 1, positive: 0, meetings: 0, proposals: 1, won: 1, lost: 0, won_value: 4500 },
      ]);
      const { data: source } = await b.client.rpc("report_breakdown", { p_dimension: "source", ...range });
      expect(source).toEqual([
        { key: "referral", leads: 2, contacted: 1, replied: 1, won: 1, lost: 1, won_value: 4500 },
        { key: "event", leads: 1, contacted: 0, replied: 0, won: 0, lost: 0, won_value: 0 },
      ]);
      expect((await a.client.rpc("dashboard_stats")).data).toMatchObject({ total: 3, contacted: 1, won: 1, lost: 1, proposals: 1, open_value: 1000, won_value: 4500, stages: { won: 1, lost: 1, new: 1 } });
    } finally {
      await cleanup(clean);
    }
  });
});

describe("accesul comun", () => {
  const set = async (name: string, password: string, workspace: string | null) =>
    (await db.query("select private.set_shared_access($1, $2, $3) as msg", [name, password, workspace])).rows[0].msg as string;

  it("creează contul, apoi schimbă numele și parola", async () => {
    const own = await createWorkspace();
    const [name, second] = [`Știință ${own.slice(0, 8)}`, `Nou ${own.slice(0, 8)}`];
    const signIn = (n: string, password: string) => anon().auth.signInWithPassword({ email: loginEmail(n), password });
    try {
      await invite(own, "veche@example.test", "owner");
      expect(await set(name, "parola-1", own)).toContain("gata");
      expect((await db.query("select 1 from public.workspace_invitations where email = 'veche@example.test' and workspace_id = $1", [own])).rows).toEqual([]);
      expect((await signIn(name, "gresita-1")).error?.code).toBe("invalid_credentials");
      const first = await signIn(name.toUpperCase(), "parola-1");
      expect(first.error).toBeNull();

      expect(await set(second, "parola-2", own)).toContain("schimbate");
      expect((await signIn(name, "parola-1")).error).not.toBeNull();
      expect((await signIn(second, "parola-1")).error).not.toBeNull();
      expect((await anon().auth.refreshSession({ refresh_token: first.data.session!.refresh_token })).error).not.toBeNull();
      const again = await signIn(second, "parola-2");
      expect(again.data.user?.id).toBe(first.data.user!.id);
    } finally {
      await cleanup(own);
    }
  });
  it("creează workspace-ul la prima pornire", async () => {
    const c = await db.connect();
    try {
      await c.query("begin");
      await c.query("delete from public.workspaces");
      await c.query("select private.set_shared_access('Agenția X', 'parola-1')");
      expect((await c.query("select w.name, m.role from public.workspaces w join public.workspace_members m on m.workspace_id = w.id")).rows).toEqual([{ name: "Agenția X", role: "owner" }]);
    } finally {
      await c.query("rollback");
      c.release();
    }
  });
  it("refuză parolele scurte și apelurile din aplicație", async () => {
    await expect(set("Nume", "scurt", ws)).rejects.toThrow("Parola");
    const { rows } = await db.query("select r from unnest(array['anon','authenticated','service_role']) r where has_function_privilege(r, 'private.set_shared_access(text,text,uuid)', 'execute')");
    expect(rows).toEqual([]);
  });
});

describe("căutarea de lead-uri", () => {
  const prospect = async (id: string, v: Record<string, unknown> = {}) => {
    const { data, error } = await owner.client.from("prospects").insert({ workspace_id: ws, external_id: id, name: `Firma ${id}`, industry: "dental", county: "Iași", phone: `0233${id.padStart(6, "0")}`, need: 50, fit: 20, ...v }).select("id").single();
    if (error) throw error;
    return data.id;
  };
  const status = async (id: string) => (await admin.from("prospects").select("status, lead_id, score").eq("id", id).single()).data!;

  it("alt workspace nu vede și nu poate scrie firmele găsite", async () => {
    const id = await prospect("1");
    expect((await member.client.from("prospects").select("id").eq("id", id)).data).toHaveLength(1);
    expect((await stranger.client.from("prospects").select("id").eq("id", id)).data).toEqual([]);
    expect((await stranger.client.from("prospects").update({ name: "X" }).eq("id", id).select()).data).toEqual([]);
    expect((await stranger.client.from("prospects").insert({ workspace_id: ws, external_id: "z", name: "X", industry: "dental", county: "Iași", phone: "0233000000" })).error).not.toBeNull();
  });
  it("scoate dublurile și lanțurile, recunoaște lead-urile existente", async () => {
    const [weak, strong] = [await prospect("10", { phone: "0744 000 010", confidence: 0.5 }), await prospect("11", { phone: "+40744000010", confidence: 0.9 })];
    const [one, two] = [await prospect("12", { website: "https://www.dublu.ro/a", confidence: 0.9 }), await prospect("13", { website: "dublu.ro", confidence: 0.6 })];
    const chain = await Promise.all([20, 21, 22, 23, 24, 25].map((n) => prospect(String(n), { website: `https://lant.ro/${n}` })));
    const lead = await newLead(owner, { phone: "0744000030" });
    const known = await prospect("30", { phone: "0744000030" });
    expect((await owner.client.rpc("tidy_prospects", { p_county: "Iași" })).error).toBeNull();
    expect(await Promise.all([weak, strong, one, two, ...chain].map(async (i) => (await status(i)).status))).toEqual(["excluded", "new", "new", "excluded", ...chain.map(() => "excluded")]);
    expect(await status(known)).toEqual({ status: "selected", lead_id: lead.id, score: 70 });
  });
  it("numără concurența pe oraș și pe județ", async () => {
    const v = { county: "Vaslui", industry: "law" };
    await prospect("50", { ...v, city: "Bârlad", website: "a50.ro" });
    await prospect("51", { ...v, city: "Barlad" });
    await prospect("52", { ...v, city: "Huși", website: "a52.ro", audit: { state: "down" } });
    const rows = (await owner.client.rpc("niche_stats", { p_county: "Vaslui" })).data!;
    expect(rows).toHaveLength(3);
    expect(rows).toEqual(expect.arrayContaining([{ industry: "law", city: null, total: 3, with_site: 1 }, { industry: "law", city: "barlad", total: 2, with_site: 1 }]));
    expect((await stranger.client.rpc("niche_stats", { p_county: "Vaslui" })).data).toEqual([]);
  });
  it("lead-ul păstrează scorul găsit, iar apelurile îl mută în tabel", async () => {
    const lead = await newLead(owner, { phone: "0744000040", source: "finder", finder: { reasons: [{ key: "finder_none", points: 50 }, { key: "fit_value", points: 12 }] } });
    expect((await read(lead.id)).opportunity_score).toBe(62);
    const state = async () => (await owner.client.from("call_list").select("call_state, calls, last_details").eq("id", lead.id).single()).data;
    expect(await state()).toMatchObject({ call_state: "todo", calls: 0 });
    const call = (outcome: string, details: string, at: string) => owner.client.from("activities").insert({ workspace_id: ws, lead_id: lead.id, type: "call", summary: "Apel", outcome, details, happened_at: at });
    expect((await call("no_answer", "ocupat", "2026-12-30T08:00:00Z")).error).toBeNull();
    expect(await state()).toMatchObject({ call_state: "no_answer", calls: 1 });
    await owner.client.from("leads").update({ next_follow_up_at: "2027-01-02T08:00:00Z" }).eq("id", lead.id);
    expect(await state()).toMatchObject({ call_state: "no_answer" });
    await owner.client.from("leads").update({ next_follow_up_at: null }).eq("id", lead.id);
    await call("interested", "vrea ofertă", "2026-12-30T09:00:00Z");
    expect(await state()).toMatchObject({ call_state: "called", last_details: "vrea ofertă" });
    await owner.client.from("leads").update({ next_follow_up_at: "2027-01-05T08:00:00Z" }).eq("id", lead.id);
    expect(await state()).toMatchObject({ call_state: "callback" });
    await owner.client.from("leads").update({ next_follow_up_at: null, status: "won" }).eq("id", lead.id);
    expect(await state()).toMatchObject({ call_state: "closed" });
    expect((await stranger.client.from("call_list").select("id").eq("id", lead.id)).data).toEqual([]);
  });
});
