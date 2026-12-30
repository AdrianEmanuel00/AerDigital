"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { readInvitation } from "@/lib/invitations";
import { fail, invalid, ok, type Result } from "@/lib/result";
import { password } from "@/lib/schemas";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { safeNext, siteUrl } from "@/lib/urls";

export type FormState = Result | null;

export async function login(_: FormState, form: FormData): Promise<FormState> {
  const parsed = z.object({ email: z.email("Email invalid"), password: z.string().min(1, "Introdu parola") })
    .safeParse({ email: String(form.get("email")).trim(), password: form.get("password") });
  if (!parsed.success) return invalid(parsed.error);
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    if (error.status === 429) return fail("Prea multe încercări. Așteaptă câteva minute.");
    return fail(error.code === "invalid_credentials" ? "Email sau parolă greșită." : "Autentificarea nu este disponibilă acum. Încearcă din nou.");
  }
  redirect(safeNext(form.get("next")));
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}

export async function requestReset(_: FormState, form: FormData): Promise<FormState> {
  const email = z.email("Email invalid").safeParse(String(form.get("email")).trim().toLowerCase());
  if (!email.success) return invalid(email.error);
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email.data, {
    redirectTo: `${siteUrl(await headers())}/auth/callback?next=/reset-password`,
  });
  // Nu dezvăluim dacă adresa există; problemele de trimitere rămân în loguri.
  if (error) console.error("[reset]", error.code, error.message);
  return ok(undefined);
}

export async function confirmRecovery(_: FormState, form: FormData): Promise<FormState> {
  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ type: "recovery", token_hash: String(form.get("token_hash")) });
  if (error) return fail("Linkul a expirat sau a fost deja folosit. Cere unul nou.");
  redirect("/reset-password");
}

export async function setPassword(_: FormState, form: FormData): Promise<FormState> {
  const parsed = password.safeParse(form.get("password"));
  if (!parsed.success) return invalid(parsed.error);
  if (form.get("confirm") !== parsed.data) return fail("Parolele nu coincid.");
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data });
  if (error) return fail(error.code === "same_password" ? "Alege o parolă diferită de cea veche." : "Parola nu a putut fi schimbată. Cere un link nou.");
  redirect("/dashboard");
}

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
  return error ? fail("Parola nu a putut fi schimbată.") : ok(undefined);
}

/** Creează contul invitatului. Baza de date verifică din nou invitația, în aceeași tranzacție cu crearea contului. */
export async function acceptInvitation(_: FormState, form: FormData): Promise<FormState> {
  const token = String(form.get("token"));
  const invitation = await readInvitation(token);
  if (!invitation) return fail("Invitația a expirat sau a fost deja folosită.");
  const name = z.string().trim().min(2, "Scrie numele tău").max(120).safeParse(form.get("full_name"));
  if (!name.success) return invalid(name.error);
  const pass = password.safeParse(form.get("password"));
  if (!pass.success) return invalid(pass.error);

  const { error } = await createAdminClient().auth.admin.createUser({
    email: invitation.email, password: pass.data, email_confirm: true,
    user_metadata: { full_name: name.data, invite_token: token },
  });
  if (error) {
    console.error("[invite]", error.code, error.message);
    return fail(error.code === "email_exists" ? "Există deja un cont cu acest email. Autentifică-te." : "Contul nu a putut fi creat. Încearcă din nou.");
  }
  const supabase = await createClient();
  await supabase.auth.signInWithPassword({ email: invitation.email, password: pass.data });
  redirect("/dashboard");
}
