"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type Lenis from "lenis";
import type { Engine } from "@/three/engine";
import { FLAVOURS } from "@/data/flavours";
import { TOWNS } from "@/data/towns";
import Logo from "./Logo";
import Pointer from "./Pointer";

const FAQ = [
  { q: "How much caffeine is in a can?", a: "80 mg in a 250 ml can. That is 32 mg in every 100 ml." },
  { q: "Who should not drink RIDE?", a: "RIDE is not recommended for children, pregnant or breastfeeding women, or anyone sensitive to caffeine." },
  { q: "Which flavours are there?", a: "Four: Classic, Red Berry, Sugar Free and Glow Apple. All come in the 250 ml can." },
  { q: "Who makes RIDE?", a: "Cargills Food & Beverage Ltd, part of Cargills (Ceylon) PLC. RIDE has been made in Sri Lanka since 2020." },
];

/** Stands in for the 3D cans in the flat version */
const poster = (
  // eslint-disable-next-line @next/next/no-img-element -- a static site has no image service
  <img className="poster" src="./cans.webp" alt="Four RIDE cans: Classic, Red Berry, Sugar Free and Glow Apple" width={1600} height={900} />
);
/** One can, cut out of the same picture. The browser only loads it when it is shown. */
const still = (i: number) => <i className="still" aria-hidden="true" style={{ backgroundImage: "url(./cans.webp)", backgroundPosition: `${(i * 100) / 3}% 0` }} />;

export default function Experience() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<Engine | null>(null);
  const lenis = useRef<Lenis | null>(null);
  const towns = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);
  const [ready, setReady] = useState(false);
  const [flat, setFlat] = useState(false);
  const [stage, setStage] = useState(0);

  const go = useCallback((id: string) => (e: React.MouseEvent) => {
    const el = document.getElementById(id);
    // Without the 3D scene a link is just a link, and Ctrl or Cmd still opens a new tab.
    if (!el || !engine.current || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    // The rest of what a link does: a new address, a step for the Back button, and Tab goes on from there.
    if (location.hash !== `#${id}`) history.pushState(null, "", `#${id}`);
    el.focus({ preventScroll: true });
    const chapters = el.dataset.chapter !== undefined && el.dataset.chapter !== "0";
    // land inside the chapter, once its scene has settled
    const y = el.getBoundingClientRect().top + window.scrollY + (chapters ? Math.min(90, window.innerHeight * 0.1) : 0);
    if (lenis.current) lenis.current.scrollTo(y, { duration: 1.6 });
    else window.scrollTo({ top: y });
  }, []);

  useEffect(() => {
    let dead = false;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const low = matchMedia("(pointer: coarse)").matches || (navigator.hardwareConcurrency || 8) <= 4;
    const clean: (() => void)[] = [];
    const on = <K extends keyof WindowEventMap>(k: K, f: (e: WindowEventMap[K]) => void, o?: AddEventListenerOptions) => {
      window.addEventListener(k, f, o);
      clean.push(() => window.removeEventListener(k, f));
    };

    (async () => {
      let E: Engine | undefined;
      // Smooth scrolling is a nicety: without it the page scrolls like any other.
      const smooth = calm ? undefined : import("lenis").then((m) => m.default, () => undefined);
      try {
        const { Engine } = await import("@/three/engine");
        if (dead || !canvas.current) return;
        E = new Engine({
          canvas: canvas.current, base: "./", low, still: calm,
          onProgress: (p) => !dead && setProgress(p),
          onStage: (i) => !dead && setStage(i),
          onFrame: (en) => {
            const box = towns.current;
            if (!box) return;
            const vis = en.labelsOn > 0.02;
            box.style.visibility = vis ? "visible" : "hidden";
            if (!vis) return;
            box.style.opacity = String(en.labelsOn);
            en.labels.forEach((l, i) => {
              const s = box.children[i] as HTMLElement;
              s.style.transform = `translate(${l.x.toFixed(1)}px,${l.y.toFixed(1)}px)`;
              s.dataset.on = String(l.on);
            });
          },
        });
        await E.load();
      } catch (err) {
        console.warn("3D scene unavailable, showing the flat version.", err);
        E?.dispose();
        if (!dead) { setFlat(true); setReady(true); }
        return;
      }
      const Smooth = await smooth;
      if (dead) { E.dispose(); return; }
      start(E, Smooth);
    })();

    function start(E: Engine, Smooth?: typeof Lenis) {
      engine.current = E;
      if (process.env.NODE_ENV === "development") (window as unknown as { __ride: Engine }).__ride = E; // to try things in the console

      if (Smooth) {
        const l = (lenis.current = new Smooth({ autoRaf: true, lerp: 0.11, anchors: false }));
        clean.push(() => { l.destroy(); lenis.current = null; });
        // Back and Forward win over a glide that is still on its way
        on("popstate", () => { l.stop(); l.start(); });
      }

      /* scroll position -> story time */
      const chapters = [...document.querySelectorAll<HTMLElement>("[data-chapter]")];
      let box: { top: number; pin: number; inner: HTMLElement }[] = [];
      const measure = () => {
        const vh = window.innerHeight;
        box = chapters.map((c) => ({ top: c.getBoundingClientRect().top + window.scrollY, pin: Math.max(1, c.offsetHeight - vh), inner: c.firstElementChild as HTMLElement }));
        E.resize();
        read();
      };
      const read = () => {
        const y = window.scrollY, vh = window.innerHeight;
        let t = 0;
        box.forEach((b, i) => {
          const d = y - b.top;
          if (d >= 0 || i === 0) t = i + 0.6 * Math.min(1, Math.max(0, d / b.pin)) + 0.4 * Math.min(1, Math.max(0, (d - b.pin) / vh));
          const enter = i === 0 ? 1 : Math.min(1, Math.max(0, (d + vh * 0.42) / (vh * 0.34)));
          const leave = i === box.length - 1 ? 0 : Math.min(1, Math.max(0, (d - b.pin - vh * 0.02) / (vh * 0.3)));
          const shown = enter * (1 - leave);
          b.inner.style.opacity = String(shown);
          // Only see-through, not hidden: screen readers and the Tab key still have to find every chapter.
          b.inner.style.pointerEvents = shown < 0.01 ? "none" : "";
        });
        E.target = t;
        const past = box.length ? y - (box[box.length - 1].top + box[box.length - 1].pin + vh) : -1;
        canvas.current!.closest<HTMLElement>(".site")!.dataset.past = String(past > -vh * 0.94);
        if (past > 0) E.stop(); else if (!document.hidden) E.start();
      };
      on("scroll", read, { passive: true });
      on("resize", measure);
      // Tab can land on something in a chapter that is still faded out: go to where that chapter is in full view
      on("focusin", (e) => {
        const i = chapters.findIndex((c) => c !== e.target && c.contains(e.target as Node));
        if (i >= 0) requestAnimationFrame(() => document.activeElement === e.target && Number(box[i].inner.style.opacity) < 0.9 && window.scrollTo({ top: box[i].top + (i ? box[i].pin * 0.5 : 0), behavior: "instant" }));
      });
      document.fonts?.ready.then(() => !dead && measure());
      const vis = () => (document.hidden ? E.stop() : read());
      document.addEventListener("visibilitychange", vis);
      clean.push(() => document.removeEventListener("visibilitychange", vis));

      /* look around with the pointer, drag sideways to spin the can */
      let id = -1, px = 0, py = 0, lock = false;
      const up = () => { id = -1; E.dragging = false; };
      on("pointermove", (e) => {
        if (e.pointerType === "mouse") E.pointer.set((e.clientX / window.innerWidth) * 2 - 1, 1 - (e.clientY / window.innerHeight) * 2);
        if (e.pointerId !== id) return;
        if (!e.buttons) return up(); // released outside the window
        const dx = e.clientX - px, dy = e.clientY - py;
        if (!lock && Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy)) lock = true;
        if (!lock) return;
        px = e.clientX; py = e.clientY;
        E.spin += dx * 0.011; E.spinV = Math.max(-14, Math.min(14, dx * 0.55));
      });
      on("pointerdown", (e) => {
        // Only the main button: the menu of the right one can swallow the release, and the can would stick to the pointer.
        if (e.button !== 0 || (e.target as Element).closest("a,button,details,.solid")) return;
        id = e.pointerId; px = e.clientX; py = e.clientY; lock = false; E.dragging = true;
      });
      on("pointerup", up); on("pointercancel", up);

      measure();
      E.T = E.target;
      E.start();
      setReady(true);
      E.introOn = true;
      clean.push(() => { engine.current = null; E.dispose(); });
    }

    return () => { dead = true; clean.forEach((f) => f()); };
  }, []);

  const inFlavours = stage >= 1 && stage <= 4;

  return (
    <div className={`site${flat ? " flat" : ""}`} data-stage={stage} data-ready={ready}>
      <div ref={towns} className="towns" aria-hidden="true">
        {TOWNS.map((t) => <span key={t.name} data-side={t.side} data-town={t.name}><b>{t.name}</b></span>)}
      </div>

      <div className="loader" aria-hidden={ready} role="status">
        <div className="fill" style={{ ["--p" as string]: progress }}>
          <Logo /><Logo />
        </div>
        <span className="sr">Loading RIDE</span>
      </div>

      <header className="bar">
        <a href="#top" onClick={go("top")} className="brand"><Logo title="RIDE" /></a>
        <nav aria-label="Main">
          <a href="#classic" onClick={go("classic")}>Flavours</a>
          <a href="#inside" onClick={go("inside")}>What’s inside</a>
          <a href="#road" onClick={go("road")}>The road</a>
          <a href="#cricket" onClick={go("cricket")}>Cricket</a>
        </nav>
        <a href="#buy" onClick={go("buy")} className="btn">Where to buy</a>
      </header>

      <nav className="picker" aria-label="Choose a flavour" data-show={inFlavours}>
        {FLAVOURS.map((f, i) => (
          <a key={f.id} href={`#${f.slug}`} data-drink={i} onClick={go(f.slug)} aria-current={stage === i + 1 ? "true" : undefined} tabIndex={inFlavours ? 0 : -1} style={{ ["--c" as string]: f.id === "apple" ? "#17181a" : f.hi }}>
            <i /><span>{f.name}</span>
          </a>
        ))}
      </nav>

      <main>
        <div className="scene" aria-hidden="true"><canvas ref={canvas} /></div>
        {flat ? poster : <noscript>{poster}</noscript>}
        <section id="top" tabIndex={-1} className="chapter hero" data-chapter="0" style={{ ["--len" as string]: 1.7 }}>
          <div className="pin">
            <h1>Real Energy, made in Sri Lanka.</h1>
            <div className="aside">
              <p>Four flavours in a 250 ml can. Built for long shifts, late nights and last overs.</p>
              <a className="btn big" href="#classic" onClick={go("classic")}>See the flavours</a>
            </div>
          </div>
        </section>

        {FLAVOURS.map((f, i) => (
          <section key={f.id} id={f.slug} tabIndex={-1} className={`chapter flavour ${f.id}`} data-chapter={i + 1} style={{ ["--len" as string]: 2.4, ["--ink" as string]: f.ink }}>
            <div className="pin">
              <div className="copy">
                <h2><span className="sr">{f.name}. </span>{f.line}</h2>
                <p>{f.body}{f.hint && <span className="hint"> {f.hint}</span>}</p>
              </div>
              {still(i)}
            </div>
          </section>
        ))}

        <section id="inside" tabIndex={-1} className="chapter inside" data-chapter="5" style={{ ["--len" as string]: 2.8 }}>
          <div className="pin">
            <h2>Crack it open.</h2>
            <dl>
              <div><dt>Caffeine</dt><dd>80 mg</dd></div>
              <div><dt>Taurine</dt><dd>1,000 mg</dd></div>
              <div><dt>In every can</dt><dd>250 ml</dd></div>
            </dl>
          </div>
        </section>

        <section id="road" tabIndex={-1} className="chapter road" data-chapter="6" style={{ ["--len" as string]: 3.4 }}>
          <div className="pin">
            <div className="copy">
              <h2>1,800 km around the pearl.</h2>
              <p>In June 2025, fourteen riders from Bikerholics circled Sri Lanka with RIDE. North from Colombo to Jaffna, down the east coast, and home through Galle.</p>
            </div>
          </div>
        </section>

        <section id="cricket" tabIndex={-1} className="chapter cricket" data-chapter="7" style={{ ["--len" as string]: 2.3 }}>
          <div className="pin">
            <div className="copy">
              <h2>Official energy drink partner of Sri Lanka Cricket.</h2>
              <p>On board since June 2025, with the men’s and women’s national teams.</p>
            </div>
          </div>
        </section>

        <section id="lineup" tabIndex={-1} className="chapter lineup" data-chapter="8" style={{ ["--len" as string]: 1.9 }}>
          <div className="pin">
            <h2>Pick your RIDE.</h2>
            <div className="cols">
              {FLAVOURS.map((f, i) => (
                <a key={f.id} href={`#${f.slug}`} data-drink={i} onClick={go(f.slug)} style={{ ["--ink" as string]: f.ink }}
                  onPointerEnter={() => engine.current && (engine.current.hover = i)} onPointerLeave={() => engine.current && (engine.current.hover = -1)}
                  onFocus={() => engine.current && (engine.current.hover = i)} onBlur={() => engine.current && (engine.current.hover = -1)}>
                  {still(i)}
                  <span>{f.name}</span>
                </a>
              ))}
            </div>
          </div>
        </section>
      </main>

      <section id="buy" tabIndex={-1} className="solid buy">
        <div className="wrap">
          <div>
            <h2>Find a cold one near you.</h2>
            <p>Pick up RIDE at supermarkets and neighbourhood shops across the island, or have it delivered with your groceries.</p>
            <a className="btn big" href="https://cargillsonline.com">Shop at Cargills Online</a>
          </div>
          <p className="stat"><strong>556</strong> Cargills Food City stores, in all 25 districts</p>
        </div>
      </section>

      <section className="solid faq">
        <div className="wrap">
          <h2>Good to know</h2>
          <div>
            {FAQ.map((x) => <details key={x.q}><summary>{x.q}</summary><p>{x.a}</p></details>)}
          </div>
        </div>
      </section>

      <footer className="solid foot">
        <div className="wrap">
          <Logo className="giant" />
          <div className="cells">
            <p><b>Contains caffeine.</b> Not recommended for children, pregnant or breastfeeding women, or people sensitive to caffeine.</p>
            <p>Cargills Food &amp; Beverage Ltd<br />40 York Street, Colombo 01<br />Sri Lanka</p>
            <p><a href="tel:+94112427777">+94 11 242 7777</a><br /><a href="mailto:contact@cargillsceylon.com">contact@cargillsceylon.com</a></p>
          </div>
        </div>
      </footer>
      <Pointer stage={stage} />
    </div>
  );
}
