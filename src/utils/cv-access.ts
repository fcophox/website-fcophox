import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

/**
 * Acceso al CV con un código de 4 dígitos.
 *
 * El código no está en el repositorio (que es público): sólo vive su huella,
 * `CV_ACCESS_HASH` = HMAC-SHA256(`CV_ACCESS_SECRET`, "cv-code:<código>"), y las
 * dos van en variables de entorno. Sin el secreto, la huella no sirve para
 * probar los 10.000 códigos posibles fuera de línea. Para cambiar el código:
 * `node scripts/cv-access-code.mjs <código>`.
 *
 * Quien acierta recibe una cookie httpOnly firmada con el mismo secreto. La
 * firma incluye la huella, así que cambiar el código anula todos los accesos
 * ya entregados.
 */

export const CV_COOKIE = "cv_access";
/** Marca legible desde el navegador sólo para saltarse el modal; no da acceso. */
export const CV_HINT_COOKIE = "cv_unlocked";
export const CV_ACCESS_MAX_AGE = 60 * 60 * 24 * 30; // 30 días

function config() {
  const secret = process.env.CV_ACCESS_SECRET;
  const hash = process.env.CV_ACCESS_HASH;
  if (!secret || !hash) return null;
  return { secret, hash };
}

export function isCvAccessConfigured() {
  return config() !== null;
}

function hmac(secret: string, value: string) {
  return createHmac("sha256", secret).update(value).digest("hex");
}

function safeEqual(a: string, b: string) {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

export function verifyCvCode(code: string) {
  const cfg = config();
  if (!cfg || !/^\d{4}$/.test(code)) return false;
  return safeEqual(hmac(cfg.secret, `cv-code:${code}`), cfg.hash);
}

export function createCvToken() {
  const cfg = config();
  if (!cfg) throw new Error("CV_ACCESS_SECRET / CV_ACCESS_HASH no configurados");
  const exp = Math.floor(Date.now() / 1000) + CV_ACCESS_MAX_AGE;
  return `${exp}.${hmac(cfg.secret, `cv-session:${exp}:${cfg.hash}`)}`;
}

function verifyCvToken(token: string | undefined) {
  const cfg = config();
  if (!cfg || !token) return false;
  const [expRaw, sig] = token.split(".");
  const exp = Number(expRaw);
  if (!Number.isFinite(exp) || !sig || exp < Date.now() / 1000) return false;
  return safeEqual(hmac(cfg.secret, `cv-session:${exp}:${cfg.hash}`), sig);
}

export async function hasCvAccess() {
  const store = await cookies();
  return verifyCvToken(store.get(CV_COOKIE)?.value);
}
