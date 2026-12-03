#!/usr/bin/env node
/**
 * Genera las variables de entorno del código de acceso al CV.
 *
 *   node scripts/cv-access-code.mjs 1234
 *
 * Imprime CV_ACCESS_SECRET y CV_ACCESS_HASH para pegarlas en .env.local y en
 * Vercel (Settings → Environment Variables). Si CV_ACCESS_SECRET ya está en el
 * entorno lo reutiliza; si no, crea uno nuevo. Cambiar cualquiera de las dos
 * invalida los accesos ya entregados.
 */
import { createHmac, randomBytes } from "node:crypto";

const code = process.argv[2];
if (!/^\d{4}$/.test(code ?? "")) {
  console.error("Uso: node scripts/cv-access-code.mjs <código de 4 dígitos>");
  process.exit(1);
}

const secret = process.env.CV_ACCESS_SECRET || randomBytes(32).toString("hex");
const hash = createHmac("sha256", secret).update(`cv-code:${code}`).digest("hex");

console.log(`CV_ACCESS_SECRET=${secret}`);
console.log(`CV_ACCESS_HASH=${hash}`);
