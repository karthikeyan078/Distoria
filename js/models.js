// Ready-made 3D models from other artists, in assets/models (their credits are in the Credits menu).
// Each enemy is first built from code shapes, then swaps in its model once the file has loaded.
// If a file can't load (offline, opened from disk), the code-built shape simply stays.
const Models = (() => {
  const FILES = { drone: 'assets/models/drone.glb', sweeper: 'assets/models/sweeper.glb', cat: 'assets/models/cat.glb' };
  const data = {};
  const fetchFile = (k) => (data[k] = data[k] || fetch(FILES[k]).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }));
  if (THREE.GLTFLoader) Object.keys(FILES).forEach((k) => fetchFile(k).catch(() => {})); // start downloading early

  // cb(gltf) gets a fresh copy every time, so two levels never share one model
  function get(k, cb) {
    if (!THREE.GLTFLoader) return;
    fetchFile(k)
      .then((buf) => new Promise((ok, no) => new THREE.GLTFLoader().parse(buf.slice(0), '', ok, no)))
      .then((g) => {
        g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = !o.isSkinnedMesh; } });
        cb(g);
      })
      .catch((e) => console.warn(`Model "${k}" did not load; using the built-in shape.`, e));
  }

  // Wraps a part in a pivot at its own centre (in root's space), so it can spin in place: wheels, brushes, rotors.
  function pivot(root, part, at) {
    root.updateMatrixWorld(true);
    const c = at ? at.clone() : root.worldToLocal(new THREE.Box3().setFromObject(part).getCenter(new V3()));
    const p = new THREE.Group();
    p.position.copy(c);
    root.add(p);
    p.updateMatrixWorld(true);
    p.attach(part);
    return p;
  }

  // Turns a bone about a WORLD axis by `a` radians, on top of what the animation set this frame.
  const _q = new THREE.Quaternion(), _p = new THREE.Quaternion();
  function turnBone(bone, axis, a) {
    if (!bone || !a) return;
    bone.parent.getWorldQuaternion(_p);
    _q.setFromAxisAngle(axis, a);
    bone.quaternion.premultiply(_p.clone().invert().multiply(_q).multiply(_p));
  }

  return { get, pivot, turnBone };
})();
