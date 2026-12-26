import * as THREE from "three";

export const CAN_H = 5.2;
const LABEL_Y0 = 0.16;
const LABEL_Y1 = 5.057;

function lathe(pts: [number, number][], seg = 128) {
  return new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), seg);
}

/** The printed wall. UVs follow height, so the artwork is never stretched by the shoulder curve. */
function labelGeometry() {
  const pts: [number, number][] = [[0.982, LABEL_Y0], [0.993, 0.2], [0.999, 0.26], [1, 0.34]];
  for (let i = 1; i < 12; i++) pts.push([1, 0.34 + (4.62 - 0.34) * (i / 12)]);
  pts.push([1, 4.62]);
  for (let i = 1; i <= 10; i++) {
    const t = i / 10;
    pts.push([1 - 0.048 * (t * t * (3 - 2 * t)), 4.62 + (LABEL_Y1 - 4.62) * t]);
  }
  const g = lathe(pts, 160);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setY(i, (p.getY(i) - LABEL_Y0) / (LABEL_Y1 - LABEL_Y0));
  g.rotateY(-Math.PI / 2); // artwork front faces the camera
  return g;
}

const shared: { g?: Record<string, THREE.BufferGeometry> } = {};
function geos() {
  if (shared.g) return shared.g;
  const base = lathe([[0, 0.3], [0.45, 0.24], [0.7, 0.1], [0.79, 0.0], [0.835, -0.005], [0.865, 0.02], [0.9, 0.07], [0.982, LABEL_Y0]]);
  const rim = lathe([
    [0.952, LABEL_Y1], [0.946, 5.075], [0.95, 5.095], [0.985, 5.115], [0.995, 5.14], [0.993, 5.17], [0.978, 5.192], [0.955, 5.196],
    [0.935, 5.185], [0.925, 5.16], [0.9, 5.0], [0.885, 4.965], [0.865, 4.955], [0.845, 4.968], [0.83, 5.02], [0.81, 5.035], [0.74, 5.037], [0.72, 5.028], [0.7, 5.028], [0, 5.028],
  ]);
  // pull tab
  const s = new THREE.Shape();
  s.moveTo(-0.17, -0.3); s.quadraticCurveTo(-0.2, -0.42, 0, -0.42); s.quadraticCurveTo(0.2, -0.42, 0.17, -0.3);
  s.lineTo(0.235, 0.14); s.quadraticCurveTo(0.25, 0.42, 0, 0.43); s.quadraticCurveTo(-0.25, 0.42, -0.235, 0.14); s.closePath();
  const hole = new THREE.Path(); hole.absellipse(0, 0.2, 0.135, 0.13, 0, Math.PI * 2, true); s.holes.push(hole);
  const tab = new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: true, bevelSize: 0.022, bevelThickness: 0.022, bevelSegments: 4, curveSegments: 28 });
  tab.rotateX(-Math.PI / 2);
  const m = new THREE.Shape(); m.absellipse(0, 0, 0.29, 0.21, 0, Math.PI * 2, false);
  const flap = new THREE.ExtrudeGeometry(m, { depth: 0.008, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 40 });
  flap.rotateX(-Math.PI / 2); flap.translate(0, 0, 0.2);
  const mouth = new THREE.ShapeGeometry(m, 40); mouth.rotateX(-Math.PI / 2);
  const score = new THREE.TorusGeometry(1, 0.03, 8, 64); score.rotateX(Math.PI / 2); score.scale(0.315, 0.2, 0.235);
  const rivet = new THREE.SphereGeometry(0.085, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2); rivet.scale(1, 0.55, 1);
  return (shared.g = { label: labelGeometry(), base, rim, tab, flap, mouth, score, rivet });
}

export class Can {
  group = new THREE.Group();
  /** everything is measured from the middle of the can */
  body = new THREE.Group();
  label: THREE.MeshPhysicalMaterial;
  u = { mapB: { value: null as THREE.Texture | null }, uMix: { value: 0 }, uGlow: { value: new THREE.Color("#ffffff") }, tA: { value: new THREE.Vector3(1, 1, 1) }, tB: { value: new THREE.Vector3(1, 1, 1) } };
  tab = new THREE.Group();
  flap = new THREE.Group();
  mouth: THREE.Mesh;

  constructor(map: THREE.Texture, drops: THREE.Texture, metal: THREE.MeshPhysicalMaterial) {
    const g = geos();
    this.label = new THREE.MeshPhysicalMaterial({
      map, metalness: 0.3, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05,
      clearcoatNormalMap: drops, clearcoatNormalScale: new THREE.Vector2(0.5, 0.5), envMapIntensity: 1.35,
    });
    this.u.mapB.value = map;
    this.label.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.u);
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform sampler2D mapB;uniform float uMix;uniform vec3 uGlow,tA,tB;\n// keeps saturated inks on hue once studio light is added; neutrals are left alone\nvec3 onHue(vec3 c,vec3 t){float M=max(c.r,max(c.g,c.b)),m=min(c.r,min(c.g,c.b));return mix(c,c*t,smoothstep(.62,.9,(M-m)/max(M,1e-4)));}")
        .replace(
          "#include <map_fragment>",
          `vec4 inkA = texture2D(map, vMapUv);
           vec4 inkB = texture2D(mapB, vMapUv);
           float lvl = uMix*1.24-.12 + .028*sin(vMapUv.x*25.13+uMix*9.) + .016*sin(vMapUv.x*62.83-uMix*14.);
           float fill = smoothstep(lvl+.006, lvl-.006, vMapUv.y);
           diffuseColor.rgb *= mix(onHue(inkA.rgb,tA), onHue(inkB.rgb,tB), fill);
           float line = smoothstep(.03,.0,abs(vMapUv.y-lvl))*step(.001,uMix)*step(uMix,.999);`
        )
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += uGlow*line*1.4;");
    };
    const add = (k: string, m: THREE.Material, p: THREE.Object3D = this.body) => {
      const o = new THREE.Mesh(g[k], m);
      o.castShadow = o.receiveShadow = true;
      p.add(o);
      return o;
    };
    add("label", this.label); add("base", metal); add("rim", metal);
    const y = 5.03;
    this.mouth = add("mouth", new THREE.MeshPhysicalMaterial({ color: "#0b0f0a", roughness: 0.12, clearcoat: 1 }));
    this.mouth.position.set(0, y + 0.003, 0.4); this.mouth.visible = false;
    const sc = add("score", metal); sc.position.set(0, y, 0.4);
    add("flap", metal, this.flap); this.flap.position.set(0, y + 0.004, 0.2);
    add("tab", metal, this.tab); this.tab.position.set(0, y + 0.05, -0.02);
    const rv = add("rivet", metal); rv.position.set(0, y + 0.06, 0.02);
    this.body.add(this.tab, this.flap);
    this.body.position.y = -CAN_H / 2;
    this.group.add(this.body);
  }

  setInk(a: THREE.Texture, b: THREE.Texture, mix: number, glow?: THREE.Color, tA?: number[], tB?: number[]) {
    if (tA) this.u.tA.value.fromArray(tA);
    if (tB) this.u.tB.value.fromArray(tB);
    this.label.map = a;
    this.u.mapB.value = b;
    this.u.uMix.value = mix;
    if (glow) this.u.uGlow.value.copy(glow);
  }

  wet(v: number) {
    this.label.clearcoatNormalScale.setScalar(v);
  }

  /** 0 closed, 1 open: the tab lifts, the panel folds in, the tab settles back */
  open(p: number) {
    const lift = Math.sin(Math.min(1, p * 1.25) * Math.PI) * 0.95;
    this.tab.rotation.x = lift;
    this.flap.rotation.x = Math.min(1, Math.max(0, (p - 0.25) / 0.35)) * 1.25;
    this.flap.visible = p < 0.7;
    this.mouth.visible = p > 0.26;
  }
}

export const metalMaterial = () =>
  new THREE.MeshPhysicalMaterial({ color: "#d9d9dc", metalness: 1, roughness: 0.24, clearcoat: 0.3, clearcoatRoughness: 0.2 });
