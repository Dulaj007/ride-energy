import * as THREE from "three";

/** A photo studio made of light panels. The can reflects this, which is what makes it read as metal. */
export function studioEnv(renderer: THREE.WebGLRenderer) {
  const s = new THREE.Scene();
  const panel = (w: number, h: number, x: number, y: number, z: number, i: number, tint = 0xffffff) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(tint).multiplyScalar(i), side: THREE.DoubleSide })
    );
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  s.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(30, 32, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        vertexShader: "varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: "varying vec3 p;void main(){float h=p.y*.5+.5;gl_FragColor=vec4(mix(vec3(.10),vec3(.62),smoothstep(.1,1.,h)),1.);}",
      })
    )
  );
  panel(5, 16, -10, 2, 6, 9); // tall key softbox, left
  panel(1.6, 16, 11, 1, 5, 8); // thin strip, right
  panel(3, 14, 9, 2, -9, 5); // back rim right
  panel(3, 14, -8, 0, -10, 4); // back rim left
  panel(14, 6, 0, 12, 2, 5); // overhead
  panel(10, 2, 0, -9, 6, 0.7); // low bounce
  panel(4, 5, 2, 4, 14, 1.1); // soft frontal
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(s, 0.012);
  pm.dispose();
  return rt.texture;
}
