"use server";

import { cookies, headers } from "next/headers";
import {
  CV_ACCESS_MAX_AGE,
  CV_COOKIE,
  CV_HINT_COOKIE,
  createCvToken,
  isCvAccessConfigured,
  verifyCvCode,
} from "@/utils/cv-access";

export type UnlockCvResult =
  | { ok: true }
  | { ok: false; error: "invalid" | "rate" | "config" };

/*
 * Con 10.000 códigos posibles hay que frenar los intentos. El contador vive en
 * memoria de cada instancia, así que no es un límite global estricto, pero
 * junto con la espera por intento vuelve impráctico probarlos todos.
 */
const MAX_FAILS = 5;
const WINDOW_MS = 15 * 60 * 1000;
const fails = new Map<string, { count: number; until: number }>();

function clientKey(h: Headers) {
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
}

export async function unlockCv(code: string): Promise<UnlockCvResult> {
  if (!isCvAccessConfigured()) return { ok: false, error: "config" };

  const key = clientKey(await headers());
  const now = Date.now();
  const entry = fails.get(key);
  if (entry && entry.until > now && entry.count >= MAX_FAILS) {
    return { ok: false, error: "rate" };
  }

  // Espera fija: igual para aciertos y fallos, y frena los intentos en serie.
  await new Promise((r) => setTimeout(r, 400));

  if (!verifyCvCode(String(code ?? ""))) {
    const current = entry && entry.until > now ? entry : { count: 0, until: now + WINDOW_MS };
    current.count += 1;
    fails.set(key, current);
    return { ok: false, error: current.count >= MAX_FAILS ? "rate" : "invalid" };
  }

  fails.delete(key);
  const store = await cookies();
  const base = {
    path: "/",
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    maxAge: CV_ACCESS_MAX_AGE,
  };
  store.set(CV_COOKIE, createCvToken(), { ...base, httpOnly: true });
  store.set(CV_HINT_COOKIE, "1", base);
  return { ok: true };
}
