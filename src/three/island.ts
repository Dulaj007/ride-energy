import * as THREE from "three";
import data from "@/data/island.json";
import { clamp } from "./util";

const D = data as unknown as { v: number[][]; f: number[]; coast: [number, number][]; route: [number, number][]; stops: [string, number][] };

/** Sri Lanka as a folded-paper relief, with the coastal route drawn on as you scroll. North is -z. */
export class Island {
  group = new THREE.Group();
  curve: THREE.CatmullRomCurve3;
  stops: { name: string; t: number; pos: THREE.Vector3 }[];
  private road: THREE.Mesh;
  private roadCount: number;
  private rings: THREE.Mesh[] = [];
  pins: THREE.Mesh[] = [];

  constructor() {
    const TOP = 0.34;
    const P: number[] = [], C: number[] = [], c = new THREE.Color();
    const sand = new THREE.Color("#f6ead2"), low = new THREE.Color("#7db54a"), mid = new THREE.Color("#4a8f38"), high = new THREE.Color("#2c6b35"), peak = new THREE.Color("#17502c");
    for (let i = 0; i < D.f.length; i += 3) {
      const t = [D.v[D.f[i]], D.v[D.f[i + 1]], D.v[D.f[i + 2]]];
      const z = (t[0][2] + t[1][2] + t[2][2]) / 3, edge = Math.min(t[0][2], t[1][2], t[2][2]) < 0.001;
      if (edge) c.copy(sand).lerp(low, 0.25); else if (z < 0.25) c.copy(low).lerp(mid, clamp(z / 0.25)); else if (z < 0.7) c.copy(mid).lerp(high, (z - 0.25) / 0.45); else c.copy(high).lerp(peak, clamp((z - 0.7) / 0.5));
      c.offsetHSL(0, 0, (((i * 7919) % 97) / 97 - 0.5) * 0.045);
      for (const v of t) { P.push(v[0], TOP + v[2] * 0.95, -v[1]); C.push(c.r, c.g, c.b); }
    }
    const wall = (dy0: number, dy1: number, grow: number, col: THREE.Color) => {
      for (const [s, n] of D.coast) for (let i = 0; i < n; i++) {
        const a = D.v[s + i], b = D.v[s + ((i + 1) % n)];
        const q = [[a[0], dy1, -a[1]], [a[0] * grow, dy0, -a[1] * grow], [b[0], dy1, -b[1]], [b[0], dy1, -b[1]], [a[0] * grow, dy0, -a[1] * grow], [b[0] * grow, dy0, -b[1] * grow]];
        for (const v of q) { P.push(...v); C.push(col.r, col.g, col.b); }
      }
    };
    wall(0, TOP, 1.0, new THREE.Color("#e2cfa6"));
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals();
    const land = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, flatShading: true, side: THREE.DoubleSide, envMapIntensity: 0.6 }));
    land.castShadow = land.receiveShadow = true;
    this.group.add(land);

    // shallows: two soft shelves around the coast
    const [s0, n0] = D.coast[0];
    const shape = new THREE.Shape(Array.from({ length: n0 }, (_, i) => new THREE.Vector2(D.v[s0 + i][0], D.v[s0 + i][1])));
    [[1.13, -0.02, "#7fe6e4"], [1.3, -0.05, "#45c8d6"]].forEach(([k, y, col]) => {
      const m = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshStandardMaterial({ color: col as string, roughness: 0.35, transparent: true, opacity: 0.8, envMapIntensity: 0.5 }));
      m.rotation.x = -Math.PI / 2; m.scale.setScalar(k as number); m.position.y = y as number; m.receiveShadow = true;
      this.group.add(m); this.rings.push(m);
    });

    const topAt = (x: number, y: number) => { let b = 9, z = 0; for (const v of D.v) { const d = (v[0] - x) ** 2 + (v[1] - y) ** 2; if (d < b) { b = d; z = v[2]; } } return TOP + z * 0.95; };
    this.curve = new THREE.CatmullRomCurve3(D.route.map(([x, y]) => new THREE.Vector3(x, topAt(x, y) + 0.09, -y)), false, "centripetal");
    const N = 420;
    const tube = new THREE.TubeGeometry(this.curve, N, 0.052, 8);
    this.roadCount = tube.index!.count;
    this.road = new THREE.Mesh(tube, new THREE.MeshPhysicalMaterial({ color: "#e3141c", roughness: 0.3, clearcoat: 1, emissive: "#b00008", emissiveIntensity: 0.35 }));
    this.road.castShadow = true;
    this.group.add(this.road);

    // arc-length position of every stop, so pins light up exactly as the can arrives
    const total = this.curve.getLength(), L = this.curve.getLengths((D.route.length - 1) * 40);
    this.stops = D.stops.slice(0, 7).map(([name, i]) => ({ name, t: L[i * 40] / total, pos: this.curve.points[i].clone() }));
    const pin = new THREE.SphereGeometry(0.12, 20, 14);
    this.stops.forEach((s) => {
      const m = new THREE.Mesh(pin, new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.25, clearcoat: 1 }));
      m.position.copy(s.pos); m.castShadow = true; this.group.add(m); this.pins.push(m);
    });
  }

  draw(t: number, time: number) {
    this.road.geometry.setDrawRange(0, Math.floor((this.roadCount / 48) * clamp(t)) * 48);
    this.pins.forEach((p, i) => p.scale.setScalar(t >= this.stops[i].t - 0.004 ? 1.25 : 0.7));
    this.rings.forEach((r, i) => r.scale.setScalar((i ? 1.3 : 1.13) + 0.012 * Math.sin(time * 0.9 + i)));
  }
}
