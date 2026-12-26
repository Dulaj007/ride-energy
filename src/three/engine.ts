import * as THREE from "three";
import { FLAVOURS } from "@/data/flavours";
import { studioEnv } from "./env";
import { dropletNormals, grainNormals } from "./textures";
import { Can, CAN_H, metalMaterial } from "./can";
import { brandLetter, wordGeometry } from "./letters";
import { Liquid, Drops, type RibbonShape } from "./liquid";
import { Props } from "./props";
import { Island } from "./island";
import { cricketBall, wicket } from "./ball";
import { Backdrop, THEMES } from "./stage";
import { back, clamp, lerp, ss, track } from "./util";

const TAU = Math.PI * 2;
/** Chapters of the story. T = chapter + 0..0.6 while its copy is pinned, + 0.6..1 while the next one arrives. */
export const HERO = 0, FLAVOUR0 = 1, INSIDE = 5, ISLAND = 6, CRICKET = 7, LINEUP = 8;

/* Every ribbon crosses the front of the can low down (over the small print) and hides behind it at
   mid-height, so the RIDE name on the can is never covered. */
const RIBBONS: { a: RibbonShape; b: RibbonShape; crown: number; drops: number }[] = [
  { a: { turns: 1.22, phase: 5.2, y0: -3.3, y1: 3.1, rad: 1.9, flare: 0.4, width: 0.58, thick: 0.12, seed: 3 }, b: { turns: 0.66, phase: 1.15, y0: 0.9, y1: -1.2, rad: 2.3, flare: 0.5, width: 0.4, thick: 0.09, seed: 8 }, crown: 0, drops: 0.55 },
  { a: { turns: 0.92, phase: 5.75, y0: -2.9, y1: 2.7, rad: 2.0, flare: 0.5, width: 0.46, thick: 0.12, seed: 12 }, b: { turns: 0.62, phase: 1.3, y0: 2.4, y1: 0.4, rad: 2.2, flare: 0.3, width: 0.34, thick: 0.09, seed: 5 }, crown: 1, drops: 0.6 },
  { a: { turns: 1.2, phase: 6.05, y0: 3.3, y1: -3.1, rad: 1.8, flare: 0.35, width: 0.46, thick: 0.1, seed: 19 }, b: { turns: 0.7, phase: 1.0, y0: -1.2, y1: 1.6, rad: 2.2, flare: 0.35, width: 0.36, thick: 0.09, seed: 27 }, crown: 0, drops: 1 },
  { a: { turns: 0.95, phase: 5.69, y0: -2.9, y1: 2.6, rad: 2.1, flare: 0.5, width: 0.74, thick: 0.14, seed: 41 }, b: { turns: 0.6, phase: 1.4, y0: 2.3, y1: 0.6, rad: 2.3, flare: 0.25, width: 0.34, thick: 0.09, seed: 33 }, crown: 1, drops: 0.6 },
];

/** the two strands that climb out of the opened can */
const SPOUT: RibbonShape[] = [
  { turns: 1.35, phase: 0.4, y0: -0.6, y1: 6.4, rad: 1.35, flare: 1.35, width: 0.62, thick: 0.2, seed: 6 },
  { turns: 1.2, phase: 3.5, y0: -0.6, y1: 5.2, rad: 1.25, flare: 1.4, width: 0.5, thick: 0.18, seed: 17 },
];

/** one moment of every chapter, each with everything of that chapter in the picture */
const REHEARSAL = [HERO, FLAVOUR0, FLAVOUR0 + 1, FLAVOUR0 + 2, FLAVOUR0 + 3, INSIDE + 0.3, ISLAND + 0.3, CRICKET + 0.2, LINEUP + 0.2];
/** lets the browser draw the loading screen between two heavy steps */
const breath = () => new Promise((r) => setTimeout(r, 0));

export interface EngineOptions { canvas: HTMLCanvasElement; base: string; low: boolean; still: boolean; onProgress: (p: number) => void; onStage: (i: number) => void; onFrame?: (e: Engine) => void }

export class Engine {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(26, 1.6, 0.5, 120);
  back = new Backdrop();
  can!: Can;
  extra: Can[] = [];
  maps: THREE.Texture[] = [];
  rideLetters: { m: THREE.Mesh; x: number; side: number; o: number }[] = [];
  words: { wide: [THREE.Group, THREE.Group]; wideW: [number, number]; stack: THREE.Group[]; stackW: number[] }[] = [];
  ribA: Liquid; ribB: Liquid; crown: Liquid; drops: Drops;
  props!: Props;
  island!: Island;
  isleRoot = new THREE.Group();
  ball!: ReturnType<typeof cricketBall>;
  stumps!: ReturnType<typeof wicket>;
  key = new THREE.SpotLight("#ffffff", 900, 60, 0.52, 0.7, 1.6);
  rim = new THREE.DirectionalLight("#ffffff", 1.4);
  floor: THREE.Mesh;
  T = 0; target = 0; time = 0; intro = 0; introOn = false;
  w = 1; h = 1; hw = 7; hh = 4.1; dist = 17.7; narrow = false; shallow = false;
  pointer = new THREE.Vector2(); ptr = new THREE.Vector2();
  spin = 0; spinV = 0; dragging = false;
  hover = -1; lift = [0, 0, 0, 0];
  stage = -1; running = false; raf = 0; last = 0; slow = 0; dpr = 1; limit = 0;
  /** screen positions for the town labels, read by the page */
  labels: { x: number; y: number; on: number }[] = [];
  labelsOn = 0;
  private flavour = -1;
  private rehearsing = false;
  private c1 = new THREE.Color(); private c2 = new THREE.Color(); private v = new THREE.Vector3(); private look = new THREE.Vector3(); private m = new THREE.Matrix4(); private m2 = new THREE.Matrix4();

  constructor(private o: EngineOptions) {
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas: o.canvas, antialias: true, powerPreference: "high-performance" }));
    r.toneMapping = THREE.NeutralToneMapping;
    r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.transmissionResolutionScale = 0.6;
    this.scene.environment = studioEnv(r);
    this.scene.environmentIntensity = 0.62;
    this.scene.add(this.back.mesh);

    const k = this.key;
    k.position.set(-7.5, 9.5, 15); k.castShadow = true;
    k.shadow.mapSize.setScalar(o.low ? 1024 : 2048); k.shadow.bias = -0.0004; k.shadow.normalBias = 0.03; k.shadow.radius = 5;
    k.shadow.camera.near = 6; k.shadow.camera.far = 40;
    this.rim.position.set(7, 3, -8);
    this.scene.add(k, k.target, this.rim);

    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 40), new THREE.ShadowMaterial({ opacity: 0.4 }));
    this.floor.rotation.x = -Math.PI / 2; this.floor.receiveShadow = true;
    this.scene.add(this.floor);

    const d = o.low ? 0.6 : 1;
    this.ribA = new Liquid("ribbon", d); this.ribB = new Liquid("ribbon", d * 0.8); this.crown = new Liquid("crown", d); this.drops = new Drops(o.low ? 90 : 170);
    this.scene.add(this.ribA.mesh, this.ribB.mesh, this.crown.mesh, this.drops.mesh);
  }

  async load() {
    const { o } = this;
    let done = 0;
    const total = FLAVOURS.length + 1 + REHEARSAL.length;
    const tick = () => o.onProgress(++done / total);
    // The labels download while the shapes are made and the graphics driver builds the shaders.
    const loader = new THREE.TextureLoader();
    const labels = Promise.all(
      FLAVOURS.map((f) => new Promise<void>((done, fail) => {
        const t = loader.load(`${o.base}tex/${f.id}-${o.low ? "m" : "l"}.webp`, () => { tick(); done(); }, undefined, () => fail(new Error(`The label "${f.id}" is missing`)));
        t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = o.low ? 4 : 12;
        this.maps.push(t);
      }))
    );
    labels.catch(() => {}); // reported below, where it is awaited
    await breath();
    const beads = dropletNormals(o.low ? 512 : 1024); beads.repeat.set(4, 3);
    const grain = grainNormals();
    const metal = metalMaterial();
    this.can = new Can(this.maps[0], beads, metal);
    this.scene.add(this.can.group);
    for (let i = 1; i < 4; i++) { const c = new Can(this.maps[i], beads, metal); c.setInk(this.maps[i], this.maps[i], 0, undefined, FLAVOURS[i].tint, FLAVOURS[i].tint); c.group.visible = false; this.extra.push(c); this.scene.add(c.group); }

    // RIDE, with the can standing in for the I
    const face = new THREE.MeshPhysicalMaterial({ color: "#e4d9c9", roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.4 });
    const side = new THREE.MeshPhysicalMaterial({ color: "#6f93ea", roughness: 0.5 });
    (["R", "D", "E"] as const).forEach((c, i) => {
      const m = new THREE.Mesh(brandLetter(c, 0.34), [face, side]);
      m.geometry.computeBoundingBox();
      const b = m.geometry.boundingBox!; m.geometry.translate(-b.min.x, 0, -0.34);
      m.castShadow = m.receiveShadow = true;
      this.scene.add(m);
      this.rideLetters.push({ m, x: b.max.x - b.min.x, side: i ? 1 : -1, o: i });
    });

    for (const f of FLAVOURS) {
      const mats = [new THREE.MeshPhysicalMaterial({ color: f.letter, roughness: 0.45, clearcoat: 0.3, clearcoatRoughness: 0.4 }), new THREE.MeshPhysicalMaterial({ color: f.letterSide, roughness: 0.55 })];
      const mk = (w: string) => {
        const { geometry, width } = wordGeometry(w), m = new THREE.Mesh(geometry, mats), g = new THREE.Group();
        m.castShadow = m.receiveShadow = true; g.add(m); g.visible = false; this.scene.add(g);
        return { g, width };
      };
      const [a, b] = f.words.map(mk), st = f.stack.map(mk);
      this.words.push({ wide: [a.g, b.g], wideW: [a.width, b.width], stack: st.map((s) => s.g), stackW: st.map((s) => s.width) });
      await breath();
    }
    this.props = new Props(!o.low, grain);
    this.props.sets.forEach((s) => this.scene.add(s.group));
    await breath();
    this.island = new Island(); this.isleRoot.add(this.island.group); this.scene.add(this.isleRoot);
    this.labels = this.island.stops.map(() => ({ x: 0, y: 0, on: 0 }));
    this.ball = cricketBall(grain); this.stumps = wicket(); this.scene.add(this.ball.tilt, this.stumps.group);
    tick();
    this.resize();
    // prepare everything now, so nothing hitches mid-scroll
    const shaders = this.buildShaders();
    await labels;
    for (const m of this.maps) { this.renderer.initTexture(m); await breath(); }
    await shaders;
    await this.rehearse(tick);
  }

  private async buildShaders() {
    const r = this.renderer, was: [THREE.Object3D, boolean][] = [];
    this.scene.traverse((x) => { was.push([x, x.visible]); x.visible = true; });
    const sets = [r.compileAsync(this.scene, this.camera)];
    // The clear ice shows what is behind it. For that, three.js first draws the scene into a texture, and drawing
    // into a texture takes a second set of shaders. Built on first use, they froze the page for seconds.
    if (!this.o.low) {
      const texture = new THREE.WebGLRenderTarget(1, 1);
      for (const never of [this.isleRoot, this.ball.tilt, this.stumps.group, this.props.sets[0].group]) never.visible = false;
      r.setRenderTarget(texture);
      sets.push(r.compileAsync(this.scene, this.camera));
      r.setRenderTarget(null);
      texture.dispose();
    }
    was.forEach(([x, on]) => (x.visible = on));
    try { await Promise.all(sets); } catch { /* built on first use instead */ }
  }

  /** Draws every chapter once behind the loading screen, so shadows, shapes and textures are ready when they are needed. */
  private async rehearse(tick: () => void) {
    const r = this.renderer;
    this.rehearsing = true;
    r.setScissorTest(true); r.setScissor(0, 0, 1, 1); // one pixel is enough
    for (const T of REHEARSAL) { this.snap(T); tick(); await breath(); }
    r.setScissorTest(false);
    this.T = this.target = this.time = this.intro = 0; this.introOn = false; this.stage = -1;
    this.rehearsing = false;
  }

  resize() {
    const c = this.o.canvas, w = c.clientWidth || 1, h = c.clientHeight || 1, limit = Math.min(window.devicePixelRatio || 1, this.o.low ? 1.5 : 1.75);
    // Phones report a new window size whenever the address bar moves, but the canvas keeps its size. Rebuilding
    // the picture then would cost a frame and undo the lower resolution of slow machines.
    if (w === this.w && h === this.h && limit === this.limit) return;
    if (limit !== this.limit) this.limit = this.dpr = limit;
    this.w = w; this.h = h;
    const a = w / h;
    this.narrow = a < 0.95;
    this.shallow = !this.narrow && h < 480; // a phone on its side: the text needs the lower half
    this.hh = this.narrow ? clamp(2.35 / a, 4.2, 5.2) : 4.1 * Math.max(1, 1.45 / a);
    this.hw = this.hh * a;
    this.dist = this.hh / Math.tan((this.camera.fov * Math.PI) / 360);
    this.camera.aspect = a; this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(this.dpr); this.renderer.setSize(this.w, this.h, false);
    this.back.u.uAspect.value = a;
  }

  start() { if (this.running) return; this.running = true; this.last = performance.now(); this.raf = requestAnimationFrame(this.loop); }
  stop() { this.running = false; cancelAnimationFrame(this.raf); }
  dispose() {
    this.stop();
    this.scene.traverse((x) => { if (x instanceof THREE.Mesh) { x.geometry.dispose(); [x.material].flat().forEach((m: THREE.Material) => m.dispose()); } });
    this.maps.forEach((m) => m.dispose()); this.scene.environment?.dispose();
    this.renderer.dispose();
  }

  private loop = (now: number) => {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this.loop);
    const ms = now - this.last, dt = Math.min(0.05, ms / 1000); this.last = now;
    // drop resolution, not smoothness, on machines that struggle
    this.slow = ms < 200 ? lerp(this.slow, ms, 0.04) : this.slow;
    if (this.slow > 27 && this.dpr > 0.8 && this.introOn && this.intro >= 1) { this.dpr = Math.max(0.8, this.dpr * 0.82); this.renderer.setPixelRatio(this.dpr); this.slow = 16; }
    if (!this.o.still) this.time += dt;
    if (this.introOn) this.intro = this.o.still ? 1 : Math.min(1, this.intro + dt / 1.9);
    // The real time, not the capped one: on a slow computer the picture has to keep up with the text.
    this.T += (this.target - this.T) * (1 - Math.exp(-Math.min(1, ms / 1000) * 9));
    this.ptr.lerp(this.pointer, 1 - Math.exp(-dt * 4));
    if (!this.dragging) { this.spin += this.spinV * dt; this.spinV *= Math.exp(-dt * 2.2); const home = Math.round(this.spin / TAU) * TAU; this.spin += (home - this.spin) * (1 - Math.exp(-dt * 1.6)) * (Math.abs(this.spinV) < 1.2 ? 1 : 0); }
    for (let i = 0; i < 4; i++) this.lift[i] += ((this.hover === i ? 1 : 0) - this.lift[i]) * (1 - Math.exp(-dt * 7));
    this.frame();
  };

  /** render one exact moment (used for tests and stills) */
  snap(T: number, time = 3) { this.T = this.target = T; this.time = time; this.intro = 1; this.introOn = true; this.frame(); }

  frame() {
    const { T, time, hw, hh, dist, narrow, shallow, can } = this, still = this.o.still;
    const n = narrow;

    /* ---- backdrop ---- */
    const i0 = clamp(Math.floor(T), 0, THEMES.length - 1), i1 = Math.min(i0 + 1, THEMES.length - 1);
    const fill = ss(0.62, 0.97, T - i0);
    this.back.set(THEMES[i0], THEMES[i1], THEMES[i0] === THEMES[i1] ? 0 : fill);
    this.back.u.uTime.value = time;
    this.back.u.uBands.value = ss(LINEUP - 0.2, LINEUP + 0.35, T); this.back.u.uTop.value = n ? 0.6 : 0.64;
    const deep = fill > 0.5 ? THEMES[i1].deep : THEMES[i0].deep;
    const st = fill > 0.55 ? i1 : i0;
    if (st !== this.stage && !this.rehearsing) { this.stage = st; this.o.onStage(st); }

    /* ---- camera ---- */
    const isle = ss(ISLAND - 0.4, ISLAND + 0.02, T) * (1 - ss(ISLAND + 0.62, CRICKET - 0.03, T));
    const ride = ss(ISLAND + 0.02, ISLAND + 0.6, T);
    const px = still ? 0 : this.ptr.x, py = still ? 0 : this.ptr.y;
    const push = track(T, [[0, 1], [0.7, 0.9], [1, 1], [4.6, 1], [5.05, 0.9], [5.5, 0.84], [6, 1]]);
    const heroY = track(T, [[0, 1.5], [0.8, 0]]);
    const az = lerp(-0.42, 0.42, ride) * isle, el = lerp(0, 0.92, isle), D = dist * push * lerp(1, n ? 1.0 : 1.02, isle);
    const lx = isle * (n ? 0 : -hw * 0.3), ly = isle * (n ? -0.4 : 0);
    this.look.set(lx, ly, 0);
    this.camera.position.set(Math.sin(az) * Math.cos(el) * D + px * 0.55 + lx, Math.sin(el) * D + heroY + py * 0.35 + ly, Math.cos(az) * Math.cos(el) * D);
    this.camera.lookAt(this.look.x, this.look.y + heroY * 0.25, 0);

    /* ---- hero: R [can] D E ---- */
    const L = this.rideLetters, gap = n ? 0.03 : 0.1, u = hh / 5.1; // u: tall-screen size unit
    let cs = n ? 2.6 : 1, slot = 0, total = 1, cap = 1;
    do { // on tall screens the can outgrows its slot, as far as the height allows
      slot = (2 / CAN_H) * cs; total = L[0].x + slot + L[1].x + L[2].x + gap * 2 + 0.07;
      cap = Math.min((hw * 2 * (n ? 0.94 : 0.86)) / total, hh * (shallow ? 0.84 : 1.12)); cs -= 0.1;
    } while (n && cs > 1 && cap * (cs + 0.1) > hh * 0.86);
    cs = n ? cs + 0.1 : 1;
    const baseY = n ? hh * 0.24 - cap * 0.5 : -cap / 2 + hh * (shallow ? 0.28 : 0.12);
    const out = ss(0.12, 0.95, T);
    const x = (-total * cap) / 2;
    const xs = [x, x + (L[0].x + gap + slot + gap) * cap, x + (L[0].x + gap * 2 + slot + L[1].x + 0.07) * cap];
    const slotX = x + (L[0].x + gap + slot / 2) * cap;
    L.forEach((q, i) => {
      q.m.visible = out < 0.995;
      const e = back((this.intro - 0.05 - i * 0.09) / 0.45);
      q.m.scale.setScalar(cap);
      q.m.position.set(xs[i] + q.side * out * out * hw * 1.7, baseY - (1 - e) * hh * 2.4, -0.25 + out * 5.5);
      q.m.rotation.set(0, q.side * -out * 0.9, (1 - e) * 0.25 * q.side);
    });
    this.floor.position.y = baseY - 0.02;
    const fm = this.floor.material as THREE.ShadowMaterial;
    fm.opacity = 0.42 * (1 - ss(0.05, 0.4, T)); fm.color.set(deep); this.floor.visible = fm.opacity > 0.01;

    /* ---- the can ---- */
    const heroS = (cap * cs) / CAN_H;
    const hy = baseY + (cap * cs) / 2 + (1 - ss(0.42, 0.74, this.intro)) * hh * 2.6 + (n ? -(cap * cs - cap) * 0.5 : 0);
    const S = n ? 0.7 * u : Math.min(1, (hh / 4.1) * 0.98), cy = n ? -0.28 * u : 0.1;
    const sway = still ? 0 : Math.sin(time * 0.7) * 0.06;
    const lidS = n ? 1.12 * u : 1.5, rideS = n ? 0.15 : 0.19;
    const spacing = (hw * 2) / 4, lineS = Math.min((spacing * (n ? 0.88 : 0.5)) / 2, (hh * (n || shallow ? 0.98 : 1.12)) / CAN_H), lineY = n ? hh * 0.02 : -hh * (shallow ? 0.2 : 0.06);
    const K = (a: number, f: number, ins: number, crk: number, line: number): [number, number][] => [[0, a], [0.95, f], [4.62, f], [5.04, ins], [5.6, ins], [ISLAND, ins], [ISLAND + 0.62, crk], [CRICKET, crk], [CRICKET + 0.6, crk], [LINEUP, line]];
    let cx = track(T, K(slotX, 0, 0, n ? 0.42 : hw * 0.36, -1.5 * spacing));
    let ty = track(T, K(hy, cy, n ? -1.0 * u : -1.75, n ? 0.75 * u : 0, lineY)) + (T > 0.5 && T < 5 ? sway : 0);
    let sc = track(T, K(heroS, S, lidS, n ? 0.8 * u : S * 1.04, lineS));
    let rx = track(T, [[0, 0], [4.62, 0], [5.06, 1.02], [5.55, 1.16], [ISLAND, 0], [CRICKET, 0.05], [LINEUP, 0]]);
    let rz = track(T, [[0, 0], [0.45, -0.1], [1, 0.13], [1.6, 0.05], [2, -0.13], [2.6, -0.05], [3, 0.12], [3.6, 0.04], [4, -0.12], [4.6, -0.04], [5, 0], [ISLAND + 0.65, 0], [CRICKET, -0.16], [CRICKET + 0.6, -0.1], [LINEUP, 0]]);
    const turn = still ? 0 : 1;
    let ry = turn * TAU * (ss(0.25, 0.98, T) + ss(1.56, 2.02, T) + ss(2.56, 3.02, T) + ss(3.56, 4.02, T) + ss(4.6, 5.04, T) + ss(ISLAND + 0.6, CRICKET, T) + ss(CRICKET + 0.6, LINEUP, T));
    for (let f = 1; f <= 4; f++) ry += track(T, [[f - 0.1, 0], [f, -0.36], [f + 0.6, 0.4], [f + 0.75, 0]]);
    ry += track(T, [[5, 0], [5.6, -0.7], [6, 0]]);
    let z = 0;
    if (isle > 0) {
      const p = this.v.copy(this.island.curve.getPointAt(clamp(ride))), k = this.isleScale();
      const ahead = this.island.curve.getTangentAt(clamp(ride));
      p.multiplyScalar(k); p.y += this.isleY(isle) + (CAN_H / 2) * rideS + (still ? 0 : Math.abs(Math.sin(ride * 60)) * 0.12);
      const e = ss(ISLAND - 0.36, ISLAND, T) * (1 - ss(ISLAND + 0.62, CRICKET - 0.05, T));
      cx = lerp(cx, p.x, e); ty = lerp(ty, p.y, e) + Math.sin(Math.PI * e) * 1.4; z = lerp(0, p.z, e); sc = lerp(sc, rideS, e);
      rz -= ahead.x * 0.28 * e; ry += az * e; rx = lerp(rx, -0.12, e);
    }
    can.group.position.set(cx, ty, z);
    can.group.scale.setScalar(sc);
    can.group.rotation.set(rx + (still ? 0 : py * 0.05), 0, rz);
    can.body.rotation.y = ry + this.spin * (T < 7.6 ? 1 : 0) + px * 0.16;
    if (T < 0.4) { const sq = Math.sin(clamp((this.intro - 0.72) / 0.2) * Math.PI) * 0.045; can.group.scale.set(sc * (1 + sq), sc * (1 - sq), sc * (1 + sq)); can.group.position.y -= sq * 2.6 * sc; }
    can.wet(track(T, [[0, 0.3], [1, 0.45], [2.6, 0.5], [3, 1.0], [3.6, 1.0], [4, 0.5], [5, 0.35], [8, 0.2]]));
    can.open(ss(INSIDE + 0.06, INSIDE + 0.3, T) * (1 - ss(INSIDE + 0.75, ISLAND, T)));

    // the print changes from the base up, in step with the backdrop
    let a = 0, b = 0, mix = 0;
    if (T < 1.6) { a = b = 0; }
    else if (T < 4.99) { const f = clamp(Math.floor(T) - 1, 0, 3); a = f; b = Math.min(3, f + 1); mix = f < 3 ? ss(0.64, 0.95, T - Math.floor(T)) : 0; }
    else if (T < ISLAND + 0.6) { a = 3; b = 1; mix = ss(INSIDE + 0.72, ISLAND - 0.02, T); }
    else { a = 1; b = 0; mix = ss(ISLAND + 0.66, CRICKET - 0.06, T); }
    can.setInk(this.maps[a], this.maps[b], mix, this.c1.set(FLAVOURS[b].liquidLight), FLAVOURS[a].tint, FLAVOURS[b].tint);

    /* ---- flavour chapters ---- */
    let f = -1;
    for (let i = 0; i < 4; i++) if (T > i + 0.66 && T <= i + 1.66) f = i;
    if (T > 0.6 && T <= 1.66) f = 0;
    const inSpray = T > INSIDE + 0.05 && T < ISLAND;
    this.words.forEach((w, i) => {
      const s = i + 1, e = ss(s - 0.26, s + 0.06, T), l = ss(s + 0.58, s + 0.9, T), on = e > 0.002 && l < 0.998;
      const zz = -1.9, k = (dist - zz) / dist;
      w.wide.forEach((g) => (g.visible = on && !n)); w.stack.forEach((g) => (g.visible = on && n));
      if (!on) return;
      if (!n) {
        const gapX = 1.5 * S, avail = hw * k * 0.93 - gapX, c = Math.min(avail / Math.max(...w.wideW), hh * 0.5), y = -c / 2 + 0.25;
        const slide = (1 - e) + l;
        w.wide[0].position.set(-gapX - w.wideW[0] * c - slide * hw * 1.5, y, zz); w.wide[1].position.set(gapX + slide * hw * 1.5, y, zz);
        w.wide.forEach((g, j) => { g.scale.setScalar(c); g.rotation.set(0, (j ? -1 : 1) * (0.14 + slide * 0.5), 0); });
      } else {
        const lines = w.stack.length, top = hh * k * 0.79, room = top - (cy + (CAN_H / 2) * S) * k - 0.05 * hh, c = Math.min((hw * k * 1.84) / Math.max(...w.stackW), room / (lines * 1.12), hh * 0.3), lh = c * 1.14;
        w.stack.forEach((g, j) => { const dir = j % 2 ? 1 : -1; g.scale.setScalar(c); g.position.set(-(w.stackW[j] * c) / 2 + dir * ((1 - e) - l) * hw * 2.6, top - c - j * lh - (2 - lines) * lh * 0.3, zz); g.rotation.set(0, 0, 0); });
      }
    });
    for (let i = 0; i < 4; i++) this.props.update(i, ss(i + 0.62, i + 1.12, T), ss(i + 1.56, i + 2.0, T), still ? 1 : time, hw, hh, dist, n);

    const liq = inSpray ? 3 : f, tag = inSpray ? 9 : f;
    if (liq >= 0 && tag !== this.flavour) {
      this.flavour = tag; const F = FLAVOURS[liq], R = RIBBONS[liq];
      this.c1.set(F.liquid); this.c2.set(F.liquidLight);
      for (const q of [this.ribA, this.ribB, this.crown, this.drops]) q.tint(this.c1, this.c2);
      this.ribA.shape(inSpray ? SPOUT[0] : R.a); this.ribB.shape(inSpray ? SPOUT[1] : R.b);
      this.crown.shape({ turns: 0, phase: 0, y0: -3.2, y1: 1.45, rad: 1.35, flare: 1.35, width: 0, thick: 0.1, seed: liq * 5 + 2 });
    }
    const q = f >= 0 ? T - (f + 1) : -1;
    const tm = still ? 2 : time;
    const g1 = f >= 0 ? ss(-0.32, 0.22, q) : 0, g2 = f >= 0 ? ss(0.5, 0.92, q) : 0;
    this.ribA.run(g1, g2, tm); this.ribB.run(ss(-0.2, 0.34, q) * (f >= 0 ? 1 : 0), g2, tm + 9);
    const cw = f >= 0 && RIBBONS[f].crown ? 1 : 0;
    this.crown.run(cw * ss(-0.3, 0.12, q) * (1 + 0.05 * Math.sin(tm * 0.8)), cw ? ss(0.5, 0.85, q) : 0, tm);
    for (const m of [this.ribA.mesh, this.ribB.mesh, this.crown.mesh]) { m.position.set(0, cy, 0); m.scale.setScalar(S); m.rotation.x = m.rotation.z = 0; m.rotation.y = track(T, [[(f + 1) - 0.4, -0.45], [(f + 1) + 0.9, 0.5]]); }
    this.crown.mesh.rotation.z = rz * 0.3;
    if (inSpray) {
      can.group.updateMatrixWorld();
      const up = ss(INSIDE + 0.14, INSIDE + 0.42, T), dn = ss(INSIDE + 0.56, INSIDE + 0.8, T);
      this.crown.mesh.visible = false;
      for (const [r, lag] of [[this.ribA, 0], [this.ribB, 0.12]] as const) {
        r.run(clamp(up * 1.15 - lag), dn, tm * 1.5);
        r.mesh.position.set(0, CAN_H / 2 - 0.22, 0.4).applyEuler(can.body.rotation).applyMatrix4(can.group.matrixWorld);
        r.mesh.quaternion.copy(can.group.quaternion); r.mesh.scale.setScalar(0.36 * sc);
      }
      this.drops.mesh.position.set(0, 0, 0); this.drops.mesh.scale.setScalar(1); this.drops.mesh.rotation.set(0, 0, 0);
      this.drops.mesh.count = this.drops.n;
      this.drops.spray(ss(INSIDE + 0.17, INSIDE + 0.3, T) * (1 - ss(INSIDE + 0.62, INSIDE + 0.82, T)), still ? 1.3 : time, this.m.copy(can.group.matrixWorld).multiply(this.m2.makeRotationY(can.body.rotation.y)));
    } else {
      this.drops.mesh.position.set(0, cy, 0); this.drops.mesh.scale.setScalar(S);
      this.drops.mesh.count = Math.round(this.drops.n * (f >= 0 ? RIBBONS[f].drops : 1));
      this.drops.orbit(f >= 0 ? ss(-0.3, 0.45, q) : 0, f >= 0 ? 1 - ss(0.55, 0.92, q) : 0, tm, n ? 0.75 : 1.35);
    }

    /* ---- island ---- */
    this.isleRoot.visible = isle > 0.001;
    if (this.isleRoot.visible) {
      this.isleRoot.scale.setScalar(this.isleScale()); this.isleRoot.position.y = this.isleY(isle);
      this.island.draw(ride, still ? 0 : time);
      this.camera.updateMatrixWorld(); this.isleRoot.updateMatrixWorld();
      this.island.stops.forEach((s, i) => {
        this.v.copy(s.pos).applyMatrix4(this.isleRoot.matrixWorld).project(this.camera);
        const l = this.labels[i]; l.x = (this.v.x * 0.5 + 0.5) * this.w; l.y = (-this.v.y * 0.5 + 0.5) * this.h; l.on = ride >= s.t - 0.004 ? 1 : 0;
      });
    }
    this.labelsOn = ss(0.85, 1, isle);

    /* ---- cricket ---- */
    const ci = ss(CRICKET - 0.34, CRICKET + 0.08, T), co = ss(CRICKET + 0.6, CRICKET + 0.92, T), cp = clamp((T - CRICKET) / 0.6);
    this.ball.tilt.visible = ci > 0.001 && co < 0.999;
    this.stumps.group.visible = this.ball.tilt.visible && !n;
    if (this.ball.tilt.visible) {
      const bx = n ? -0.85 : hw * 0.36 - 1.95, by = n ? -0.35 * u : -1.3, bs = n ? 0.72 * u : 1.05, b = this.ball.tilt;
      b.position.set(lerp(hw * 1.8, bx, ci) - co * hw * 2.2 + cp * 0.2, lerp(hh * 1.5, by, ci) + Math.sin(ci * Math.PI) * 1.2 + co * hh * 1.2, lerp(-14, 2.2, ci) + co * 6);
      b.scale.setScalar(bs);
      b.rotation.set(0.12, -0.25 + cp * 0.35, 0.5);
      this.ball.spin.rotation.y = -((1 - ci) * 22 + cp * 2.4 + co * 16 + (still ? 0 : time * 0.12));
      // the wicket is already broken: bails lift off as the ball goes through
      const w = this.stumps, sH = 7.6, hit = ss(CRICKET - 0.12, CRICKET + 0.5, T);
      w.group.scale.setScalar(sH);
      w.group.position.set(hw * 0.36 + 2.15, (-hh - 1.1) - (1 - ss(CRICKET - 0.3, CRICKET + 0.02, T)) * 8 - co * 9, -2.4);
      w.group.rotation.set(-0.05 * hit, -0.28, -0.05);
      w.bails.forEach((m, i) => { const d = i ? 1 : -1; m.position.set(d * (0.065 + 0.13 * hit), 1.012 + 0.26 * hit - 0.1 * hit * hit, 0.12 * hit); m.rotation.set(hit * 1.4 * d, 0, d * hit * 2.1); });
    }

    /* ---- line-up ---- */
    const lu = ss(LINEUP - 0.28, LINEUP + 0.2, T);
    this.extra.forEach((c, i) => {
      const e = back((lu * 1.7 - 0.12 - i * 0.18) / 0.95); c.group.visible = lu > 0.02;
      c.group.position.set((i + 1 - 1.5) * spacing, lineY - (1 - e) * hh * 2.4 + this.lift[i + 1] * 0.5, 0);
      c.group.scale.setScalar(lineS); c.body.rotation.y = turn * (1 - e) * -3 + this.lift[i + 1] * TAU + px * 0.16; c.group.rotation.z = this.lift[i + 1] * -0.07;
      c.wet(0.2);
    });
    if (T > 7.6) { can.group.position.y += this.lift[0] * 0.5; can.body.rotation.y += this.lift[0] * TAU; can.group.rotation.z -= this.lift[0] * 0.07; }

    this.renderer.render(this.scene, this.camera);
    if (!this.rehearsing) this.o.onFrame?.(this);
  }
  private isleScale() { return this.narrow ? Math.min(this.hh * 0.118, (this.hw * 2 * 0.86) / 7.6) : 0.6; }
  private isleY(isle: number) { return (this.narrow ? this.hh * 0.1 : 0.1) - (1 - isle) * 13; }
}
