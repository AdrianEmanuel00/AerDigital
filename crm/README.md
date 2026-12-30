# AerDigital CRM

Aplicație internă pentru lead-uri: prospectare, contactare, pipeline, task-uri și rapoarte, pentru două sau mai multe persoane care lucrează simultan. Este independentă de site-ul public din rădăcina repo-ului: are dependențele, build-ul și găzduirea ei.

**Tehnologie:** Next.js (App Router) și TypeScript, Tailwind și componente shadcn/ui, Supabase (Postgres, Auth, Realtime), Zod, React Hook Form.

## Lucru local

Ai nevoie de Node 22 și Docker.

```sh
cd crm
npm install
npx supabase start          # pornește baza locală și afișează cheile
cp .env.example .env.local  # completează cu adresa și cheile afișate; NEXT_PUBLIC_SITE_URL=http://127.0.0.1:3000
npm run dev
```

Primul cont se creează ca în producție (pasul 2 de mai jos). SQL Editor local: http://127.0.0.1:54323. Emailurile trimise local apar la http://127.0.0.1:54324.

| Comandă | Ce verifică |
| --- | --- |
| `npm run typecheck`, `npm run lint` | tipuri și stil |
| `npm test` | reguli de acces, scor, duplicate, istoric, notificări, rapoarte, CSV (cere Supabase local) |
| `npm run build && npm run e2e` | aplicația în browser, cu doi utilizatori simultan (cere Supabase local) |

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
3. Authentication > Sign In / Providers: dezactivează „Allow new users to sign up”. (Baza respinge oricum orice cont fără invitație.)
4. Authentication > URL Configuration: pune adresa aplicației la Site URL și adaugă `https://ADRESA/auth/callback**` la Redirect URLs.

### 2. Cele două conturi

1. În SQL Editor:
   ```sql
   select private.bootstrap_workspace('AerDigital', 'emailul-tau@exemplu.ro');
   ```
   Rezultatul este `/invite/…`. Deschide `https://ADRESA/invite/…`, alege numele și parola. Acesta este contul de Owner. Linkul este valabil 7 zile, o singură dată; comanda refuză să ruleze dacă există deja un Owner.
2. În aplicație, pagina **Echipă**: scrie emailul partenerului, alege rolul și apasă „Creează invitația”. Trimite-i linkul copiat.
3. Partenerul deschide linkul și își alege parola.

Owner administrează echipa, setările agenției și ștergerea definitivă. Partenerul lucrează cu toate lead-urile, activitățile și task-urile.

### 3. Netlify

Planul gratuit Netlify permite proiecte comerciale. Setările de build sunt în `netlify.toml`, din rădăcina repo-ului.

1. Cont pe [app.netlify.com](https://app.netlify.com), cu GitHub, planul Free.
2. Add new project > Import an existing project > GitHub > `AerDigital`, ramura `main`. Câmpurile de build se completează singure din `netlify.toml`.
3. Environment variables, înainte de Deploy:

| Variabilă | Obligatorie | Unde o găsești |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | da | Supabase > Project Settings > Data API |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | da | Supabase > Project Settings > API Keys |
| `SUPABASE_SERVICE_ROLE_KEY` | da, bifează „Contains secret values” | Supabase > API Keys > secret key |
| `NEXT_PUBLIC_SITE_URL` | nu | numai dacă vrei ca linkurile de invitație să folosească alt domeniu decât cel deschis în browser |
| `GOOGLE_MAPS_API_KEY` | nu, „Contains secret values” | Google Cloud, vezi Prospectare |

4. Deploy. Pune adresa primită (`https://NUME.netlify.app`) în Supabase, la pasul 1.4.

De știut despre planul gratuit:

- 300 de credite pe lună: o publicare consumă 15, iar restul acoperă traficul. Publicările în care `crm/` nu s-a schimbat sunt sărite. Dacă creditele se termină, aplicația se oprește până luna următoare; nu se facturează nimic.
- Serverul rulează în SUA (Ohio); regiunea se poate schimba numai pe un plan plătit. Datele rămân stocate la Supabase, în Frankfurt, dar trec prin server la fiecare pagină, ceea ce adaugă și o mică întârziere.
- Contul gratuit are un singur membru. Nu afectează CRM-ul: partenerul are cont în aplicație, nu în Netlify.

**Alte variante.** Aplicația nu folosește nimic specific Netlify: `npm run build && npm start` merge pe orice server cu Node. Pe Vercel, setează Root Directory la `crm`; planul lor gratuit permite numai uz necomercial.

## Limite ale planului gratuit Supabase

- **Nu face backup automat.** Fă-l manual, vezi mai jos.
- Proiectul se oprește după aproximativ o săptămână fără activitate și se repornește din panoul Supabase.
- Serverul de email inclus trimite numai către membrii organizației Supabase și foarte puține mesaje. De aceea invitațiile sunt linkuri pe care le copiezi, iar Owner poate genera un link de resetare a parolei din pagina Echipă. Pentru „Am uitat parola” prin email către oricine, configurează un SMTP la Authentication > Emails.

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

## Prospectare

Fără cheie Google, pagina spune că prospectarea automată nu este disponibilă și oferă căutare manuală, adăugare și import CSV.

Cu `GOOGLE_MAPS_API_KEY` (Places API (New), cheie restricționată la acest API, cu limită de buget în Google Cloud) apar rezultate live. Condițiile Google permit salvarea ID-ului locului, dar nu și a numelui, telefonului sau adresei afișate. De aceea „Adaugă în CRM” deschide formularul cu rezultatul alături, iar datele le completezi după ce le confirmi, de exemplu de pe site-ul firmei. Costurile Google sunt separate.

Altă sursă: implementează tipul `Provider` din `src/lib/prospecting/index.ts` și adaug-o în lista de acolo.

## Cum este construit

- **Regulile sunt în baza de date** (`supabase/migrations`): RLS pe fiecare tabel, scor, istoric de etape, notificări, jurnal de audit. Interfața nu le poate ocoli.
- **Sincronizare:** o singură conexiune Realtime (`src/components/app/realtime.tsx`) reîncarcă datele paginii când se schimbă ceva în echipă și arată cine are deschis un lead.
- **Conflicte:** fiecare lead are o versiune. Modificările pe câmpuri diferite se combină; pe același câmp, aplicația arată ambele valori și cere alegerea.
- **Ora:** totul se afișează și se introduce în ora României, indiferent de calculator.
- **Scor:** reguli fixe, explicate pe pagina lead-ului; poate fi suprascris manual. Este un ordin de lucru, nu o probabilitate de vânzare.
- O persoană aparține unei singure echipe.
- După o migrație nouă: `npx supabase gen types typescript --local --schema public > src/lib/database.types.ts`.

Funcțiile AI (faza 5 din plan, opțională) nu sunt incluse. Locul potrivit este o acțiune de server nouă în `src/lib/actions`, care citește lead-ul și întoarce o propunere pe care utilizatorul o confirmă.
