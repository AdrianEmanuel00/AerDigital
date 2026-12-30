import { TZDate } from "@date-fns/tz";
import { addDays, format } from "date-fns";

export const TZ = "Europe/Bucharest";

const ron = new Intl.NumberFormat("ro-RO", { maximumFractionDigits: 2 });
const bani = new Intl.NumberFormat("ro-RO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const money = (v: number | string | null | undefined) => (v == null ? "—" : `${(Number.isInteger(Number(v)) ? ron : bani).format(Number(v))} RON`);
export const num = (v: number) => ron.format(v);
export const percent = (part: number, total: number) =>
  total ? `${((part / total) * 100).toLocaleString("ro-RO", { maximumFractionDigits: 1 })}%` : "—";

const at = (iso: string) => new TZDate(new Date(iso).getTime(), TZ);
/** DD.MM.YYYY. Datele fără oră (YYYY-MM-DD) nu trec prin fus orar. */
export const date = (iso: string | null | undefined) =>
  !iso ? "—" : /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso.split("-").reverse().join(".") : format(at(iso), "dd.MM.yyyy");
export const dateTime = (iso: string | null | undefined) => (iso ? format(at(iso), "dd.MM.yyyy HH:mm") : "—");
export const time = (iso: string) => format(at(iso), "HH:mm");

/** Valoare pentru <input type="datetime-local">, în ora României. */
export const toLocalInput = (iso: string | null | undefined) => (iso ? format(at(iso), "yyyy-MM-dd'T'HH:mm") : "");
/** Invers: ora introdusă este ora României, indiferent de setările calculatorului. */
export const fromLocalInput = (v: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(v);
  if (!m) return null;
  const [, y, mo, d, h, mi] = m.map(Number);
  return new Date(new TZDate(y, mo - 1, d, h, mi, TZ).getTime()).toISOString();
};

export const today = () => format(TZDate.tz(TZ), "yyyy-MM-dd");
/** Miezul nopții (ora României) la `offset` zile de azi, ca ISO UTC. */
export const dayStart = (offset = 0) => fromLocalInput(`${format(addDays(TZDate.tz(TZ), offset), "yyyy-MM-dd")}T00:00`)!;
/** Peste `days` zile la ora dată, pentru <input type="datetime-local">. */
export const inDays = (days: number, hour = "10:00") => `${format(addDays(TZDate.tz(TZ), days), "yyyy-MM-dd")}T${hour}`;

export const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("");

/** Link extern sigur: numai http(s). */
export function externalHref(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

/** Fără diacritice, litere mici. Oglindește private.fold din baza de date. */
export const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();

/** Număr în format internațional pentru wa.me (implicit România). */
export function waNumber(phone: string) {
  const d = phone.replace(/\D/g, "").replace(/^00/, "");
  return d.startsWith("0") ? `40${d.slice(1)}` : d;
}
