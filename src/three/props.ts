import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { rng, ss } from "./util";
import { appleSkin } from "./textures";

const paint = (g: THREE.BufferGeometry, c: THREE.ColorRepresentation) => {
  const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) k.toArray(a, i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(a, 3));
  return g;
};
const plain = (g: THREE.BufferGeometry) => {
  const o = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(o.attributes)) if (!["position", "normal", "color"].includes(k)) o.deleteAttribute(k);
  return o;
};

/** pointed leaf, folded along its spine and curling at the tip */
function leaf(len: number, wid: number, curl: number, fold = 0.35) {
  const g = new THREE.PlaneGeometry(1, 1, 8, 16);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) + 0.5, s = p.getX(i) * 2;
    const w = wid * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.98 + 0.02)), 0.8) * (1 - t * 0.35);
    p.setXYZ(i, s * w, t * len * (1 - 0.1 * curl * t), curl * len * t * t * 0.5 + Math.abs(s) * w * fold + 0.01 * Math.sin(t * 40));
  }
  g.computeVertexNormals();
  return g;
}

function raspberry(fine: boolean) {
  const parts: THREE.BufferGeometry[] = [];
  const r = rng(8), N = 74;
  for (let i = 0; i < N; i++) {
    const y = 0.93 - (i / (N - 1)) * 1.9, a = i * 2.39996;
    const R = Math.sqrt(Math.max(0, 1 - Math.pow(y * 0.98, 2))) * (0.84 + 0.16 * y);
    const s = 0.215 + 0.03 * r() - 0.03 * Math.max(0, -y);
    const b = new THREE.SphereGeometry(s, fine ? 14 : 10, fine ? 10 : 7);
    b.translate(Math.sin(a) * R * 0.86, y * 1.04, Math.cos(a) * R * 0.86);
    parts.push(plain(paint(b, new THREE.Color().setHSL(0.99 + r() * 0.012, 0.98, 0.2 + r() * 0.07))));
  }
  parts.push(plain(paint(new THREE.SphereGeometry(0.8, 16, 12), "#5d0212")));
  for (let i = 0; i < 6; i++) {
    const l = leaf(0.85, 0.2, 1.1);
    l.rotateX(Math.PI / 2 - 0.55); l.translate(0, 0.98, 0.04); l.rotateY((i / 6) * Math.PI * 2);
    parts.push(plain(paint(l, i % 2 ? "#5fa024" : "#4c8a1c")));
  }
  const st = new THREE.CylinderGeometry(0.045, 0.06, 0.5, 8); st.translate(0, 1.22, 0); parts.push(plain(paint(st, "#6aa32c")));
  return mergeGeometries(parts)!;
}

/** a strig of redcurrants on a curved stem */
function currants() {
  const parts: THREE.BufferGeometry[] = [], r = rng(14);
  const path = new THREE.CatmullRomCurve3([[0, 1.7, 0], [0.12, 0.9, 0.05], [0, 0, 0], [-0.1, -1.0, 0.05], [0, -1.8, 0]].map((v) => new THREE.Vector3(...(v as [number, number, number]))));
  parts.push(plain(paint(new THREE.TubeGeometry(path, 24, 0.035, 6), "#7fae35")));
  for (let i = 0; i < 11; i++) {
    const t = 0.16 + (i / 11) * 0.84, c = path.getPoint(t), a = i * 2.2, s = 0.36 - t * 0.12 + r() * 0.03, d = 0.42 - t * 0.12;
    const x = c.x + Math.sin(a) * d, z = c.z + Math.cos(a) * d, y = c.y - 0.12;
    const b = new THREE.SphereGeometry(s, 22, 16); b.translate(x, y, z); parts.push(plain(paint(b, "#b80210")));
    const e = new THREE.ConeGeometry(0.07, 0.15, 6); e.translate(x + Math.sin(a) * s * 0.25, y - s * 0.98, z + Math.cos(a) * s * 0.25); parts.push(plain(paint(e, "#3a1710")));
    const tw = new THREE.TubeGeometry(new THREE.LineCurve3(c, new THREE.Vector3(x, y + s * 0.9, z)), 2, 0.02, 5); parts.push(plain(paint(tw, "#7fae35")));
  }
  return mergeGeometries(parts)!;
}

/** apple surface: dimpled at both ends, five soft lobes at the base */
function appleAt(phi: number, th: number, k = 1) {
  const y0 = Math.cos(th), s = Math.sin(th);
  let r = Math.pow(s, 0.86) * (1.02 + 0.1 * y0);
  r *= 1 + 0.035 * Math.cos(phi * 5) * ss(0.2, -1, y0);
  const y = y0 * 0.93 - 0.5 * Math.exp(-Math.pow(r / 0.27, 2)) * (y0 > 0 ? 1 : 0) + 0.3 * Math.exp(-Math.pow(r / 0.24, 2)) * (y0 < 0 ? 1 : 0);
  return new THREE.Vector3(Math.sin(phi) * r * k, y * k + (1 - k) * 0.02, Math.cos(phi) * r * k);
}
function appleGeometry(from = 0, len = Math.PI * 2, nu = 64, nv = 48) {
  const P: number[] = [], U: number[] = [], I: number[] = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const v = appleAt(from + (len * i) / nu, 0.0005 + ((Math.PI - 0.001) * j) / nv);
    P.push(v.x, v.y, v.z); U.push((from + (len * i) / nu) / (Math.PI * 2), 1 - j / nv);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
  g.computeVertexNormals();
  if (len > 6.28) { // close the seam
    const n = g.attributes.normal;
    for (let j = 0; j <= nv; j++) { const a = j * (nu + 1), b = a + nu, x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), m = Math.hypot(x, y, z) || 1; n.setXYZ(a, x / m, y / m, z / m); n.setXYZ(b, x / m, y / m, z / m); }
  }
  return g;
}
function cutFace(phi: number, flip: boolean) {
  const nv = 48, nk = 14, P: number[] = [], C: number[] = [], I: number[] = [];
  const skin = new THREE.Color("#b9dc4a"), flesh = new THREE.Color("#f7f6d2"), mid = new THREE.Color("#eef0b4"), core = new THREE.Color("#d9de8e"), t = new THREE.Color();
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nk; i++) {
    const k = i / nk, th = 0.0005 + ((Math.PI - 0.001) * j) / nv, v = appleAt(phi, th, k), r = Math.hypot(v.x, v.z), d = Math.hypot(r / 0.36, v.y / 0.44);
    P.push(v.x, v.y, v.z);
    t.copy(flesh).lerp(mid, ss(0.6, 0.95, k)); if (k > 0.985) t.copy(skin); t.lerp(core, (1 - ss(0.8, 1.02, d)) * 0.8); if (Math.abs(d - 0.95) < 0.07) t.lerp(new THREE.Color("#b5c15c"), 0.55);
    C.push(t.r, t.g, t.b);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nk; i++) { const a = j * (nk + 1) + i, b = a + nk + 1; I.push(...(flip ? [a, a + 1, b, b, a + 1, b + 1] : [a, b, a + 1, b, b + 1, a + 1])); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals();
  return g;
}

export interface Floater { o: THREE.Object3D; pos: THREE.Vector3; rot: THREE.Euler; spin: THREE.Vector3; scale: number; lag: number; bob: number }
/** x, y in fractions of the visible half-width/half-height; z in world units */
type Slot = [number, number, number, number, number?];

export class Props {
  private fine = true;
  sets: { group: THREE.Group; items: Floater[] }[] = [];

  constructor(rich: boolean, ice: THREE.Texture) {
    this.fine = rich;
    this.sets = [this.rocks(ice), this.berries(), this.ice(rich, ice), this.apples()];
  }

  private set(slots: Slot[], make: (i: number) => THREE.Object3D, seed: number, spin = 0.25) {
    const group = new THREE.Group(), r = rng(seed);
    const items = slots.map(([x, y, z, s, v], i) => {
      const o = make(v ?? i);
      o.traverse((m) => { if ((m as THREE.Mesh).isMesh) { m.castShadow = true; m.receiveShadow = true; } });
      group.add(o);
      return { o, pos: new THREE.Vector3(x, y, z), rot: new THREE.Euler(r() * 6, r() * 6, r() * 6), spin: new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(spin * 2), scale: s, lag: r(), bob: r() * 6 };
    });
    group.visible = false;
    return { group, items };
  }

  /** Classic: splintered blue rock, taken from the mountains printed on the can */
  private rocks(grain: THREE.Texture) {
    const r = rng(31);
    const geos = Array.from({ length: 5 }, () => {
      const g = mergeVertices(new THREE.IcosahedronGeometry(1, 14).deleteAttribute("uv").deleteAttribute("normal"));
      const p = g.attributes.position;
      const cuts = Array.from({ length: 19 }, () => new THREE.Vector4(...new THREE.Vector3(r() - 0.5, (r() - 0.5) * 0.7, r() - 0.5).normalize().toArray(), 0.44 + r() * 0.26));
      const v = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i);
        for (const c of cuts) { const d = v.x * c.x + v.y * c.y + v.z * c.z - c.w; if (d > 0) v.addScaledVector(new THREE.Vector3(c.x, c.y, c.z), -d); }
        p.setXYZ(i, v.x * 0.85, v.y * 1.55, v.z * 0.75);
      }
      const n = g.toNonIndexed(); n.computeVertexNormals(); return n;
    });
    const mats = ["#1c4fee", "#3f74ff", "#0d2ba6", "#6b9bff"].map((c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.16, metalness: 0.12, clearcoat: 1, clearcoatRoughness: 0.06, flatShading: true, normalMap: null, envMapIntensity: 1.3 }));
    void grain;
    return this.set(
      [[-0.74, 0.66, -1.5, 0.66], [-0.98, -0.3, 1.2, 0.5], [-0.42, -0.42, 1.8, 0.24], [0.74, 0.62, -1, 0.72], [0.95, -0.36, 1, 0.62], [0.52, -0.5, 1.6, 0.4], [-0.44, 0.6, -3, 0.34], [0.34, 0.8, -2.5, 0.32], [-1.0, 0.86, -3, 0.5], [0.99, -0.56, -3, 0.8], [0.38, -0.86, 0, 0.3], [-0.46, 0.4, 2.2, 0.16], [0.4, 0.4, 2.2, 0.18]],
      (i) => new THREE.Mesh(geos[i % 5], mats[(i * 3) % 4]), 3, 0.3
    );
  }

  private berries() {
    const skin = (rough: number) => {
      const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: rough, clearcoat: 1, clearcoatRoughness: 0.08, side: THREE.DoubleSide, envMapIntensity: 0.8 });
      m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace("#include <emissivemap_fragment>", "float rimv=pow(1.-abs(dot(normalize(normal),normalize(vViewPosition))),2.2);totalEmissiveRadiance+=diffuseColor.rgb*(.06+rimv*.5);"); };
      return m;
    };
    const rasp = raspberry(this.fine), cur = currants(), a = skin(0.3), b = skin(0.12);
    return this.set(
      [[-0.76, 0.6, -0.6, 0.74, 0], [0.76, 0.6, -1.2, 0.8, 0], [-0.99, -0.3, 1.4, 0.62, 1], [0.88, -0.42, 1.6, 0.68, 0], [0.5, -0.56, 0.6, 0.5, 0], [-0.44, -0.4, 1.8, 0.3, 0], [-0.42, 0.62, -2.4, 0.36, 0], [1.02, 0.46, -2.5, 0.8, 1], [0.38, 0.8, -2, 0.36, 1], [-1.02, 0.9, -3, 0.6, 0], [0.98, -0.8, -2, 0.7, 0]],
      (k) => new THREE.Mesh(k ? cur : rasp, k ? b : a), 5, 0.22
    );
  }

  private ice(rich: boolean, grain: THREE.Texture) {
    const r = rng(77);
    const geos = Array.from({ length: 4 }, () => {
      const g = new RoundedBoxGeometry(1.5, 1.5, 1.5, 6, 0.2), p = g.attributes.position, n = g.attributes.normal, s = r() * 9;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = 0.05 * Math.sin(x * 2.7 + s) * Math.cos(y * 2.3 - s) + 0.045 * Math.sin(z * 3.4 + s * 2) - 0.12 * Math.exp(-(x * x + z * z) * 2) * (y > 0.6 ? 1 : 0);
        p.setXYZ(i, x + n.getX(i) * d, y + n.getY(i) * d, z + n.getZ(i) * d);
      }
      g.computeVertexNormals(); return g;
    });
    // the cloudy centre that real ice cubes have
    const core = new THREE.IcosahedronGeometry(0.42, 5), cp = core.attributes.position, cv = new THREE.Vector3();
    for (let i = 0; i < cp.count; i++) { cv.fromBufferAttribute(cp, i); cv.multiplyScalar(1 + 0.28 * Math.sin(cv.x * 9) * Math.cos(cv.y * 11 + cv.z * 7)); cp.setXYZ(i, cv.x, cv.y * 1.2, cv.z); }
    core.computeVertexNormals();
    const frost = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.9, transparent: !rich, opacity: rich ? 1 : 0.5, emissive: "#8fe6fb", emissiveIntensity: 0.35, normalMap: grain });
    const m = new THREE.MeshPhysicalMaterial(
      rich
        ? { color: "#ffffff", roughness: 0.02, transmission: 1, thickness: 1.1, ior: 1.36, attenuationColor: new THREE.Color("#b8f3ff"), attenuationDistance: 6, clearcoat: 1, clearcoatRoughness: 0.02, normalMap: grain, normalScale: new THREE.Vector2(0.5, 0.5), envMapIntensity: 1.6, specularIntensity: 1 }
        : { color: "#c8f6ff", roughness: 0.08, transparent: true, opacity: 0.62, clearcoat: 1, normalMap: grain, normalScale: new THREE.Vector2(0.3, 0.3), envMapIntensity: 1.7 }
    );
    m.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace("#include <emissivemap_fragment>", "float er=pow(1.-abs(dot(normalize(normal),normalize(vViewPosition))),2.);totalEmissiveRadiance+=vec3(.55,.92,1.)*er*.75;");
    };
    return this.set(
      [[-0.74, 0.6, -0.8, 0.86], [0.74, 0.6, -1, 0.82], [-1.0, -0.32, 1.2, 0.62], [0.88, -0.42, 1.3, 0.7], [0.46, -0.54, 1, 0.5], [-0.42, -0.42, 1.8, 0.34], [-0.43, 0.62, -2.4, 0.36], [0.36, 0.82, -2, 0.4], [1.04, 0.3, -3, 0.8], [-1.04, 0.92, -3, 0.7], [0.96, -0.84, -2, 0.7]],
      (i) => {
        const g = new THREE.Group(), c = new THREE.Mesh(core, frost);
        c.rotation.set(i, i * 2, 0);
        g.add(new THREE.Mesh(geos[i % 4], m), c);
        return g;
      }, 6, 0.2
    );
  }

  private apples() {
    const skin = new THREE.MeshPhysicalMaterial({ map: appleSkin(), roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.1 });
    const flesh = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.5, clearcoat: 0.5, clearcoatRoughness: 0.25, side: THREE.DoubleSide });
    const green = new THREE.MeshPhysicalMaterial({ color: "#3f8f14", roughness: 0.42, clearcoat: 0.6, side: THREE.DoubleSide });
    const wood = new THREE.MeshStandardMaterial({ color: "#5a3a1c", roughness: 0.8 });
    const seed = new THREE.MeshPhysicalMaterial({ color: "#3b1c0c", roughness: 0.25, clearcoat: 1 });
    const whole = appleGeometry(), stemG = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.42, 0), new THREE.Vector3(0.02, 0.8, 0), new THREE.Vector3(0.13, 1.18, 0.03)]), 12, 0.042, 8), leafG = leaf(0.95, 0.27, 0.9);
    const W = 1.15, wedge = appleGeometry(0, W, 18, 48), f0 = cutFace(0, true), f1 = cutFace(W, false);
    const half = appleGeometry(0, Math.PI, 32, 48), h0 = cutFace(0, true), h1 = cutFace(Math.PI, false);
    const pip = new THREE.SphereGeometry(0.075, 12, 10); pip.scale(0.55, 1.35, 0.8);
    const make = (k: number) => {
      const g = new THREE.Group();
      if (k === 0) {
        const l = new THREE.Mesh(leafG, green); l.position.set(0.08, 0.92, 0.02); l.rotation.set(0.9, 0.9, -0.3);
        g.add(new THREE.Mesh(whole, skin), new THREE.Mesh(stemG, wood), l);
      } else if (k === 1) {
        const i = new THREE.Group(); i.add(new THREE.Mesh(wedge, skin), new THREE.Mesh(f0, flesh), new THREE.Mesh(f1, flesh)); i.rotation.y = -W / 2; i.position.z = -0.4; g.add(i);
      } else if (k === 2) {
        g.add(new THREE.Mesh(half, skin), new THREE.Mesh(h0, flesh), new THREE.Mesh(h1, flesh));
        for (const s of [-1, 1]) for (const y of [0.09, -0.12]) { const p = new THREE.Mesh(pip, seed); p.position.set(-0.012, y, s * 0.15); p.rotation.x = s * 0.35 * (y > 0 ? 1 : -1); g.add(p); }
      } else g.add(new THREE.Mesh(leafG, green));
      return g;
    };
    const s = this.set(
      [[-0.76, 0.6, -0.8, 1.0, 0], [0.74, 0.6, -1.4, 1.04, 2], [-0.99, -0.3, 1.2, 0.6, 2], [0.89, -0.42, 1.3, 0.8, 0], [0.5, -0.56, 1, 0.56, 1], [-0.42, -0.4, 1.8, 0.34, 1], [-0.43, 0.62, -2.4, 0.42, 1], [0.38, 0.8, -1.6, 0.6, 3], [1.04, 0.48, -3, 0.8, 1], [-1.02, 0.94, -3, 0.8, 3], [0.98, -0.82, -2, 0.85, 0], [0.34, 0.3, 2.4, 0.34, 3]],
      make, 9, 0.2
    );
    // show the cut faces, and keep the apples stem-up
    s.items[1].rot.set(0.25, Math.PI / 2 + 0.5, 0.3); s.items[2].rot.set(0.1, Math.PI / 2 - 0.45 + Math.PI * 2, -0.35); s.items[0].rot.set(0.35, 0.4, 0.25); s.items[3].rot.set(0.3, 2, -0.3);
    for (const i of [0, 1, 2, 3]) s.items[i].spin.multiplyScalar(0.35);
    return s;
  }

  /** q: -1 waiting below, 0 in place, 1 gone above. hw/hh: visible half-size at the can */
  update(i: number, enter: number, leave: number, time: number, hw: number, hh: number, dist: number, narrow: boolean) {
    const { group, items } = this.sets[i];
    group.visible = enter > 0.001 && leave < 0.999;
    if (!group.visible) return;
    for (const f of items) {
      const e = ss(f.lag * 0.35, 0.65 + f.lag * 0.35, enter), l = ss(f.lag * 0.3, 0.7 + f.lag * 0.3, leave);
      const deep = (dist - f.pos.z) / dist; // keep the framing at any depth
      // on tall screens the title sits on top, so everything gathers round the can instead
      const fy = narrow ? (f.pos.y > 0.35 ? 0.2 + (f.pos.y - 0.6) * 0.5 : f.pos.y * 0.75) : f.pos.y, fx = narrow ? Math.sign(f.pos.x) * Math.max(0.86, Math.abs(f.pos.x)) : f.pos.x;
      const y = fy * hh * deep * 0.98 - (1 - e) * hh * (2.3 + f.lag) + l * hh * (2.4 + f.lag);
      f.o.position.set(fx * hw * deep * (narrow ? 1.0 : 0.96), y + 0.1 * Math.sin(time * 0.6 + f.bob), f.pos.z);
      const t = time * 0.6 + (e - l) * 3.2;
      f.o.rotation.set(f.rot.x + f.spin.x * t * 2, f.rot.y + f.spin.y * t * 2, f.rot.z + f.spin.z * t * 2);
      f.o.scale.setScalar(f.scale * (narrow ? 0.5 : 1) * (0.5 + 0.5 * e));
    }
  }
}
