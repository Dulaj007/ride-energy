import * as THREE from "three";
import { FLAVOURS } from "@/data/flavours";

export interface Theme { hi: string; lo: string; deep: string }
const f = (i: number): Theme => FLAVOURS[i];
/** one backdrop per chapter of the page */
export const THEMES: Theme[] = [
  f(0), f(0), f(1), f(2), f(3),
  { hi: "#4f9c16", lo: "#0c2606", deep: "#050f02" }, // inside the can
  { hi: "#5fe0e2", lo: "#0f8fb0", deep: "#04465c" }, // the island
  { hi: "#2f63f2", lo: "#071a78", deep: "#030b3d" }, // cricket
  { hi: "#fffaf1", lo: "#efe3d1", deep: "#9c8a70" }, // line-up
];

/** Full-screen backdrop. The next colour floods up from below like liquid filling a can. */
export class Backdrop {
  mesh: THREE.Mesh;
  u = {
    aHi: { value: new THREE.Color() }, aLo: { value: new THREE.Color() }, bHi: { value: new THREE.Color() }, bLo: { value: new THREE.Color() },
    uFill: { value: 0 }, uTime: { value: 0 }, uAspect: { value: 1.6 }, uPool: { value: new THREE.Vector2(0.5, 0.56) },
    uBands: { value: 0 }, uTop: { value: 0.62 }, bandHi: { value: FLAVOURS.map((x) => new THREE.Color(x.hi)) }, bandLo: { value: FLAVOURS.map((x) => new THREE.Color(x.lo)) },
  };
  constructor() {
    const m = new THREE.ShaderMaterial({
      uniforms: this.u, depthTest: false, depthWrite: false, toneMapped: false,
      vertexShader: "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy*2.,1.,1.);}",
      fragmentShader: /* glsl */ `
        varying vec2 v;uniform vec3 aHi,aLo,bHi,bLo,bandHi[4],bandLo[4];uniform float uFill,uTime,uAspect,uBands,uTop;uniform vec2 uPool;
        float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
        vec3 lit(vec3 hi,vec3 lo,vec2 p){
          float d=length((p-uPool)*vec2(min(uAspect,1.5),1.25));
          float g=exp(-d*d*2.6);
          vec3 c=mix(lo,hi,g);
          return c*mix(.86,1.,smoothstep(1.25,.25,d));
        }
        void main(){
          vec3 a=lit(aHi,aLo,v),b=lit(bHi,bLo,v);
          float x=v.x*max(uAspect,.7);
          float amp=.05*sin(3.14159*clamp(uFill,0.,1.));
          float w1=uFill*1.24-.12+amp*(sin(x*3.1+uTime*1.1+uFill*7.)+.45*sin(x*7.7-uTime*1.6)+.25*sin(x*15.+uTime*2.3));
          float w2=w1+.035*sin(3.14159*uFill)+amp*.7*sin(x*4.3-uTime*1.3+1.7);
          float k2=smoothstep(w2+.0025,w2-.0025,v.y),k=smoothstep(w1+.002,w1-.002,v.y);
          vec3 c=mix(a,mix(a,bHi,.72),k2*step(.0005,uFill));
          b+=bHi*.35*smoothstep(.035,0.,w1-v.y)*step(uFill,.9995);
          c=mix(c,b,k*step(.0005,uFill));
          if(uBands>0.){
            float q=v.x*4.;int i=int(clamp(floor(q),0.,3.));
            float up=clamp(uBands*1.9-float(i)*.3,0.,1.);up=1.-pow(1.-up,3.);
            float top=uTop*up;
            vec3 hi=bandHi[i],lo=bandLo[i];
            float fx=fract(q)-.5;
            vec3 col=mix(lo,hi,exp(-(fx*fx*5.+pow((v.y-top*.55)*1.7,2.))));
            float in_=smoothstep(top+.0015,top-.0015,v.y);
            c=mix(c,col,in_);
          }
          c+=(hash(gl_FragCoord.xy+fract(uTime))-.5)*.0055;
          gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m);
    this.mesh.renderOrder = -10;
    this.mesh.frustumCulled = false;
  }
  set(a: Theme, b: Theme, fill: number) {
    this.u.aHi.value.set(a.hi); this.u.aLo.value.set(a.lo); this.u.bHi.value.set(b.hi); this.u.bLo.value.set(b.lo);
    this.u.uFill.value = fill;
  }
}
