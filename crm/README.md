# AerDigital CRM

Aplicație internă pentru lead-uri: prospectare, contactare, pipeline, task-uri și rapoarte, folosită în comun, de pe mai multe dispozitive în același timp. Este independentă de site-ul public din rădăcina repo-ului: are dependențele, build-ul și găzduirea ei.

**Tehnologie:** Next.js (App Router) și TypeScript, Tailwind și componente shadcn/ui, Supabase (Postgres, Auth, Realtime), Zod, React Hook Form.

## Lucru local

Ai nevoie de Node 22 și Docker.

```sh
cd crm
npm install
npx supabase start          # pornește baza locală și afișează cheile
cp .env.example .env.local  # completează cu adresa și cheia publică (publishable) afișate
npm run dev
```

Numele și parola se stabilesc ca în producție (pasul 2 de mai jos). SQL Editor local: http://127.0.0.1:54323.

| Comandă | Ce verifică |
| --- | --- |
| `npm run typecheck`, `npm run lint` | tipuri și stil |
| `npm test` | reguli de acces, scor, duplicate, istoric, notificări, rapoarte, CSV (cere Supabase local) |
| `npm run build && npm run e2e` | aplicația în browser, pe două dispozitive simultan (cere Supabase local) |

Testele refuză să ruleze pe o bază care nu este locală.

## Punere în funcțiune

### 1. Supabase

1. Creează un proiect nou, regiunea Frankfurt (eu-central-1). Nu folosi un proiect existent al altei aplicații.
2. Aplică migrațiile:
   ```sh
   npx supabase login
   npx supabase link --project-ref REFERINTA_PROIECTULUI
   npx supabase db push
   ```
   Fără terminal: rulează în SQL Editor fișierele din `supabase/migrations`, în ordinea numelui.
3. Authentication > Sign In / Providers: dezactivează „Allow new users to sign up”. (Baza respinge oricum conturile create din afară.)

### 2. Numele și parola

Toți intră cu același nume și aceeași parolă, cerute o singură dată pe fiecare dispozitiv. În SQL Editor:

```sql
select private.set_shared_access('NUMELE', 'PAROLA');
```

Aceeași comandă schimbă numele sau parola, inclusiv dacă parola a fost uitată. Parola se poate schimba și din aplicație, la **Setări**. Dispozitivele deja conectate cer datele noi în cel mult o oră.

Repo-ul este public: nu scrie parola în cod, în documentație sau într-un commit. Alege una lungă, pe care nu o folosești în altă parte, pentru că adresa aplicației poate fi găsită de oricine.

Contul fiind comun, aplicația nu arată cine a făcut o modificare și nu are rapoarte pe persoană.

### 3. Netlify

Planul gratuit Netlify permite proiecte comerciale. Setările de build sunt în `netlify.toml`, din rădăcina repo-ului.

1. Cont pe [app.netlify.com](https://app.netlify.com), cu GitHub, planul Free.
2. Add new project > Import an existing project > GitHub > `AerDigital`, ramura `main`. Câmpurile de build se completează singure din `netlify.toml`.
3. Environment variables, înainte de Deploy:

| Variabilă | Obligatorie | Unde o găsești |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | da | Supabase > Project Settings > Data API |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | da | Supabase > Project Settings > API Keys |

4. Deploy. Deschide adresa primită (`https://NUME.netlify.app`) și intră cu numele și parola de la pasul 2.

Aplicația nu are nevoie de cheia secretă Supabase. Nu o adăuga nicăieri.

De știut despre planul gratuit:

- 300 de credite pe lună: o publicare consumă 15, iar restul acoperă traficul. Publicările în care `crm/` nu s-a schimbat sunt sărite. Dacă creditele se termină, aplicația se oprește până luna următoare; nu se facturează nimic.
- Serverul rulează în SUA (Ohio); regiunea se poate schimba numai pe un plan plătit. Datele rămân stocate la Supabase, în Frankfurt, dar trec prin server la fiecare pagină, ceea ce adaugă și o mică întârziere.
- Contul gratuit are un singur membru. Nu afectează CRM-ul: partenerul intră în aplicație, nu în Netlify.

**Alte variante.** Aplicația nu folosește nimic specific Netlify: `npm run build && npm start` merge pe orice server cu Node. Pe Vercel, setează Root Directory la `crm`; planul lor gratuit permite numai uz necomercial.

## Limite ale planului gratuit Supabase

- **Nu face backup automat.** Fă-l manual, vezi mai jos.
- Proiectul se oprește după aproximativ o săptămână fără activitate și se repornește din panoul Supabase.

## Backup și restaurare

Adresa bazei: Supabase > Connect > Session pooler.

```sh
# backup: conturi, lead-uri, istoric, tot
npx supabase db dump --db-url "ADRESA_BAZEI" --data-only --use-copy --schema public,auth -f backup-AAAA-LL-ZZ.sql

# restaurare: numai într-un proiect NOU și gol, după `supabase db push`
psql "ADRESA_BAZEI_NOI" --single-transaction -v ON_ERROR_STOP=1 -f backup-AAAA-LL-ZZ.sql
```

Fișierul conține date personale și parole criptate: păstrează-l într-un loc privat, niciodată în Git. Pentru o copie doar a lead-urilor, folosește Export din pagina Lead-uri; fișierul se poate importa înapoi.

## Date demo

`supabase/demo.sql` adaugă 10 firme inventate, marcate `[DEMO]`. Nu rulează automat. Comanda de ștergere este la începutul fișierului.

## Căutarea automată de lead-uri

„Caută lead-uri” găsește firmele dintr-un județ, le verifică site-ul și le ordonează după scor. Nu are nevoie de chei și nu costă nimic.

1. **Sursa:** [Overture Maps Places](https://docs.overturemaps.org/guides/places/), un catalog public actualizat lunar (licențe CDLA-Permissive-2.0, Apache-2.0 și CC0, care permit salvarea și folosirea comercială). Aplicația citește direct numai porțiunile care acoperă județul ales. Prima căutare din lună pregătește indexul, în câteva secunde.
2. **Filtre:** rămân firmele cu telefon românesc. Ies lanțurile, instituțiile, firmele închise, dublurile și cele din branșa noastră (`src/lib/finder/classify.ts`).
3. **Verificarea site-ului:** o singură cerere pentru pagina principală, cu `robots.txt` respectat (`audit.ts`, `fetch.ts`). Un site care ne blochează sau răspunde greu este „neclar”, nu „căzut”.
4. **Scor (`score.ts`), 0-100:** nevoie, maximum 70, și potrivire, maximum 30. Nevoia pornește de la site (lipsește, nu se deschide, este blocat de browser, neadaptat pentru telefon etc.) și crește cu cât clienții caută online serviciul respectiv și cu cât mai multe firme similare din oraș au deja site. Potrivirea ține de valoarea domeniului, nișa prioritară, telefonul mobil și siguranța datelor. Punctele sunt explicate la fiecare firmă; două firme cu aceeași situație primesc același scor.

Căutarea rulează cât timp pagina este deschisă și continuă de unde a rămas. `npm run test:live` verifică sursa și site-uri reale fără să atingă baza de date.

„De sunat” conține numai firmele alese: de sunat, revenim, nu au răspuns, sunate, încheiate.

## Cum este construit

- **Regulile sunt în baza de date** (`supabase/migrations`): RLS pe fiecare tabel, scor, istoric de etape, notificări, jurnal de audit. Interfața nu le poate ocoli.
- **Sincronizare:** o singură conexiune Realtime (`src/components/app/realtime.tsx`) reîncarcă datele paginii când se schimbă ceva pe alt dispozitiv și arată dacă un lead este deschis și în altă parte.
- **Conflicte:** fiecare lead are o versiune. Modificările pe câmpuri diferite se combină; pe același câmp, aplicația arată ambele valori și cere alegerea.
- **Ora:** totul se afișează și se introduce în ora României, indiferent de calculator.
- **Scor:** reguli fixe, explicate pe pagina lead-ului; poate fi suprascris manual. Este un ordin de lucru, nu o probabilitate de vânzare.
- **Acces:** numele comun corespunde unui singur cont Supabase, cu o adresă internă `@crm.invalid` care nu primește emailuri. Fără sesiune, baza nu întoarce niciun rând. Schema permite mai multe conturi, dar interfața nu le folosește.
- După o migrație nouă: `npx supabase gen types typescript --local --schema public > src/lib/database.types.ts`.

Funcțiile AI (faza 5 din plan, opțională) nu sunt incluse. Locul potrivit este o acțiune de server nouă în `src/lib/actions`, care citește lead-ul și întoarce o propunere pe care utilizatorul o confirmă.
