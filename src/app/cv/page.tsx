import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";

import { CvGate } from "@/components/cv-access";
import { hasCvAccess } from "@/utils/cv-access";
import CvContent from "./cv-content";

/**
 * El CV sólo se envía a quien tiene la cookie de acceso, que se obtiene con el
 * código de 4 dígitos (ver src/utils/cv-access.ts). Sus textos (`CvPage`) no
 * viajan en el proveedor global del layout: llegan aquí, y sólo tras verificar.
 */
export default async function CvPage() {
  if (!(await hasCvAccess())) return <CvGate />;

  const messages = await getMessages();
  return (
    <NextIntlClientProvider messages={{ CvPage: messages.CvPage }}>
      <CvContent />
    </NextIntlClientProvider>
  );
}
