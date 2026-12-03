"use client";

import { useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Loader2, LockKeyhole, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { unlockCv } from "@/app/cv/actions";

/** Enlace del formulario de contacto con la solicitud del código ya escrita. */
export const CV_REQUEST_HREF = "/contact?form=message&topic=cv";

const LENGTH = 4;

/**
 * Los 4 dígitos del código. Avanza solo, acepta pegar el código entero y se
 * envía al completar el último dígito. `onUnlocked` corre tras el acierto,
 * cuando la cookie de acceso ya está puesta.
 */
export function CvAccessForm({ onUnlocked, autoFocus = true }: { onUnlocked: () => void; autoFocus?: boolean }) {
  const t = useTranslations("CvAccess");
  const [digits, setDigits] = useState<string[]>(Array(LENGTH).fill(""));
  const [error, setError] = useState<"invalid" | "rate" | "config" | null>(null);
  const [shake, setShake] = useState(0);
  const [pending, startTransition] = useTransition();
  const inputs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    if (autoFocus) inputs.current[0]?.focus();
  }, [autoFocus]);

  const submit = (code: string) => {
    if (code.length !== LENGTH || pending) return;
    startTransition(async () => {
      const res = await unlockCv(code);
      if (res.ok) {
        onUnlocked();
        return;
      }
      setError(res.error);
      setShake((n) => n + 1);
      setDigits(Array(LENGTH).fill(""));
      requestAnimationFrame(() => inputs.current[0]?.focus());
    });
  };

  const fill = (start: number, value: string) => {
    const chars = value.replace(/\D/g, "").slice(0, LENGTH - start).split("");
    if (!chars.length) return;
    const next = [...digits];
    chars.forEach((c, i) => (next[start + i] = c));
    setDigits(next);
    setError(null);
    const last = Math.min(start + chars.length, LENGTH - 1);
    inputs.current[last]?.focus();
    const code = next.join("");
    if (code.length === LENGTH) submit(code);
  };

  const onKeyDown = (i: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !digits[i] && i > 0) {
      e.preventDefault();
      const next = [...digits];
      next[i - 1] = "";
      setDigits(next);
      inputs.current[i - 1]?.focus();
    } else if (e.key === "ArrowLeft" && i > 0) {
      inputs.current[i - 1]?.focus();
    } else if (e.key === "ArrowRight" && i < LENGTH - 1) {
      inputs.current[i + 1]?.focus();
    }
  };

  const code = digits.join("");

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit(code);
      }}
      className="flex flex-col gap-6"
    >
      <motion.div
        key={shake}
        animate={shake ? { x: [0, -10, 10, -6, 6, 0] } : undefined}
        transition={{ duration: 0.4 }}
        className="flex justify-center gap-3"
      >
        {digits.map((d, i) => (
          <input
            key={i}
            ref={(el) => {
              inputs.current[i] = el;
            }}
            value={d}
            onChange={(e) => {
              const v = e.target.value.replace(/\D/g, "");
              if (!v) {
                const next = [...digits];
                next[i] = "";
                setDigits(next);
                return;
              }
              // Si ya había un dígito, se queda con el último tecleado.
              fill(i, v.length > 1 && d ? v.slice(-1) : v);
            }}
            onKeyDown={(e) => onKeyDown(i, e)}
            onPaste={(e) => {
              e.preventDefault();
              fill(i, e.clipboardData.getData("text"));
            }}
            onFocus={(e) => e.target.select()}
            type="password"
            inputMode="numeric"
            autoComplete={i === 0 ? "one-time-code" : "off"}
            pattern="[0-9]*"
            maxLength={LENGTH}
            disabled={pending}
            aria-label={t("digit", { n: i + 1 })}
            aria-invalid={error === "invalid" || undefined}
            className={`size-14 md:size-16 rounded-2xl bg-surface border text-center text-title-card font-medium text-foreground caret-primary focus:outline-none transition-colors disabled:opacity-60 ${
              error ? "border-red-400/60" : "border-border/30 focus:border-primary/70"
            }`}
          />
        ))}
      </motion.div>

      <p role="alert" aria-live="polite" className="min-h-5 text-center text-body-sm text-red-300">
        {error && t(error)}
      </p>

      <button
        type="submit"
        disabled={pending || code.length !== LENGTH}
        className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-primary text-white font-medium hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        {pending ? (
          <>
            <Loader2 className="size-4 animate-spin" aria-hidden />
            {t("checking")}
          </>
        ) : (
          t("submit")
        )}
      </button>

      <p className="text-center text-body-sm text-muted">
        {t("noCode")}{" "}
        <Link href={CV_REQUEST_HREF} className="text-primary underline underline-offset-4 hover:text-primary/80">
          {t("requestLink")}
        </Link>
      </p>
    </form>
  );
}

function CvAccessHeader() {
  const t = useTranslations("CvAccess");
  return (
    <div className="flex flex-col items-center text-center gap-4 mb-8">
      <div className="size-12 rounded-xl bg-primary/15 border border-primary/30 flex items-center justify-center">
        <LockKeyhole className="size-5 text-primary" aria-hidden />
      </div>
      <h2 id="cv-access-title" className="text-title-section font-medium text-foreground">
        {t("title")}
      </h2>
      <p className="text-body-sm text-muted max-w-sm text-pretty">{t("desc")}</p>
    </div>
  );
}

const noopSubscribe = () => () => {};

function hasHint() {
  return document.cookie.split("; ").some((c) => c === "cv_unlocked=1");
}

/**
 * Sustituye a `<Link href="/cv">`: abre el modal del código, salvo que el
 * visitante ya lo haya ingresado (entonces navega directo). La comprobación
 * real la hace /cv en el servidor; la marca sólo evita pedirlo dos veces.
 */
export function CvLink({ className, children }: { className?: string; children: React.ReactNode }) {
  const t = useTranslations("CvAccess");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  // true sólo en el cliente: el portal necesita document.body.
  const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    const trigger = triggerRef.current;
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
      trigger?.focus();
    };
  }, [open]);

  return (
    <>
      <a
        ref={triggerRef}
        href="/cv"
        className={className}
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
          e.preventDefault();
          if (hasHint()) router.push("/cv");
          else setOpen(true);
        }}
      >
        {children}
      </a>

      {mounted &&
        createPortal(
          <AnimatePresence>
            {open && (
              <motion.div
                key="cv-access"
                role="dialog"
                aria-modal="true"
                aria-labelledby="cv-access-title"
                className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                onClick={() => setOpen(false)}
              >
                <motion.div
                  initial={{ opacity: 0, y: 16, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.98 }}
                  transition={{ type: "spring", duration: 0.35, bounce: 0.15 }}
                  onClick={(e) => e.stopPropagation()}
                  className="relative w-full max-w-md rounded-3xl bg-background border border-border/30 p-8 md:p-10 shadow-2xl"
                >
                  <button
                    ref={closeRef}
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label={t("close")}
                    className="absolute top-4 right-4 size-10 rounded-full bg-surface/80 border border-border/30 text-muted hover:text-foreground flex items-center justify-center transition-colors"
                  >
                    <X className="size-4" aria-hidden />
                  </button>
                  <CvAccessHeader />
                  <CvAccessForm onUnlocked={() => router.push("/cv")} />
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
}

/** Lo que ve quien entra a /cv sin código: el mismo formulario, en la página. */
export function CvGate() {
  const t = useTranslations("CvAccess");
  const router = useRouter();
  return (
    <main className="w-full flex-1 flex flex-col items-center justify-center py-24">
      <div className="dm-container w-full flex justify-center">
        <div className="w-full max-w-md rounded-3xl bg-surface/30 border border-border/20 p-8 md:p-10">
          <CvAccessHeader />
          <CvAccessForm onUnlocked={() => router.refresh()} />
          <div className="mt-8 text-center">
            <Link href="/" className="text-body-sm text-muted hover:text-foreground transition-colors">
              {t("backHome")}
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
