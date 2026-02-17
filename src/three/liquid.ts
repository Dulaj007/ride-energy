import * as THREE from "three";
import { rng, clamp, ss } from "./util";

const NOISE = /* glsl */ `
float h31(vec3 p){p=fract(p*.3183099+vec3(.1,.2,.3));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*f*(f*(f*6.-15.)+10.);
 return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
`;

const UNI = /* glsl */ `
uniform float uTime,uHead,uTail,uTurns,uPhase,uY0,uY1,uRad,uFlare,uWidth,uThick,uSeed;
vec3 cen;
`;

/** A ribbon of liquid thrown around the can: a thin sheet with heavy beaded rims, tearing into fingers at its edges. */
const RIBBON = /* glsl */ `
vec3 surf(vec2 q){
  float s=mix(uTail,uHead,q.x);
  float a=uPhase+s*uTurns*6.28318;
  float ends=clamp(q.x,.0005,.9995);
  float taper=pow(sin(3.14159*ends),.62)*smoothstep(0.,.12,uHead-uTail);
  float v=q.y*6.28318,cv=cos(v),sv=sin(v),side=cv>0.?1.:-1.;
  float fl=s*uTurns*4.2-uTime*.55;
  float body=vn(vec3(fl*.9,uSeed,uTime*.12));
  float f1=vn(vec3(fl*2.3+side*7.,uSeed+3.1,uTime*.2)),f2=vn(vec3(fl*5.6-side*5.,uSeed+9.,uTime*.3));
  float finger=smoothstep(.45,1.,f1)*1.15+smoothstep(.62,1.,f2)*.7;
  float w=uWidth*taper*(.42+.72*body+finger*pow(abs(cv),1.5));
  float rim=pow(abs(cv),5.);
  float th=uThick*taper*(.42+1.1*rim*(.6+.8*f2)+.5*body);
  float rad=uRad*(1.+uFlare*(s-.5))+.3*sin(s*uTurns*4.1+uSeed)+.35*(vn(vec3(fl*.7,uSeed*2.,1.))-.5);
  float y=mix(uY0,uY1,s)+.32*sin(s*uTurns*5.3+uSeed*1.7);
  vec3 r=vec3(sin(a),0.,cos(a));
  vec3 t=normalize(vec3(cos(a)*rad,(uY1-uY0)/(uTurns*6.28318),-sin(a)*rad));
  vec3 b=normalize(cross(t,r));
  float roll=.55*sin(s*uTurns*3.3+uSeed*2.)+.35;
  vec3 A=cos(roll)*b+sin(roll)*r,B=cross(A,t);
  cen=r*rad+vec3(0.,y,0.);
  // the sheet bellies outward as it is flung
  vec3 p=cen+A*(cv*w)+B*(sv*th)+r*(.3*w*(1.-cv*cv));
  float rp=vn(p*2.6+vec3(0.,-uTime*.5,uSeed))-.5;
  p+=B*rp*.13*taper*sign(sv);
  cen+=A*(cv*w)*.96+r*(.3*w*(1.-cv*cv));
  return p;
}
`;

/** A crown thrown up around the base when the can lands */
const CROWN = /* glsl */ `
vec3 surf(vec2 q){
  float a=q.x*6.28318+uPhase;
  float k=uHead*(1.-uTail);
  float v=q.y*6.28318;
  float h=clamp(.5-.5*cos(v),0.,1.);            // 0 at the base, 1 at the lip, and back down inside
  float sd=sin(v);                 // outer wall +, inner wall -
  vec3 r=vec3(sin(a),0.,cos(a));
  vec3 np=r*1.35+vec3(uSeed,0.,0.);
  float f1=vn(np*1.9),f2=vn(np*6.2+4.);
  float f=smoothstep(.2,.9,f1)*.55+f2*f2*f2*1.35;
  float H=uY1*k*(.62+f);
  float rad=uRad+uFlare*k*h*sqrt(h)*(.75+.35*f)+.14*(vn(np*3.+vec3(0.,h*2.-uTime*.2,0.))-.5);
  float lip=smoothstep(.55,.98,h);
  float th=uThick*(2.6*(1.-h)*(1.-h)*(1.-h)+.5+1.1*lip*(.3+f2));
  a+=.10*h*h*(f1-.5);
  vec3 r2=vec3(sin(a),0.,cos(a));
  cen=r2*rad+vec3(0.,uY0+H*h,0.);
  vec3 n=normalize(r2*max(H,.25)-vec3(0.,uFlare*.9,0.)*h);
  vec3 p=cen+n*sd*th*smoothstep(0.,.12,k)+vec3(0.,(h-.5)*th*1.6,0.)*smoothstep(0.,.12,k);
  p+=n*sd*.05*(vn(p*3.4+uTime*.3)-.5);
  return p;
}
`;

function liquidMaterial(shape: string | null, u: Record<string, THREE.IUniform>, epsX = 0.0016, epsY = 0.012) {
  const m = new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.045, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.25, side: THREE.DoubleSide });
  const patch = (sh: { vertexShader: string; uniforms: Record<string, THREE.IUniform> }, normals: boolean) => {
    Object.assign(sh.uniforms, u);
    if (!shape) return;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", `#include <common>\n${NOISE}${UNI}${shape}`)
      .replace("#include <begin_vertex>", normals ? "vec3 transformed=P0;" : "vec3 transformed=surf(uv);");
    if (normals)
      sh.vertexShader = sh.vertexShader.replace(
        "#include <beginnormal_vertex>",
        `vec3 Px=surf(uv+vec2(${epsX},0.)),Pn=surf(uv-vec2(${epsX},0.)),Py=surf(uv+vec2(0.,${epsY})),Pm=surf(uv-vec2(0.,${epsY}));
         vec3 P0=surf(uv);vec3 objectNormal=normalize(cross(Px-Pn,Py-Pm)+vec3(1e-7));
         objectNormal*=dot(objectNormal,P0-cen)<0.?-1.:1.;`
      );
  };
  m.onBeforeCompile = (sh) => {
    patch(sh as never, true);
    Object.assign(sh.uniforms, { uCol: u.uCol, uLight: u.uLight });
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 uCol,uLight;")
      .replace("#include <clearcoat_normal_fragment_begin>", "if(dot(normal,vViewPosition)<0.)normal=-normal;\n#include <clearcoat_normal_fragment_begin>\nclearcoatNormal=normal;")
      .replace("#include <emissivemap_fragment>", `
        float ndv=abs(dot(normalize(normal),normalize(vViewPosition)));
        float thin=pow(clamp(1.-ndv,0.,1.),1.6);
        diffuseColor.rgb=mix(uCol,uLight,clamp(thin*.95,0.,1.));
        totalEmissiveRadiance+=mix(uCol*.16,uLight*.34,thin);`);
  };
  m.customProgramCacheKey = () => "liquid" + (shape ? shape.length : 0);
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  d.onBeforeCompile = (sh) => patch(sh as never, false);
  d.customProgramCacheKey = () => "liquidDepth" + (shape ? shape.length : 0);
  return { m, d };
}

/** (u,v) grid, with no positions of its own: the vertex shader builds the shape */
function sheet(nu: number, nv: number) {
  const g = new THREE.PlaneGeometry(1, 1, nu, nv);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 20);
  return g;
}

export interface RibbonShape { turns: number; phase: number; y0: number; y1: number; rad: number; flare: number; width: number; thick: number; seed: number }

export class Liquid {
  mesh: THREE.Mesh;
  u: Record<string, THREE.IUniform>;
  constructor(kind: "ribbon" | "crown", detail: number) {
    this.u = Object.fromEntries(
      ["uTime", "uHead", "uTail", "uTurns", "uPhase", "uY0", "uY1", "uRad", "uFlare", "uWidth", "uThick", "uSeed"].map((k) => [k, { value: 0 }])
    );
    this.u.uCol = { value: new THREE.Color() };
    this.u.uLight = { value: new THREE.Color() };
    const { m, d } = kind === "ribbon" ? liquidMaterial(RIBBON, this.u) : liquidMaterial(CROWN, this.u, 0.0009, 0.008);
    this.mesh = new THREE.Mesh(kind === "ribbon" ? sheet(Math.round(420 * detail), 40) : sheet(Math.round(560 * detail), 64), m);
    this.mesh.customDepthMaterial = d;
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
  }
  shape(s: RibbonShape) {
    const u = this.u;
    u.uTurns.value = s.turns; u.uPhase.value = s.phase; u.uY0.value = s.y0; u.uY1.value = s.y1; u.uRad.value = s.rad;
    u.uFlare.value = s.flare; u.uWidth.value = s.width; u.uThick.value = s.thick; u.uSeed.value = s.seed;
  }
  tint(c: THREE.Color, l: THREE.Color) { this.u.uCol.value.copy(c); this.u.uLight.value.copy(l); }
  run(head: number, tail: number, time: number) {
    this.mesh.visible = head - tail > 0.004;
    this.u.uHead.value = head; this.u.uTail.value = tail; this.u.uTime.value = time;
  }
}

/** Loose drops: flung off the ribbons, or sprayed out of the can when it opens */
export class Drops {
  mesh: THREE.InstancedMesh;
  private seeds: { a: number; r: number; y: number; s: number; v: number; o: number }[];
  private m4 = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private p = new THREE.Vector3();
  private sc = new THREE.Vector3();
  private d = new THREE.Vector3();
  private up = new THREE.Vector3(0, 1, 0);
  u: Record<string, THREE.IUniform> = { uCol: { value: new THREE.Color() }, uLight: { value: new THREE.Color() } };
  constructor(public n: number) {
    const { m } = liquidMaterial(null, this.u);
    m.side = THREE.FrontSide;
    this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 20, 14), m, n);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false;
    const r = rng(21);
    this.seeds = Array.from({ length: n }, () => ({ a: r() * 6.283, r: r(), y: r() * 2 - 1, s: Math.pow(r(), 4) * 0.15 + 0.014, v: 0.5 + r(), o: r() }));
  }
  tint(c: THREE.Color, l: THREE.Color) { this.u.uCol.value.copy(c); this.u.uLight.value.copy(l); }
  /** burst 0..1 pushes the drops outward from the can */
  orbit(burst: number, fade: number, time: number, spread: number) {
    this.mesh.visible = fade > 0.01 && burst > 0.01;
    if (!this.mesh.visible) return;
    this.seeds.forEach((k, i) => {
      const e = 1 - Math.pow(1 - clamp(burst * (0.75 + k.o * 0.5)), 2.4);
      const R = 0.9 + e * (0.7 + k.r * 3.1 * spread);
      const a = k.a + time * 0.05 * k.v + e * 1.4;
      this.p.set(Math.sin(a) * R, k.y * (1.1 + e * 2.4) + 0.12 * Math.sin(time * 0.7 * k.v + k.a), Math.cos(a) * R * 0.75);
      this.d.set(Math.cos(a), 0.4 * k.y, -Math.sin(a)).normalize();
      this.q.setFromUnitVectors(this.up, this.d);
      const s = k.s * fade * ss(0, 0.25, burst);
      const st = 1 + (1 - e) * 2.2 + 0.5 * k.r;
      this.sc.set(s, s * st, s);
      this.mesh.setMatrixAt(i, this.m4.compose(this.p, this.q, this.sc));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  /** fountain in the space of `frame`, from the open mouth of the can */
  spray(power: number, time: number, frame: THREE.Matrix4) {
    this.mesh.visible = power > 0.01;
    if (!this.mesh.visible) return;
    this.seeds.forEach((k, i) => {
      const t = (time * 0.42 * k.v + k.o) % 1;
      const sp = 1.2 + k.r * 2.3;
      const x = Math.sin(k.a) * sp * 0.6 * t, z = Math.cos(k.a) * sp * 0.6 * t + 0.4;
      const y = 2.45 + (5.4 * sp * t - 7 * t * t) * 0.62 * power;
      this.p.set(x, y, z).applyMatrix4(frame);
      const s = k.s * 0.95 * Math.sin(Math.PI * clamp(t * 0.9 + 0.1)) * power * (y > 2.4 ? 1 : 0);
      this.sc.set(s, s * 1.25, s);
      this.mesh.setMatrixAt(i, this.m4.compose(this.p, this.q.identity(), this.sc));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
