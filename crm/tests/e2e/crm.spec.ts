import { readFileSync } from "node:fs";
import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { cleanup, createWorkspace, db, invite, PASSWORD } from "../local";

test.describe.configure({ mode: "serial" });

const shots = process.env.SHOTS;
const shot = async (page: Page, name: string) => { if (shots) await page.screenshot({ path: `${shots}/${name}.png` }); };
const stamp = Date.now().toString(36);
const [adiMail, mihaiMail] = [`adi-${stamp}@example.test`, `mihai-${stamp}@example.test`];
let ws: string, adiCtx: BrowserContext, mihaiCtx: BrowserContext, adi: Page, mihai: Page;
const problems: string[] = [];

async function join(browser: Browser, link: string, name: string) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => problems.push(`${name}: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource|WebSocket/.test(m.text())) problems.push(`${name}: ${m.text()}`); });
  await page.goto(link);
  await page.getByLabel("Numele tău").fill(name);
  await page.getByLabel("Parola").fill(PASSWORD);
  await page.getByRole("button", { name: "Creează contul" }).click();
  await page.waitForURL("**/dashboard");
  return [ctx, page] as const;
}
const live = (p: Page) => expect(p.getByText("Sincronizat în timp real").first()).toBeVisible();

test.beforeAll(async ({ browser }) => {
  ws = await createWorkspace("E2E");
  [adiCtx, adi] = await join(browser, `/invite/${await invite(ws, adiMail, "owner")}`, "Adi Owner");
});
test.afterAll(async () => {
  await adiCtx?.close();
  await mihaiCtx?.close();
  await cleanup(ws);
  await db.end();
});

test("vizitatorii neautentificați ajung la login", async ({ page, request }) => {
  for (const path of ["/dashboard", "/leads", "/pipeline", "/settings", "/leads/export"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login/);
  }
  expect(await (await request.get("/leads/export")).text()).not.toContain("Companie;");
});

test("Owner-ul invită partenerul, care își face cont", async ({ browser }) => {
  await live(adi);
  await adi.goto("/team");
  await adi.getByLabel("Email").fill(mihaiMail);
  await adi.getByRole("button", { name: "Creează invitația" }).click();
  const link = await adi.getByLabel("Link", { exact: true }).inputValue();
  [mihaiCtx, mihai] = await join(browser, link, "Mihai Partener");
  await live(mihai);
  await expect(adi.getByText("Mihai Partener").first()).toBeVisible();
  await mihai.goto("/team");
  await expect(mihai.getByRole("button", { name: "Creează invitația" })).toHaveCount(0);
  const again = await mihaiCtx.newPage();
  await again.goto(link);
  await expect(again.getByText("Invitația nu este valabilă")).toBeVisible();
  await again.close();
});

let leadUrl: string;
test("un lead adăugat de unul apare automat la celălalt", async () => {
  await mihai.goto("/leads");
  await expect(mihai.getByText("Baza este goală")).toBeVisible();
  await live(mihai);
  await adi.goto("/leads/new");
  await adi.getByRole("button", { name: "Adaugă lead-ul" }).click();
  await expect(adi.getByText("Numele companiei este obligatoriu", { exact: true })).toBeVisible();
  await adi.getByLabel("Nume companie").fill("Clinica Dentară Știința");
  await adi.getByLabel("Domeniu de activitate").selectOption("dental");
  await adi.getByLabel("Telefon", { exact: true }).fill("0722 333 444");
  await adi.getByLabel("Oraș").fill("Câmpina");
  await adi.getByLabel("Județ").selectOption("Prahova");
  await adi.getByLabel("Persoană de contact").fill("Dr. Ionescu");
  await adi.getByLabel("Stare website").selectOption("none");
  await adi.getByLabel("Nevoie digitală concretă").fill("Primesc programări doar la telefon");
  await adi.getByLabel("Valoare estimată").fill("4.500");
  await adi.getByLabel("Data ultimei verificări").fill("2026-12-20");
  await adi.getByRole("button", { name: "Adaugă lead-ul" }).click();
  await adi.waitForURL(/\/leads\/[0-9a-f-]{36}$/);
  leadUrl = new URL(adi.url()).pathname;
  await expect(adi.getByText("Nevoie digitală concretă identificată")).toBeVisible();
  await expect(mihai.getByRole("link", { name: "Clinica Dentară Știința" }).first()).toBeVisible();
  await expect(mihai.getByRole("row", { name: /Știința/ })).toContainText("80");
  await shot(adi, "lead");
});

test("duplicatele sunt semnalate înainte de salvare", async () => {
  await mihai.goto("/leads/new");
  await mihai.getByLabel("Nume companie").fill("Altă Firmă SRL");
  await mihai.getByLabel("Telefon", { exact: true }).fill("+40722333444");
  await mihai.getByLabel("Oraș").click();
  await expect(mihai.getByText("Posibil duplicat")).toBeVisible();
  await mihai.getByRole("button", { name: "Adaugă lead-ul" }).click();
  await expect(mihai.getByRole("alertdialog")).toContainText("același telefon");
  await expect(mihai.getByRole("alertdialog").getByRole("link", { name: "Deschide lead-ul" })).toHaveAttribute("href", leadUrl);
  await mihai.getByRole("button", { name: "Este altă firmă, adaugă" }).click();
  await mihai.waitForURL(/\/leads\/[0-9a-f-]{36}$/);
});

test("etapa se sincronizează în pipeline, prin drag and drop", async () => {
  await mihai.goto("/pipeline");
  await live(mihai);
  await adi.goto("/pipeline");
  const card = adi.getByRole("group", { name: "Clinica Dentară Știința" });
  const target = adi.getByRole("region", { name: "Calificat" });
  const [a, b] = [(await card.boundingBox())!, (await target.boundingBox())!];
  await adi.mouse.move(a.x + 40, a.y + 60);
  await adi.mouse.down();
  await adi.mouse.move(b.x + 60, b.y + 120, { steps: 12 });
  await adi.mouse.up();
  await expect(target.getByRole("group", { name: "Clinica Dentară Știința" })).toBeVisible();
  await expect(mihai.getByRole("region", { name: "Calificat" }).getByRole("group", { name: "Clinica Dentară Știința" })).toBeVisible();
  await shot(adi, "pipeline");

  // Pierdut cere motiv; renunțarea lasă cardul pe loc
  await mihai.getByRole("button", { name: "Mută Altă Firmă SRL" }).click();
  await mihai.getByRole("menuitem", { name: "Pierdut" }).click();
  await mihai.getByRole("button", { name: "Marchează pierdut" }).click();
  await expect(mihai.getByRole("dialog").getByText("Alege motivul", { exact: true }).last()).toBeVisible();
  await mihai.getByRole("button", { name: "Renunță" }).click();
  await expect(mihai.getByRole("region", { name: "Nou" }).getByRole("group", { name: "Altă Firmă SRL" })).toBeVisible();
  await mihai.getByRole("button", { name: "Mută Altă Firmă SRL" }).click();
  await mihai.getByRole("menuitem", { name: "Pierdut" }).click();
  await mihai.getByLabel("Motivul pierderii").selectOption("no_budget");
  await mihai.getByRole("button", { name: "Marchează pierdut" }).click();
  await expect(adi.getByRole("region", { name: "Pierdut" }).getByRole("group", { name: "Altă Firmă SRL" })).toBeVisible();
});

test("feedback-ul rămâne în istoric și creează întâlnirea", async () => {
  await adi.goto(`${leadUrl}?tab=feedback`);
  await live(adi);
  await mihai.goto(leadUrl);
  await expect(mihai.getByText("Adi Owner are deschis acum acest lead.")).toBeVisible();
  const open = () => mihai.getByRole("button", { name: "Înregistrează feedback" }).click();
  const dialog = mihai.getByRole("dialog");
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
  await shot(mihai, "feedback");
  await dialog.getByRole("button", { name: "Salvează feedback-ul" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(adi.getByText("Revin după sărbători")).toBeVisible();
  await expect(mihai.getByText("08.01.2027 11:30")).toBeVisible();

  await open();
  await dialog.getByRole("group", { name: /Rezultatul/ }).getByRole("button", { name: "Întâlnire programată" }).click();
  await dialog.getByRole("group", { name: "Nivel de interes" }).getByRole("button", { name: "Foarte interesat" }).click();
  await dialog.getByRole("button", { name: "Programări online" }).click();
  await dialog.getByLabel("Data și ora întâlnirii").fill("2027-02-10T09:00");
  await dialog.getByRole("button", { name: "Salvează feedback-ul" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(adi.getByRole("heading", { name: "Întâlnire programată" })).toBeVisible();
  await expect(adi.getByText("Revin după sărbători")).toBeVisible();
  await expect(mihai.getByLabel("Schimbă statusul")).toHaveValue("meeting_scheduled");
});

test("task-urile apar în dashboard-ul responsabilului și pot fi finalizate", async () => {
  await mihai.goto("/dashboard");
  await live(mihai);
  await adi.goto(`${leadUrl}?tab=tasks`);
  await adi.getByRole("button", { name: "Task nou" }).click();
  const dialog = adi.getByRole("dialog");
  await dialog.getByLabel("Ce este de făcut").selectOption("send_proposal");
  await expect(dialog.getByLabel("Titlu")).toHaveValue("Trimite ofertă");
  await dialog.getByLabel("Responsabil").selectOption({ label: "Mihai Partener" });
  await dialog.getByLabel("Termen limită").fill("2026-12-01T09:00");
  await dialog.getByRole("button", { name: "Adaugă task-ul" }).click();
  await expect(mihai.getByText("01.12.2026 09:00, întârziat")).toBeVisible();
  await expect(mihai.getByRole("button", { name: /Notificări, \d+ necitite/ })).toBeVisible();
  await mihai.getByRole("button", { name: /Notificări/ }).click();
  await expect(mihai.getByText("Adi Owner ți-a alocat task-ul „Trimite ofertă”")).toBeVisible();
  await shot(mihai, "notificari");
  await mihai.keyboard.press("Escape");
  await mihai.getByRole("checkbox", { name: "Finalizat: Trimite ofertă" }).click();
  await expect(mihai.getByText("01.12.2026 09:00, întârziat")).toHaveCount(0);
  await expect(adi.getByRole("checkbox", { name: "Finalizat: Trimite ofertă" })).toBeChecked();
});

test("editările simultane se combină, iar conflictul real cere o alegere", async () => {
  await Promise.all([adi.goto(`${leadUrl}/edit`), mihai.goto(`${leadUrl}/edit`)]);
  await expect(mihai.getByText("Adi Owner editează acum acest lead.")).toBeVisible();
  await adi.getByLabel("Adresă", { exact: true }).fill("Str. Unirii 5");
  await adi.getByLabel("Oraș").fill("Ploiești");
  await adi.getByRole("button", { name: "Salvează modificările" }).click();
  await adi.waitForURL(`**${leadUrl}`);
  await mihai.getByLabel("Nume juridic").fill("Știința Dentară SRL");
  await mihai.getByLabel("Oraș").fill("Sinaia");
  await mihai.getByRole("button", { name: "Salvează modificările" }).click();
  const dialog = mihai.getByRole("alertdialog");
  await expect(dialog).toContainText("Adi Owner a modificat aceleași câmpuri");
  await expect(dialog).toContainText("Ploiești");
  await expect(dialog).not.toContainText("Unirii");
  await shot(mihai, "conflict");
  await dialog.getByLabel(/Valoarea lui Adi Owner/).check();
  await dialog.getByRole("button", { name: "Salvează alegerile" }).click();
  await mihai.waitForURL(`**${leadUrl}`);
  for (const text of ["Str. Unirii 5", "Știința Dentară SRL", "Ploiești, Prahova"]) await expect(adi.getByText(text)).toBeVisible();
});

test("follow-up-urile restante sunt evidențiate și filtrabile", async () => {
  await db.query("update public.leads set next_follow_up_at = now() - interval '1 day' where workspace_id = $1 and company_name like 'Clinica%'", [ws]);
  await adi.goto("/leads?overdue=1");
  await expect(adi.getByRole("row", { name: /Știința/ })).toContainText("restant");
  await expect(adi.getByText("1 companie după filtrele alese")).toBeVisible();
  await adi.goto("/dashboard");
  await expect(adi.getByRole("heading", { name: "Restante (1)" })).toBeVisible();
  await shot(adi, "dashboard");
});

test("importul CSV: mapare, diacritice, duplicate, raport; exportul se poate reimporta", async () => {
  await adi.goto("/prospecting?tab=import");
  // Windows-1250, separator „;”, ca din Excel românesc
  const csv = Buffer.concat([
    Buffer.from("Denumire firma;Localitate;Judet;Tel;E-mail;Domeniu\r\n"),
    Buffer.from([0xaa]), Buffer.from("tefan Instala"), Buffer.from([0xfe]), Buffer.from("ii;Bra"), Buffer.from([0xba]), Buffer.from("ov;Brasov;0733 000 111;contact@stefan.ro;instalatii\r\n"),
    Buffer.from("Stefan Instalatii SRL;Brasov;Brasov;0733000111;;\r\n"),
    Buffer.from("Clinica;Campina;Prahova;0722333444;;\r\n"),
    Buffer.from("Email Gresit;Iasi;Iasi;;nu-e-email;\r\n"),
    Buffer.from(";Iasi;Iasi;0744;;\r\n"),
  ]);
  await adi.locator("input[type=file]").setInputFiles({ name: "firme.csv", mimeType: "text/csv", buffer: csv });
  await expect(adi.getByText("5 rânduri, codare windows-1250")).toBeVisible();
  await adi.getByRole("button", { name: "Verifică fișierul" }).click();
  await expect(adi.getByText("1 rânduri gata de import, 2 posibile duplicate, 2 cu erori.")).toBeVisible();
  await shot(adi, "import");
  await adi.getByRole("button", { name: "Importă 1 lead-uri" }).click();
  await expect(adi.getByText("1 importate, 2 duplicate sărite, 2 respinse, din 5 rânduri.")).toBeVisible();

  await adi.goto("/leads?q=stefan");
  await expect(adi.getByRole("row", { name: /Ștefan Instalații/ })).toContainText("Firme de instalații");
  await adi.goto("/leads");
  const [download] = await Promise.all([adi.waitForEvent("download"), adi.getByRole("link", { name: "Export" }).click()]);
  const text = readFileSync(await download.path(), "utf8");
  expect(text.charCodeAt(0)).toBe(0xfeff);
  expect(text).toContain("Clinica Dentară Știința");
  expect(text.split("\r\n").filter(Boolean)).toHaveLength(4);
  await adi.goto("/prospecting?tab=import");
  await adi.locator("input[type=file]").setInputFiles({ name: "export.csv", mimeType: "text/csv", buffer: Buffer.from(text) });
  await adi.getByRole("button", { name: "Verifică fișierul" }).click();
  await expect(adi.getByText("0 rânduri gata de import, 3 posibile duplicate, 0 cu erori.")).toBeVisible();
  await expect(adi.getByText("se folosește valoarea implicită")).toHaveCount(0);
});

test("căutarea, filtrele, sortarea și coloanele", async () => {
  await adi.goto("/leads");
  const search = adi.getByRole("combobox", { name: "Caută în lead-uri" });
  await search.fill("0722 333");
  await expect(adi.getByRole("listbox").getByRole("option")).toHaveCount(2);
  await search.fill("stiinta");
  await expect(adi.getByRole("listbox").getByRole("option")).toHaveCount(1);
  await search.press("ArrowDown");
  await search.press("Enter");
  await adi.waitForURL(`**${leadUrl}`);
  await adi.goto("/leads");
  await adi.getByRole("button", { name: "Filtre" }).click();
  await adi.getByRole("dialog").getByLabel("Website").selectOption("no");
  await expect(adi.getByText("1 companie după filtrele alese")).toBeVisible();
  await adi.goto("/leads?sort=company_name&dir=asc");
  await expect(adi.getByRole("row").nth(1)).toContainText("Altă Firmă");
  await adi.getByRole("button", { name: "Coloane" }).click();
  await adi.getByLabel("Oraș", { exact: true }).uncheck();
  await adi.getByRole("button", { name: "Mută Telefon mai în față" }).click();
  await adi.waitForTimeout(800);
  await adi.reload();
  await expect(adi.getByRole("columnheader", { name: "Oraș" })).toHaveCount(0);
  await shot(adi, "leads");
});

test("rapoarte, prospectare fără sursă, activitate, setări", async () => {
  await adi.goto(leadUrl);
  await adi.getByLabel("Schimbă statusul").selectOption("won");
  await adi.getByLabel("Valoarea contractului").fill("5200,50");
  await adi.getByRole("button", { name: "Marchează câștigat" }).click();
  await expect(adi.getByText("5.200,50 RON")).toBeVisible();
  await adi.goto("/reports?period=7");
  await expect(adi.getByRole("row", { name: /Valoarea contractelor/ })).toContainText("5.200,50 RON");
  await expect(adi.getByRole("row", { name: /^Apeluri/ })).toContainText("2");
  await shot(adi, "reports");
  await adi.goto("/prospecting");
  await expect(adi.getByText("Prospectarea automată nu este disponibilă")).toBeVisible();
  await shot(adi, "prospecting");
  await adi.goto("/activities");
  await expect(adi.getByText("Client câștigat")).toBeVisible();
  await adi.goto("/tasks?who=all");
  await expect(adi.getByText("10.02.2027 09:00")).toBeVisible();
  await adi.goto("/settings");
  await expect(adi.getByText("Jurnal de modificări")).toBeVisible();
  await shot(adi, "settings");
});

test("coșul și ștergerea definitivă sunt numai pentru Owner", async () => {
  await mihai.goto(leadUrl);
  await mihai.getByRole("button", { name: "Mai multe acțiuni" }).click();
  await expect(mihai.getByRole("menuitem", { name: "Mută în coș" })).toHaveCount(0);
  await mihai.keyboard.press("Escape");
  await adi.goto("/leads?q=Altă");
  await adi.getByRole("link", { name: "Altă Firmă SRL" }).first().click();
  await adi.getByRole("button", { name: "Mai multe acțiuni" }).click();
  adi.on("dialog", (d) => void d.accept());
  await adi.getByRole("menuitem", { name: "Mută în coș" }).click();
  await adi.waitForURL(/\/leads$/);
  await adi.goto("/settings");
  await adi.getByRole("button", { name: "Șterge definitiv" }).click();
  await expect(adi.getByText("Coșul este gol.")).toBeVisible();
});

test("telefon: fără derulare orizontală, meniu funcțional", async ({ browser }) => {
  const ctx = await browser.newContext({ storageState: await adiCtx.storageState(), viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  for (const path of ["/dashboard", "/leads", "/leads/new", leadUrl, "/pipeline", "/tasks", "/reports", "/prospecting", "/prospecting?tab=import", "/team", "/settings", "/activities"]) {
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

test("resetarea parolei prin link și prin email, apoi login", async ({ browser }) => {
  await adi.goto("/team");
  await adi.getByRole("button", { name: "Administrează Mihai Partener" }).click();
  await adi.getByRole("menuitem", { name: /resetare/ }).click();
  const link = await adi.getByLabel("Link", { exact: true }).inputValue();
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const choose = async (password: string) => {
    await page.getByLabel("Parola nouă").fill(password);
    await page.getByLabel("Repetă parola").fill(password);
    await page.getByRole("button", { name: "Salvează parola" }).click();
    await page.waitForURL("**/dashboard");
  };
  await page.goto(link);
  await page.getByRole("button", { name: "Continuă" }).click();
  await page.waitForURL("**/reset-password");
  await choose("parola-noua-456");
  await page.getByRole("button", { name: "Contul meu" }).click();
  await page.getByRole("menuitem", { name: "Ieși din cont" }).click();
  await page.waitForURL("**/login");
  await page.getByLabel("Email").fill(mihaiMail);
  await page.getByLabel("Parola").fill("gresita");
  await page.getByRole("button", { name: "Intră în cont" }).click();
  await expect(page.getByText("Email sau parolă greșită.")).toBeVisible();
  await shot(page, "login");

  await page.goto("/forgot-password");
  await page.getByLabel("Email").fill(mihaiMail);
  await page.getByRole("button", { name: "Trimite linkul" }).click();
  await expect(page.getByText("Dacă există un cont")).toBeVisible();
  let mail = "";
  await expect(async () => {
    const list = await (await fetch(`http://127.0.0.1:54324/api/v1/search?query=to:${mihaiMail}`)).json() as { messages: { ID: string }[] };
    mail = ((await (await fetch(`http://127.0.0.1:54324/api/v1/message/${list.messages[0]!.ID}`)).json()) as { HTML: string }).HTML;
  }).toPass();
  await page.goto(/href="([^"]+)"/.exec(mail)![1]!.replace(/&amp;/g, "&"));
  await page.waitForURL("**/reset-password");
  await choose("parola-finala-789");
  await ctx.close();
});

test("dezactivarea scoate partenerul din aplicație", async () => {
  await adi.goto("/team");
  await adi.getByRole("button", { name: "Administrează Mihai Partener" }).click();
  await adi.getByRole("menuitem", { name: "Dezactivează accesul" }).click();
  await expect(adi.getByText("· dezactivat")).toBeVisible();
  await mihai.goto("/leads");
  await expect(mihai.getByText("Contul nu are acces")).toBeVisible();
});

test("fără erori în consolă", () => expect(problems).toEqual([]));
