import { readFileSync } from "node:fs";
import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { cleanup, createWorkspace, db, PASSWORD, PUBLISHABLE, URL_ } from "../local";

test.describe.configure({ mode: "serial" });

const shots = process.env.SHOTS;
const shot = async (page: Page, name: string) => { if (shots) await page.screenshot({ path: `${shots}/${name}.png` }); };
const stamp = Date.now().toString(36);
const NAME = `Agenția ${stamp}`;
let ws: string, unuCtx: BrowserContext, doiCtx: BrowserContext, unu: Page, doi: Page;
const problems: string[] = [];

const signIn = async (page: Page, name: string, password: string) => {
  await page.getByLabel("Nume").fill(name);
  await page.getByLabel("Parola").fill(password);
  await page.getByRole("button", { name: "Intră" }).click();
};
/** Un dispozitiv nou, care intră cu numele și parola comune. */
async function device(browser: Browser, label: string) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => problems.push(`${label}: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource|WebSocket/.test(m.text())) problems.push(`${label}: ${m.text()}`); });
  await page.goto("/");
  await signIn(page, NAME, PASSWORD);
  await page.waitForURL("**/dashboard");
  return [ctx, page] as const;
}

const live = (p: Page) => expect(p.getByText("Sincronizat în timp real").first()).toBeVisible();

test.beforeAll(async ({ browser }) => {
  ws = await createWorkspace("E2E");
  await db.query("select private.set_shared_access($1, $2, $3)", [NAME, PASSWORD, ws]);
  [unuCtx, unu] = await device(browser, "A");
});

test.afterAll(async () => {
  await unuCtx?.close();
  await doiCtx?.close();
  await cleanup(ws);
  await db.end();
});

test("un străin cu linkul nu vede nimic", async ({ page, request }) => {
  for (const path of ["/", "/dashboard", "/leads", "/pipeline", "/settings", "/leads/export", "/auth/no-access"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login/);
  }
  expect(await (await request.get("/leads/export")).text()).not.toContain("Companie;");
  await signIn(page, NAME, "parola-gresita");
  await expect(page.getByText("Nume sau parolă greșită.")).toBeVisible();
  await signIn(page, "Altcineva", PASSWORD);
  await expect(page.getByText("Nume sau parolă greșită.")).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
  await shot(page, "login");
  // direct la baza de date, cu cheia publică pe care o vede oricine în browser
  const headers = { apikey: PUBLISHABLE };
  for (const table of ["leads", "activities", "tasks", "profiles"]) expect((await request.get(`${URL_}/rest/v1/${table}`, { headers })).status(), table).toBe(401);
  expect((await request.post(`${URL_}/auth/v1/signup`, { headers, data: { email: `strain-${stamp}@example.test`, password: PASSWORD } })).ok()).toBe(false);
});

test("al doilea dispozitiv intră cu același nume și aceeași parolă, o singură dată", async ({ browser }) => {
  await live(unu);
  [doiCtx, doi] = await device(browser, "B");
  await live(doi);
  const later = await browser.newContext({ storageState: await doiCtx.storageState() });
  const page = await later.newPage();
  await page.goto("/");
  await expect(page).toHaveURL(/\/dashboard/);
  await later.close();
});

let leadUrl: string;
test("un lead adăugat pe un dispozitiv apare automat pe celălalt", async () => {
  await doi.goto("/leads");
  await expect(doi.getByText("Baza este goală")).toBeVisible();
  await live(doi);
  await unu.goto("/leads/new");
  await unu.getByRole("button", { name: "Adaugă lead-ul" }).click();
  await expect(unu.getByText("Numele companiei este obligatoriu", { exact: true })).toBeVisible();
  await unu.getByLabel("Nume companie").fill("Clinica Dentară Știința");
  await unu.getByLabel("Domeniu de activitate").selectOption("dental");
  await unu.getByLabel("Telefon", { exact: true }).fill("0722 333 444");
  await unu.getByLabel("Oraș").fill("Câmpina");
  await unu.getByLabel("Județ").selectOption("Prahova");
  await unu.getByLabel("Persoană de contact").fill("Dr. Ionescu");
  await unu.getByLabel("Stare website").selectOption("none");
  await unu.getByLabel("Nevoie digitală concretă").fill("Primesc programări doar la telefon");
  await unu.getByLabel("Valoare estimată").fill("4.500");
  await unu.getByLabel("Data ultimei verificări").fill("2026-12-20");
  await unu.getByRole("button", { name: "Adaugă lead-ul" }).click();
  await unu.waitForURL(/\/leads\/[0-9a-f-]{36}$/);
  leadUrl = new URL(unu.url()).pathname;
  await expect(unu.getByText("Nevoie digitală concretă identificată")).toBeVisible();
  await expect(doi.getByRole("link", { name: "Clinica Dentară Știința" }).first()).toBeVisible();
  await expect(doi.getByRole("row", { name: /Știința/ })).toContainText("80");
  await shot(unu, "lead");
});

test("duplicatele sunt semnalate înainte de salvare", async () => {
  await doi.goto("/leads/new");
  await doi.getByLabel("Nume companie").fill("Altă Firmă SRL");
  await doi.getByLabel("Telefon", { exact: true }).fill("+40722333444");
  await doi.getByLabel("Oraș").click();
  await expect(doi.getByText("Posibil duplicat")).toBeVisible();
  await doi.getByRole("button", { name: "Adaugă lead-ul" }).click();
  await expect(doi.getByRole("alertdialog")).toContainText("același telefon");
  await expect(doi.getByRole("alertdialog").getByRole("link", { name: "Deschide lead-ul" })).toHaveAttribute("href", leadUrl);
  await doi.getByRole("button", { name: "Este altă firmă, adaugă" }).click();
  await doi.waitForURL(/\/leads\/[0-9a-f-]{36}$/);
});

test("etapa se sincronizează în pipeline, prin drag and drop", async () => {
  await doi.goto("/pipeline");
  await live(doi);
  await unu.goto("/pipeline");
  const card = unu.getByRole("group", { name: "Clinica Dentară Știința" });
  const target = unu.getByRole("region", { name: "Calificat" });
  const [a, b] = [(await card.boundingBox())!, (await target.boundingBox())!];
  await unu.mouse.move(a.x + 40, a.y + 60);
  await unu.mouse.down();
  await unu.mouse.move(b.x + 60, b.y + 120, { steps: 12 });
  await unu.mouse.up();
  await expect(target.getByRole("group", { name: "Clinica Dentară Știința" })).toBeVisible();
  await expect(doi.getByRole("region", { name: "Calificat" }).getByRole("group", { name: "Clinica Dentară Știința" })).toBeVisible();
  await shot(unu, "pipeline");

  // Pierdut cere motiv; renunțarea lasă cardul pe loc
  await doi.getByRole("button", { name: "Mută Altă Firmă SRL" }).click();
  await doi.getByRole("menuitem", { name: "Pierdut" }).click();
  await doi.getByRole("button", { name: "Marchează pierdut" }).click();
  await expect(doi.getByRole("dialog").getByText("Alege motivul", { exact: true }).last()).toBeVisible();
  await doi.getByRole("button", { name: "Renunță" }).click();
  await expect(doi.getByRole("region", { name: "Nou" }).getByRole("group", { name: "Altă Firmă SRL" })).toBeVisible();
  await doi.getByRole("button", { name: "Mută Altă Firmă SRL" }).click();
  await doi.getByRole("menuitem", { name: "Pierdut" }).click();
  await doi.getByLabel("Motivul pierderii").selectOption("no_budget");
  await doi.getByRole("button", { name: "Marchează pierdut" }).click();
  await expect(unu.getByRole("region", { name: "Pierdut" }).getByRole("group", { name: "Altă Firmă SRL" })).toBeVisible();
});

test("feedback-ul rămâne în istoric și creează întâlnirea", async () => {
  await unu.goto(`${leadUrl}?tab=feedback`);
  await live(unu);
  await doi.goto(leadUrl);
  await expect(doi.getByText("Lead-ul este deschis acum și pe alt dispozitiv.")).toBeVisible();
  const open = () => doi.getByRole("button", { name: "Înregistrează feedback" }).click();
  const dialog = doi.getByRole("dialog");
  await open();
  await dialog.getByRole("button", { name: "Salvează feedback-ul" }).click();
  await expect(dialog.getByText("Alege rezultatul conversației")).toBeVisible();
  await dialog.getByRole("button", { name: "A cerut să revenim" }).click();
  await dialog.getByLabel("Observații").fill("Revin după sărbători");
  await dialog.getByRole("button", { name: "Mâine" }).click();
  await expect(dialog.getByText(/^\d\d\.\d\d\.\d{4} 10:00$/)).toBeVisible();
  await dialog.getByLabel("Data următoarei reveniri").fill("2027-01-08T11:30");
  await dialog.getByLabel("Observații").focus();
  await expect(dialog.getByText("08.01.2027 11:30")).toBeVisible();
  await shot(doi, "feedback");
  await dialog.getByRole("button", { name: "Salvează feedback-ul" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(unu.getByText("Revin după sărbători")).toBeVisible();
  await expect(doi.getByText("08.01.2027 11:30")).toBeVisible();

  await open();
  await dialog.getByRole("group", { name: /Rezultatul/ }).getByRole("button", { name: "Întâlnire programată" }).click();
  await dialog.getByRole("group", { name: "Nivel de interes" }).getByRole("button", { name: "Foarte interesat" }).click();
  await dialog.getByRole("button", { name: "Programări online" }).click();
  await dialog.getByLabel("Data și ora întâlnirii").fill("2027-02-10T09:00");
  await dialog.getByRole("button", { name: "Salvează feedback-ul" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(unu.getByRole("heading", { name: "Întâlnire programată" })).toBeVisible();
  await expect(unu.getByText("Revin după sărbători")).toBeVisible();
  await expect(doi.getByLabel("Schimbă statusul")).toHaveValue("meeting_scheduled");
});

test("task-urile apar pe dashboard și pot fi finalizate", async () => {
  await doi.goto("/dashboard");
  await live(doi);
  await unu.goto(`${leadUrl}?tab=tasks`);
  await unu.getByRole("button", { name: "Task nou" }).click();
  const dialog = unu.getByRole("dialog");
  await dialog.getByLabel("Ce este de făcut").selectOption("send_proposal");
  await expect(dialog.getByLabel("Titlu")).toHaveValue("Trimite ofertă");
  await dialog.getByLabel("Termen limită").fill("2026-12-01T09:00");
  await dialog.getByRole("button", { name: "Adaugă task-ul" }).click();
  await expect(doi.getByText("01.12.2026 09:00, întârziat")).toBeVisible();
  await doi.reload(); // termenele depășite se verifică la deschidere și la fiecare 5 minute
  await expect(doi.getByRole("button", { name: /Notificări, \d+ necitite/ })).toBeVisible();
  await doi.getByRole("button", { name: /Notificări/ }).click();
  await expect(doi.getByText(/Trimite ofertă/).first()).toBeVisible();
  await shot(doi, "notificari");
  await doi.keyboard.press("Escape");
  await doi.getByRole("checkbox", { name: "Finalizat: Trimite ofertă" }).click();
  await expect(doi.getByText("01.12.2026 09:00, întârziat")).toHaveCount(0);
  await expect(unu.getByRole("checkbox", { name: "Finalizat: Trimite ofertă" })).toBeChecked();
});

test("editările simultane se combină, iar conflictul real cere o alegere", async () => {
  await Promise.all([unu.goto(`${leadUrl}/edit`), doi.goto(`${leadUrl}/edit`)]);
  await expect(doi.getByText("Lead-ul este editat acum și pe alt dispozitiv.")).toBeVisible();
  await unu.getByLabel("Adresă", { exact: true }).fill("Str. Unirii 5");
  await unu.getByLabel("Oraș").fill("Ploiești");
  await unu.getByRole("button", { name: "Salvează modificările" }).click();
  await unu.waitForURL(`**${leadUrl}`);
  await doi.getByLabel("Nume juridic").fill("Știința Dentară SRL");
  await doi.getByLabel("Oraș").fill("Sinaia");
  await doi.getByRole("button", { name: "Salvează modificările" }).click();
  const dialog = doi.getByRole("alertdialog");
  await expect(dialog).toContainText("Aceleași câmpuri au fost modificate între timp");
  await expect(dialog).toContainText("Ploiești");
  await expect(dialog).not.toContainText("Unirii");
  await shot(doi, "conflict");
  await dialog.getByLabel(/pe alt dispozitiv/).check();
  await dialog.getByRole("button", { name: "Salvează alegerile" }).click();
  await doi.waitForURL(`**${leadUrl}`);
  for (const text of ["Str. Unirii 5", "Știința Dentară SRL", "Ploiești, Prahova"]) await expect(unu.getByText(text)).toBeVisible();
});

test("follow-up-urile restante sunt evidențiate și filtrabile", async () => {
  await db.query("update public.leads set next_follow_up_at = now() - interval '1 day' where workspace_id = $1 and company_name like 'Clinica%'", [ws]);
  await unu.goto("/leads?overdue=1");
  await expect(unu.getByRole("row", { name: /Știința/ })).toContainText("restant");
  await expect(unu.getByText("1 companie după filtrele alese").filter({ visible: true })).toBeVisible();
  await unu.goto("/dashboard");
  await expect(unu.getByRole("heading", { name: "Restante (1)" })).toBeVisible();
  await shot(unu, "dashboard");
});

test("importul CSV: mapare, diacritice, duplicate, raport; exportul se poate reimporta", async () => {
  await unu.goto("/prospecting?tab=import");
  // Windows-1250, separator „;”, ca din Excel românesc
  const csv = Buffer.concat([
    Buffer.from("Denumire firma;Localitate;Judet;Tel;E-mail;Domeniu\r\n"),
    Buffer.from([0xaa]), Buffer.from("tefan Instala"), Buffer.from([0xfe]), Buffer.from("ii;Bra"), Buffer.from([0xba]), Buffer.from("ov;Brasov;0733 000 111;contact@stefan.ro;instalatii\r\n"),
    Buffer.from("Stefan Instalatii SRL;Brasov;Brasov;0733000111;;\r\n"),
    Buffer.from("Clinica;Campina;Prahova;0722333444;;\r\n"),
    Buffer.from("Email Gresit;Iasi;Iasi;;nu-e-email;\r\n"),
    Buffer.from(";Iasi;Iasi;0744;;\r\n"),
  ]);
  await unu.locator("input[type=file]").setInputFiles({ name: "firme.csv", mimeType: "text/csv", buffer: csv });
  await expect(unu.getByText("5 rânduri, codare windows-1250")).toBeVisible();
  await unu.getByRole("button", { name: "Verifică fișierul" }).click();
  await expect(unu.getByText("1 rânduri gata de import, 2 posibile duplicate, 2 cu erori.")).toBeVisible();
  await shot(unu, "import");
  await unu.getByRole("button", { name: "Importă 1 lead-uri" }).click();
  await expect(unu.getByText("1 importate, 2 duplicate sărite, 2 respinse, din 5 rânduri.")).toBeVisible();

  await unu.goto("/leads?q=stefan");
  await expect(unu.getByRole("row", { name: /Ștefan Instalații/ })).toContainText("Firme de instalații");
  await unu.goto("/leads");
  const [download] = await Promise.all([unu.waitForEvent("download"), unu.getByRole("link", { name: "Export" }).click()]);
  const text = readFileSync(await download.path(), "utf8");
  expect(text.charCodeAt(0)).toBe(0xfeff);
  expect(text).toContain("Clinica Dentară Știința");
  expect(text.split("\r\n").filter(Boolean)).toHaveLength(4);
  await unu.goto("/prospecting?tab=import");
  await unu.locator("input[type=file]").setInputFiles({ name: "export.csv", mimeType: "text/csv", buffer: Buffer.from(text) });
  await unu.getByRole("button", { name: "Verifică fișierul" }).click();
  await expect(unu.getByText("0 rânduri gata de import, 3 posibile duplicate, 0 cu erori.")).toBeVisible();
  await expect(unu.getByText("se folosește valoarea implicită")).toHaveCount(0);
});

test("căutarea, filtrele, sortarea și coloanele", async () => {
  await unu.goto("/leads");
  const search = unu.getByRole("combobox", { name: "Caută în lead-uri" });
  await search.fill("0722 333");
  await expect(unu.getByRole("listbox").getByRole("option")).toHaveCount(2);
  await search.fill("stiinta");
  await expect(unu.getByRole("listbox").getByRole("option")).toHaveCount(1);
  await search.press("ArrowDown");
  await search.press("Enter");
  await unu.waitForURL(`**${leadUrl}`);
  await unu.goto("/leads");
  await unu.getByRole("button", { name: "Filtre" }).click();
  await unu.getByRole("dialog").getByLabel("Website").selectOption("no");
  await expect(unu.getByText("1 companie după filtrele alese")).toBeVisible();
  await unu.goto("/leads?sort=company_name&dir=asc");
  await expect(unu.getByRole("row").nth(1)).toContainText("Altă Firmă");
  await unu.getByRole("button", { name: "Coloane" }).click();
  await unu.getByLabel("Oraș", { exact: true }).uncheck();
  await unu.getByRole("button", { name: "Mută Telefon mai în față" }).click();
  await unu.waitForTimeout(800);
  await unu.reload();
  await expect(unu.getByRole("columnheader", { name: "Oraș" })).toHaveCount(0);
  await shot(unu, "leads");
});

test("rapoarte, activitate, setări", async () => {
  await unu.goto(leadUrl);
  await unu.getByLabel("Schimbă statusul").selectOption("won");
  await unu.getByLabel("Valoarea contractului").fill("5200,50");
  await unu.getByRole("button", { name: "Marchează câștigat" }).click();
  await expect(unu.getByText("5.200,50 RON")).toBeVisible();
  await unu.goto("/reports?period=7");
  await expect(unu.getByRole("row", { name: /Valoarea contractelor/ })).toContainText("5.200,50 RON");
  await expect(unu.getByRole("row", { name: /^Apeluri/ })).toContainText("2");
  await shot(unu, "reports");
  await unu.goto("/activities");
  await expect(unu.getByText("Client câștigat")).toBeVisible();
  await unu.goto("/tasks");
  await expect(unu.getByText("10.02.2027 09:00")).toBeVisible();
  await unu.goto("/settings");
  await expect(unu.getByText("Jurnal de modificări")).toBeVisible();
  await shot(unu, "settings");
});

test("lead-uri găsite automat: listă după scor, alegere, tabel de apeluri", async () => {
  const add = (id: string, name: string, state: string, need: number, reasons: object[]) => db.query(
    `insert into public.prospects (workspace_id, external_id, name, industry, city, county, phone, facebook, website, confidence, audit, checked_at, need, fit, reasons, pitch)
     values ($1, $2, $3, 'dental', 'Ploiești', 'Prahova', $4, 'https://www.facebook.com/exemplu', $5, 0.9, $6, now(), $7, 23, $8, 'Bună ziua, sunt de la AerDigital.')`,
    [ws, id, name, `07330000${id}`, state === "weak" ? "https://exemplu.ro" : null, JSON.stringify({ state, issues: state === "weak" ? ["not_mobile"] : [] }), need, JSON.stringify([...reasons, { key: "fit_value", points: 12 }, { key: "fit_mobile", points: 5 }, { key: "fit_sure", points: 6 }])]);
  await add("11", "Test Site Slab", "weak", 25, [{ key: "not_mobile", points: 25 }]);
  await add("12", "Test Fără Site", "none", 70, [{ key: "finder_none", points: 50 }, { key: "finder_social", points: 10 }, { key: "no_booking", points: 10 }]);
  await unu.goto("/prospecting");
  const lines = unu.getByRole("listitem").filter({ hasText: "Test " });
  await expect(lines).toHaveCount(2);
  await expect(lines.first()).toContainText("Test Fără Site");
  await expect(lines.first()).toContainText("93");
  await unu.getByRole("button", { name: "Test Fără Site", exact: true }).click();
  await expect(unu.getByText("Cum poți începe discuția")).toBeVisible();
  await shot(unu, "prospecting");
  await unu.getByLabel("Situația site-ului").selectOption("weak");
  await expect(lines).toHaveCount(1);
  await unu.getByLabel("Situația site-ului").selectOption("");
  await expect(lines).toHaveCount(2);
  await unu.getByLabel("Selectează toate de pe pagină").click();
  await unu.getByRole("button", { name: "Adaugă la „De sunat”" }).click();
  await expect(unu.getByText("2 firme adăugate în „De sunat”.")).toBeVisible();
  await expect(lines).toHaveCount(0);

  await unu.goto("/calls");
  const row = (name: string) => unu.getByRole("row", { name: new RegExp(name) });
  await expect(row("Test Fără Site")).toContainText("93");
  await expect(row("Test Fără Site")).toContainText("Nu am găsit niciun site");
  await shot(unu, "calls");
  await unu.getByRole("button", { name: "Test Site Slab: nu a răspuns" }).click();
  await expect(row("Test Site Slab")).toHaveCount(0);
  await unu.getByRole("link", { name: /^Nu au răspuns/ }).click();
  await expect(row("Test Site Slab")).toContainText("Nu a răspuns");
  await unu.getByRole("link", { name: /^De sunat/ }).last().click();
  await unu.getByRole("button", { name: "Test Fără Site: am vorbit" }).click();
  await expect(unu.getByRole("dialog")).toBeVisible();
  await shot(unu, "calls-feedback");
  await unu.keyboard.press("Escape");
});

test("coșul și ștergerea definitivă", async () => {
  await unu.goto("/leads?q=Altă");
  await unu.getByRole("link", { name: "Altă Firmă SRL" }).first().click();
  await unu.getByRole("button", { name: "Mai multe acțiuni" }).click();
  unu.on("dialog", (d) => void d.accept());
  await unu.getByRole("menuitem", { name: "Mută în coș" }).click();
  await unu.waitForURL(/\/leads$/);
  await unu.goto("/settings");
  await unu.getByRole("button", { name: "Șterge definitiv" }).click();
  await expect(unu.getByText("Coșul este gol.")).toBeVisible();
});

test("telefon: fără derulare orizontală, meniu funcțional", async ({ browser }) => {
  const ctx = await browser.newContext({ storageState: await unuCtx.storageState(), viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  for (const path of ["/dashboard", "/leads", "/leads/new", leadUrl, "/pipeline", "/tasks", "/reports", "/prospecting", "/calls", "/prospecting?tab=import", "/settings", "/activities"]) {
    await page.goto(path);
    await expect(page.locator("main h1:visible")).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
    await shot(page, `m-${path.replace(/\W+/g, "_").slice(0, 24)}`);
  }
  await page.getByRole("button", { name: "Deschide meniul" }).click();
  await page.getByRole("link", { name: "Pipeline" }).click();
  await page.waitForURL("**/pipeline");
  await ctx.close();
});

test("schimbarea parolei deconectează celelalte dispozitive", async ({ browser }) => {
  const next = "parola-noua-456";
  await unu.goto("/settings");
  await unu.getByLabel("Parola actuală").fill("gresita");
  await unu.getByLabel("Parola nouă", { exact: true }).fill(next);
  await unu.getByLabel("Repetă parola nouă").fill(next);
  await unu.getByRole("button", { name: "Schimbă parola" }).click();
  await expect(unu.getByText("Parola actuală nu este corectă.")).toBeVisible();
  await unu.getByLabel("Parola actuală").fill(PASSWORD);
  await unu.getByRole("button", { name: "Schimbă parola" }).click();
  await expect(unu.getByText("Parola a fost schimbată.")).toBeVisible();
  const { rows } = await db.query("select count(*)::int as n from auth.sessions s join public.workspace_members m on m.user_id = s.user_id where m.workspace_id = $1", [ws]);
  expect(rows[0].n).toBe(1);

  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto(leadUrl);
  await signIn(page, NAME, PASSWORD);
  await expect(page.getByText("Nume sau parolă greșită.")).toBeVisible();
  await signIn(page, NAME, next);
  await page.waitForURL(`**${leadUrl}`);
  await page.getByRole("button", { name: "Meniul aplicației" }).click();
  await page.getByRole("menuitem", { name: "Ieși de pe acest dispozitiv" }).click();
  await page.waitForURL("**/login");
  await ctx.close();
  await unu.goto("/dashboard");
  await expect(unu).toHaveURL(/\/dashboard/);
});

test("fără erori în consolă", () => expect(problems).toEqual([]));
