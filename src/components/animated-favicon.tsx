"use client";

import { useEffect } from "react";

/*
 * Favicon animado: el logo se dibuja trazo a trazo en la pestaña, se rellena,
 * se queda un momento completo y vuelve a empezar, en bucle. Chrome y Safari
 * no animan favicons SVG, así que se dibuja cada cuadro en un <canvas> y se
 * reemplaza el <link rel="icon">. Con la pestaña oculta (requestAnimationFrame
 * se detiene) o al desmontar, se restaura el icono original (src/app/icon.png).
 */

const VIEWBOX = 100;
const SIZE = 64; // resolución del canvas; el navegador la escala a 16-32 px
const BG = "#242424"; // mismo gris del círculo de src/app/icon.png
const DURATION = 4000; // ms que tarda en dibujarse y rellenarse
const HOLD = 1500; // ms que el logo se queda completo antes de repetir
const START_DELAY = 400; // ms tras la carga, para que la pestaña ya muestre el icono

type Piece = {
  d: string;
  /** Ventana del trazo, en fracción de DURATION. */
  start: number;
  end: number;
};

// Las tres piezas del logo, en el orden en que se dibujan.
const PIECES: Piece[] = [
  {
    // Rombo exterior (contorno doble)
    d: "M49.293 12.707C49.6835 12.3166 50.3165 12.3166 50.707 12.707L87.293 49.293C87.6834 49.6835 87.6834 50.3165 87.293 50.707L50.707 87.293C50.3165 87.6834 49.6835 87.6834 49.293 87.293L12.707 50.707C12.3166 50.3165 12.3166 49.6835 12.707 49.293L49.293 12.707ZM50.707 19.9951C50.3165 19.6046 49.6835 19.6046 49.293 19.9951L19.9951 49.293C19.6047 49.6835 19.6046 50.3165 19.9951 50.707L49.293 80.0049C49.6835 80.3954 50.3165 80.3954 50.707 80.0049L80.0049 50.707C80.3954 50.3165 80.3953 49.6835 80.0049 49.293L50.707 19.9951Z",
    start: 0,
    end: 0.45,
  },
  {
    // Barra diagonal
    d: "M60.7196 28.0024C61.1101 27.6119 61.7441 27.6119 62.1346 28.0024L64.3641 30.2329C64.7544 30.6234 64.7546 31.2565 64.3641 31.6469L31.4217 64.5883C31.0312 64.9786 30.3981 64.9788 30.0077 64.5883L27.7782 62.3589C27.3877 61.9684 27.3879 61.3353 27.7782 60.9448L60.7196 28.0024Z",
    start: 0.22,
    end: 0.58,
  },
  {
    // Bandera
    d: "M43.1128 22.2591C43.5032 21.8687 44.1363 21.8689 44.5269 22.2591L73.0181 50.7494C73.648 51.3793 73.2019 52.4563 72.3111 52.4564H43.6997C43.1474 52.4564 42.6997 52.0087 42.6997 51.4564V48.3041C42.6997 47.7518 43.1474 47.3041 43.6997 47.3041H59.8696C60.7604 47.3039 61.2066 46.226 60.5767 45.5961L40.8833 25.9037C40.4928 25.5131 40.4928 24.8792 40.8833 24.4886L43.1128 22.2591Z",
    start: 0.38,
    end: 0.72,
  },
];

const FILL_START = 0.65;
const FILL_END = 0.95;

const clamp = (t: number) => Math.min(1, Math.max(0, t));
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const phase = (t: number, start: number, end: number) => easeInOut(clamp((t - start) / (end - start)));

function pathLength(d: string): number {
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", d);
  return path.getTotalLength();
}

export function AnimatedFavicon() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const links = Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]'));
    if (links.length === 0) return;
    const originals = links.map((link) => link.href);

    const canvas = document.createElement("canvas");
    canvas.width = SIZE;
    canvas.height = SIZE;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const pieces = PIECES.map((piece) => ({
      ...piece,
      path: new Path2D(piece.d),
      length: pathLength(piece.d),
    }));

    const drawFrame = (t: number) => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, SIZE, SIZE);
      ctx.scale(SIZE / VIEWBOX, SIZE / VIEWBOX);

      ctx.fillStyle = BG;
      ctx.beginPath();
      ctx.arc(50, 50, 50, 0, Math.PI * 2);
      ctx.fill();

      const fill = phase(t, FILL_START, FILL_END);
      ctx.strokeStyle = "#fff";
      ctx.lineJoin = "round";
      ctx.lineCap = "round";

      for (const piece of pieces) {
        const drawn = phase(t, piece.start, piece.end);
        if (drawn > 0) {
          // El trazo es más grueso mientras se dibuja y se afina al rellenarse.
          ctx.lineWidth = 3 - 2 * fill;
          ctx.setLineDash([piece.length * drawn, piece.length]);
          ctx.stroke(piece.path);
        }
        if (fill > 0) {
          ctx.globalAlpha = fill;
          ctx.fillStyle = "#fff";
          ctx.fill(piece.path, "evenodd");
          ctx.globalAlpha = 1;
        }
      }
      ctx.setLineDash([]);

      const url = canvas.toDataURL("image/png");
      for (const link of links) link.href = url;
    };

    const restore = () => links.forEach((link, i) => (link.href = originals[i]));

    let frame = 0;
    let delay = 0;

    const play = () => {
      cancelAnimationFrame(frame);
      let last = 0;
      let lastT = -1;
      const startedAt = performance.now();
      const tick = (now: number) => {
        const t = Math.min(((now - startedAt) % (DURATION + HOLD)) / DURATION, 1);
        // ~30 fps mientras se dibuja; durante la pausa el cuadro no cambia.
        if (t !== lastT && (now - last >= 33 || t === 1)) {
          last = now;
          lastT = t;
          drawFrame(t);
        }
        frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    };

    /*
     * Mientras la página carga, la pestaña muestra el indicador de carga en
     * lugar del favicon: la animación arranca recién después del evento load,
     * con un respiro para que el navegador vuelva a pintar el icono.
     */
    const playSoon = () => {
      window.clearTimeout(delay);
      delay = window.setTimeout(play, START_DELAY);
    };

    // Oculta, la pestaña muestra el icono fijo; al volver, el bucle se reanuda.
    const onVisibility = () => {
      if (document.visibilityState === "visible") playSoon();
      else {
        window.clearTimeout(delay);
        cancelAnimationFrame(frame);
        restore();
      }
    };

    if (document.readyState === "complete") playSoon();
    else window.addEventListener("load", playSoon, { once: true });
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.removeEventListener("load", playSoon);
      document.removeEventListener("visibilitychange", onVisibility);
      window.clearTimeout(delay);
      cancelAnimationFrame(frame);
      restore();
    };
  }, []);

  return null;
}
