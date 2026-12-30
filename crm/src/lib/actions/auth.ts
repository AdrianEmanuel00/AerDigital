"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { fail, invalid, ok, type Result } from "@/lib/result";
import { password } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";
import { loginEmail, safeNext } from "@/lib/urls";

export type FormState = Result | null;

export async function login(_: FormState, form: FormData): Promise<FormState> {
  const parsed = z.object({ name: z.string().trim().min(1, "Introdu numele").max(100), password: z.string().min(1, "Introdu parola").max(200) })
    .safeParse({ name: form.get("name"), password: form.get("password") });
  if (!parsed.success) return invalid(parsed.error);
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: loginEmail(parsed.data.name), password: parsed.data.password });
  if (error) {
    if (error.status === 429) return fail("Prea multe încercări. Așteaptă câteva minute.");
    return fail(error.status === 400 ? "Nume sau parolă greșită." : "Autentificarea nu este disponibilă acum. Încearcă din nou.");
  }
  redirect(safeNext(form.get("next")));
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}

/** Schimbă parola comună și deconectează celelalte dispozitive. */
export async function changePassword(_: FormState, form: FormData): Promise<FormState> {
  const parsed = password.safeParse(form.get("password"));
  if (!parsed.success) return invalid(parsed.error);
  if (form.get("confirm") !== parsed.data) return fail("Parolele nu coincid.");
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user?.email) return fail("Sesiunea a expirat.");
  const { error: wrong } = await supabase.auth.signInWithPassword({ email: data.user.email, password: String(form.get("current")) });
  if (wrong) return fail("Parola actuală nu este corectă.");
  const { error } = await supabase.auth.updateUser({ password: parsed.data });
  if (error) return fail(error.code === "same_password" ? "Alege o parolă diferită de cea veche." : "Parola nu a putut fi schimbată.");
  await supabase.auth.signOut({ scope: "others" });
  return ok(undefined);
}
