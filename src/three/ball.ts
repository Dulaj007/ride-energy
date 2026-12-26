import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** A red cricket ball: two leather halves, a raised seam and six rows of stitching. */
export function cricketBall(leather: THREE.Texture) {
  const g = new THREE.Group(); // spins about the seam; the engine tilts its parent
  const n = leather.clone(); n.repeat.set(5, 3); n.needsUpdate = true;
  const red = new THREE.MeshPhysicalMaterial({ color: "#a80d12", roughness: 0.34, clearcoat: 0.8, clearcoatRoughness: 0.22, normalMap: n, normalScale: new THREE.Vector2(0.28, 0.28) });
  const ball = new THREE.SphereGeometry(1, 96, 64);
  const p = ball.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const seam = 0.03 * Math.exp(-Math.pow(v.y / 0.085, 4)); // raised band
    const quarter = Math.abs(v.y) > 0.13 ? 0.012 * Math.exp(-Math.pow(v.x / 0.018, 2)) : 0; // hidden quarter seams
    v.multiplyScalar(1 + seam - quarter); p.setXYZ(i, v.x, v.y, v.z);
  }
  ball.computeVertexNormals();
  g.add(new THREE.Mesh(ball, red));
  const parts: THREE.BufferGeometry[] = [];
  const st = new THREE.CapsuleGeometry(0.0085, 0.036, 3, 6);
  for (const [row, tilt] of [[-0.092, 0], [-0.056, 0], [-0.018, 0.0], [0.018, 0], [0.056, 0], [0.092, 0]] as const) {
    const N = 88;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2, r = Math.sqrt(1 - row * row) * (1.026 - Math.abs(row) * 0.1);
      const c = st.clone(); c.rotateZ(Math.PI / 2 + tilt + (row < 0 ? 0.5 : -0.5)); c.translate(0, row, r); c.rotateY(a + (Math.abs(row) < 0.05 ? 0.03 : 0)); parts.push(c);
    }
  }
  g.add(new THREE.Mesh(mergeGeometries(parts)!, new THREE.MeshStandardMaterial({ color: "#f4ead6", roughness: 0.7 })));
  g.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
  const tilt = new THREE.Group(); tilt.add(g);
  return { tilt, spin: g };
}

/** Three stumps and two bails. Height 1, standing on y = 0. */
export function wicket() {
  const g = new THREE.Group();
  const wood = new THREE.MeshPhysicalMaterial({ color: "#e2b169", roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.3 });
  const pts = ([[0, 0], [0.027, 0], [0.027, 0.86], [0.0235, 0.865], [0.0235, 0.875], [0.027, 0.88], [0.027, 0.9], [0.0235, 0.905], [0.0235, 0.915], [0.027, 0.92], [0.027, 0.975], [0.02, 0.993], [0, 1]] as const).map((p) => new THREE.Vector2(p[0], p[1]));
  const st = new THREE.LatheGeometry(pts, 28);
  for (const x of [-0.13, 0, 0.13]) { const m = new THREE.Mesh(st, wood); m.position.x = x; g.add(m); }
  const bp = ([[0, -0.066], [0.0075, -0.066], [0.0075, -0.045], [0.014, -0.036], [0.017, 0], [0.014, 0.036], [0.0075, 0.045], [0.0075, 0.066], [0, 0.066]] as const).map((p) => new THREE.Vector2(p[0], p[1]));
  const bg = new THREE.LatheGeometry(bp, 18); bg.rotateZ(Math.PI / 2);
  const bails = [-0.065, 0.065].map((x) => { const m = new THREE.Mesh(bg, wood); m.position.set(x, 1.012, 0); g.add(m); return m; });
  g.traverse((o) => { o.castShadow = true; o.receiveShadow = true; });
  return { group: g, bails };
}
