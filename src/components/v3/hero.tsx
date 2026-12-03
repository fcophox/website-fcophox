"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { ArrowRight } from "lucide-react";

import { GradientField } from "@/components/gradient-field";
import { RotatingTitle, type RotatingTitleItem } from "@/components/v3/rotating-title";

/*
 * Entrada del hero en CSS, no con framer-motion: la animación de JS escribía
 * opacidad 0 inline en el HTML del servidor y el texto sólo aparecía al
 * hidratar, que en un móvil lento son segundos de pantalla vacía. En CSS corre
 * desde el primer pintado, con o sin JavaScript. Con movimiento reducido sólo
 * hay fundido.
 */
const HERO_RISE_CSS = `
@keyframes hero-rise{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@keyframes hero-fade{from{opacity:0}to{opacity:1}}
.hero-rise{animation:hero-rise .55s cubic-bezier(.23,1,.32,1) both}
@media (prefers-reduced-motion:reduce){.hero-rise{animation-name:hero-fade}}
`;


/**
 * Hero de la v3. Conserva el fondo y el avatar del hero anterior. El H1 rota
 * entre tres frases (`V3.Hero.titles`), cada una con su parte destacada.
 *
 * Las tres frases se apilan en la misma celda de una grilla: la grilla toma el
 * alto de la más larga, así el contenido de abajo no salta al cambiar. La
 * rotación vive en RotatingTitle, que comparte con /portfolio.
 */
export function HeroV3() {
  const t = useTranslations("V3.Hero");
  const titles = t.raw("titles") as RotatingTitleItem[];

  const rise = (delay: number) => ({ animationDelay: `${delay}s` });

  return (
    <section
      className="dark bg-background text-foreground relative min-h-screen flex flex-col items-start justify-center overflow-hidden text-left py-20"
      style={{ backgroundColor: "var(--background, #101012)" }}
    >
      <style>{HERO_RISE_CSS}</style>
      <div className="absolute inset-0 w-full h-full z-0 overflow-hidden">
        <div className="absolute inset-x-0 top-0 h-screen overflow-hidden">
          <div
            className="absolute inset-0 bg-gradient-to-br from-primary/20 via-background to-secondary/20"
            aria-hidden
          />
          <GradientField className="absolute inset-0" />
        </div>
      </div>

      {/*
        `dm-container`, no `dm-container-hero`: ese último sube el tope a 1600px
        y dejaba el hero desplazado respecto al resto de las secciones, que
        paran en 1440px.
      */}
      <div className="relative z-10 dm-container flex flex-col items-start">
        <div style={rise(0.1)} className="hero-rise relative mb-6">
          <div className="absolute -inset-3 rounded-full bg-primary/15 blur-xl" aria-hidden />
          <div className="relative w-16 h-16 md:w-20 md:h-20 rounded-full overflow-hidden ring-1 ring-border/60 shadow-lg shadow-background/40">
            <Image
              src="/brand/francisco-avatar.webp"
              alt="Francisco Hormazábal"
              fill
              sizes="80px"
              priority
              className="object-cover"
            />
          </div>
        </div>

        <p
          style={rise(0.2)}
          className="hero-rise text-label font-mono uppercase text-foreground/80 mb-6"
        >
          {t("eyebrow")}
        </p>

        <h1
          style={rise(0.3)}
          className="hero-rise grid text-display font-normal text-foreground mb-6"
        >
          <RotatingTitle titles={titles} />
        </h1>

        <p style={rise(0.4)} className="hero-rise text-subtitle text-muted max-w-3xl mb-10 text-pretty">
          {t("description")}
        </p>

        <div style={rise(0.5)} className="hero-rise flex flex-col sm:flex-row gap-4 w-full sm:w-auto">
          <a
            href="#productos"
            className="px-8 py-3 rounded-full bg-primary text-background font-medium hover:scale-105 transition-transform duration-200 shadow-lg shadow-primary/25 flex items-center justify-center gap-2"
          >
            {t("ctaPrimary")}
            <ArrowRight className="w-4 h-4" aria-hidden />
          </a>
          <a
            href="#experiencia"
            className="px-8 py-3 rounded-full bg-surface text-foreground font-medium hover:scale-105 transition-transform duration-200 border border-border flex items-center justify-center gap-2"
          >
            {t("ctaSecondary")}
          </a>
        </div>
      </div>
    </section>
  );
}
