// Modelling kit: builds props out of rounded shapes with painted vertex colours, then merges them so a whole
// prop (or a whole room) costs only a few draw calls. Colours are ordinary sRGB hex values.
const KitMat = (() => {
  const std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
  return {
    matte: std({ roughness: 0.9 }),
    satin: std({ roughness: 0.5 }),
    gloss: std({ roughness: 0.2 }),
    metal: std({ roughness: 0.35, metalness: 0.85 }),
    leaf: std({ roughness: 0.7, side: THREE.DoubleSide }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
    glass: new THREE.MeshStandardMaterial({ color: 0xbfe4ea, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.22, depthWrite: false }),
  };
})();
let kitTextured = false;
function kitTextures() { // made on first use
  if (kitTextured) return;
  kitTextured = true;
  const std = (map, o) => new THREE.MeshStandardMaterial({ vertexColors: true, map, ...o });
  const wood = Tex.wood();
  KitMat.wood = std(wood, { roughness: 0.55 });
  KitMat.carpet = std(Tex.loops(), { roughness: 1 });
  KitMat.fabric = std(Tex.weave(), { roughness: 0.95 });
  KitMat.shade = new THREE.MeshBasicMaterial({ map: Tex.softBox(), color: 0x010206, transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
}

const kitGeo = {
  // Box with rounded edges. UVs are in centimetres / 40, so tiling textures keep one scale.
  box(w, h, d, r, seg = 1) {
    const s = seg * 2 + 1, g = new THREE.BoxGeometry(1, 1, 1, s, s, s);
    r = Math.min(r, w / 2, h / 2, d / 2);
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, half = 0.5 / s, n = new V3();
    const per = (s + 1) * (s + 1);
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
      n.set(x - Math.sign(x) * half, y - Math.sign(y) * half, z - Math.sign(z) * half).normalize();
      const X = Math.sign(x) * (w / 2 - r) + n.x * r, Y = Math.sign(y) * (h / 2 - r) + n.y * r, Z = Math.sign(z) * (d / 2 - r) + n.z * r;
      P.setXYZ(i, X, Y, Z);
      N.setXYZ(i, n.x, n.y, n.z);
      const f = Math.floor(i / per);
      if (f < 2) U.setXY(i, Z / 40, Y / 40); else if (f < 4) U.setXY(i, X / 40, Z / 40); else U.setXY(i, X / 40, Y / 40);
    }
    return g;
  },
  // Cylinder / cone with bevelled rims, standing on y = 0.
  cyl(rTop, rBot, h, b, seg) {
    b = Math.min(b, h * 0.45, (rTop || 9) * 0.5, (rBot || 9) * 0.5);
    const p = [[0, 0], [rBot - 2 * b, 0], [rBot - b, 0], [rBot, b], [lerp(rBot, rTop, 0.1), b + (h - 2 * b) * 0.1], [lerp(rBot, rTop, 0.9), b + (h - 2 * b) * 0.9], [rTop, h - b], [rTop - b, h], [rTop - 2 * b, h], [0, h]];
    return new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(Math.max(0, x), y)), seg);
  },
  // Curved leaf growing from the origin along +z.
  leaf(len, w, droop) {
    const g = new THREE.PlaneGeometry(1, 1, 2, 7), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const t = P.getY(i) + 0.5, side = P.getX(i) * 2, ww = Math.sin(Math.pow(t, 0.7) * Math.PI) * w * 0.5 + 0.02;
      P.setXYZ(i, side * ww, Math.sin(t * 1.5) * len * 0.45 - t * t * droop * len + Math.abs(side) * ww * 0.35, t * len);
    }
    g.computeVertexNormals();
    return g;
  },
  // Soft limb through [x, y, z, radius] points, rounded at both ends.
  limb(pts, sides = 16, n = 36) {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new V3(p[0], p[1], p[2])), false, 'centripetal'), len = curve.getLength();
    const g = new THREE.TubeGeometry(curve, n, 1, sides), P = g.attributes.position, N = g.attributes.normal, c = new V3(), last = pts.length - 1;
    for (let i = 0; i <= n; i++) {
      curve.getPointAt(i / n, c);
      const t = curve.getUtoTmapping(i / n) * last, k = Math.min(Math.floor(t), last - 1), end = Math.min(i / n, 1 - i / n) * len, cap = i * 2 < n ? pts[0][3] : pts[last][3];
      let r = lerp(pts[k][3], pts[k + 1][3], smooth(t - k));
      if (end < cap) r *= Math.sqrt(1 - Math.pow(1 - end / cap, 2));
      for (let j = i * (sides + 1); j < (i + 1) * (sides + 1); j++) P.setXYZ(j, c.x + (P.getX(j) - c.x) * r, c.y + (P.getY(j) - c.y) * r, c.z + (P.getZ(j) - c.z) * r);
    }
    g.computeVertexNormals();
    for (let i = 0; i <= n; i++) { // close the seam
      const a = i * (sides + 1), b = a + sides, v = new V3().fromBufferAttribute(N, a).add(c.fromBufferAttribute(N, b)).normalize();
      N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z);
    }
    return g;
  },
};

class Model {
  constructor() { this.parts = []; kitTextures(); }

  // o: { at, rot, s, mat: key or material, g: how much darker the bottom is, edge: how much lighter the edges are }
  add(geo, color = 0xffffff, o = {}) {
    if (!geo.index) geo.setIndex([...Array(geo.attributes.position.count).keys()]);
    geo.computeBoundingBox();
    const { min, max } = geo.boundingBox, hgt = max.y - min.y || 1;
    const c = new THREE.Color(color).convertSRGBToLinear();
    const n = geo.attributes.position.count, col = new Float32Array(n * 3), dark = o.g ?? 0.22, edge = o.edge ?? 0;
    for (let i = 0; i < n; i++) {
      const N = geo.attributes.normal, flat = Math.max(Math.abs(N.getX(i)), Math.abs(N.getY(i)), Math.abs(N.getZ(i)));
      const k = 1 - dark * (1 - (geo.attributes.position.getY(i) - min.y) / hgt) + edge * (1 - flat) * 2;
      col[i * 3] = c.r * k; col[i * 3 + 1] = c.g * k; col[i * 3 + 2] = c.b * k;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = new THREE.Matrix4().compose(new V3(...(o.at || [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.rot || [0, 0, 0]))), Array.isArray(o.s) ? new V3(...o.s) : new V3(1, 1, 1).multiplyScalar(o.s || 1));
    geo.applyMatrix4(m);
    this.parts.push({ geo, mat: KitMat[o.mat || 'satin'] || o.mat, color });
    return this;
  }

  // All of these stand on y = 0 of their own position unless c (centred) is set.
  box(w, h, d, color, o = {}) {
    const g = kitGeo.box(w, h, d, o.r ?? Math.min(w, h, d) * 0.14, o.seg);
    if (o.grain) { const U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, U.getY(i), U.getX(i)); }
    if (!o.c) g.translate(0, h / 2, 0);
    return this.add(g, color, { edge: 0.3, ...o });
  }
  cyl(rTop, rBot, h, color, o = {}) {
    const g = kitGeo.cyl(rTop, rBot, h, o.b ?? Math.min(h, rBot, rTop || 9) * 0.12, o.seg || Math.round(clamp(9 + Math.max(rTop, rBot) * 3, 10, 26)));
    if (o.c) g.translate(0, -h / 2, 0);
    return this.add(g, color, o);
  }
  ball(r, color, o = {}) { return this.add(new THREE.SphereGeometry(r, o.seg || 20, Math.round((o.seg || 20) * 0.7)), color, o); }
  ring(R, r, color, o = {}) { return this.add(new THREE.TorusGeometry(R, r, o.tube || 8, o.seg || 28, o.arc || Math.PI * 2), color, { g: 0.1, ...o }); }
  lathe(pts, color, o = {}) { return this.add(new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(...p)), o.seg || 32), color, o); }
  tube(pts, r, color, o = {}) {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new V3(...p)), !!o.closed, 'centripetal');
    return this.add(new THREE.TubeGeometry(curve, o.n || pts.length * 8, r, o.sides || 8, !!o.closed), color, { g: 0, ...o });
  }
  limb(pts, color, o = {}) { return this.add(kitGeo.limb(pts, o.sides, o.n), color, o); }
  // Paints over the last part: fn(x, y, z) gives [colour, amount 0 to 1].
  paint(fn) {
    const { position: P, color: C } = this.parts[this.parts.length - 1].geo.attributes, c = new THREE.Color();
    for (let i = 0; i < P.count; i++) {
      const [hex, k] = fn(P.getX(i), P.getY(i), P.getZ(i)), a = clamp(k, 0, 1);
      c.set(hex).convertSRGBToLinear();
      C.setXYZ(i, lerp(C.getX(i), c.r, a), lerp(C.getY(i), c.g, a), lerp(C.getZ(i), c.b, a));
    }
    return this;
  }
  // Flat picture: faces +z until rotated.
  pic(w, h, map, o = {}) {
    const mat = map.isMaterial ? map : new THREE.MeshStandardMaterial({ map, roughness: o.rough ?? 0.8, transparent: !!o.alpha });
    return this.add(new THREE.PlaneGeometry(w, h), 0xffffff, { g: 0, ...o, mat });
  }
  // Soft contact shadow on a surface.
  shade(w, d, at, ry = 0) { return this.add(new THREE.PlaneGeometry(w, d), 0xffffff, { g: 0, mat: 'shade', at, rot: [-Math.PI / 2, 0, ry] }); }

  put(model, at = [0, 0, 0], ry = 0, s = 1) {
    const m = new THREE.Matrix4().compose(new V3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new V3(s, s, s));
    for (const p of model.parts) this.parts.push({ ...p, geo: p.geo.clone().applyMatrix4(m) });
    return this;
  }

  // One mesh per material. split: one plain material per colour instead of vertex colours (for GLB export).
  build({ cast = true, split = false } = {}) {
    const sets = new Map();
    for (const p of this.parts) {
      const k = split ? p.mat.uuid + p.color : p.mat;
      if (!sets.has(k)) sets.set(k, []);
      sets.get(k).push(p);
    }
    const group = new THREE.Group();
    for (const parts of sets.values()) {
      let mat = parts[0].mat;
      if (split && mat.vertexColors) { mat = mat.clone(); mat.vertexColors = false; mat.color.set(parts[0].color).convertSRGBToLinear(); }
      const mesh = new THREE.Mesh(Model.merge(parts.map((p) => p.geo), split), mat);
      const solid = !mat.transparent && mat !== KitMat.glow;
      mesh.castShadow = cast && solid;
      mesh.receiveShadow = solid;
      group.add(mesh);
    }
    return group;
  }

  static merge(geos, plain) {
    const out = new THREE.BufferGeometry();
    const nv = geos.reduce((a, g) => a + g.attributes.position.count, 0), ni = geos.reduce((a, g) => a + g.index.count, 0);
    for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) {
      if (plain && name === 'color') continue;
      const arr = new Float32Array(nv * size);
      let o = 0;
      for (const g of geos) { arr.set(g.attributes[name].array, o); o += g.attributes[name].array.length; }
      out.setAttribute(name, new THREE.BufferAttribute(arr, size));
    }
    const idx = new Uint32Array(ni);
    let o = 0, base = 0;
    for (const g of geos) { const a = g.index.array; for (let i = 0; i < a.length; i++) idx[o++] = a[i] + base; base += g.attributes.position.count; }
    out.setIndex(new THREE.BufferAttribute(idx, 1));
    return out;
  }
}
