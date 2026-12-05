// Film camera look for cutscenes: focus blur, glow around lights, colour grade, vignette and grain.
// Only runs during cutscenes, so it costs nothing while playing.
class FilmLook {
  constructor(renderer) {
    this.r = renderer;
    this.focus = 100;   // distance that is sharp
    this.blur = 1;      // how strong the focus blur is
    this.fade = 0;      // 1 = black
    this.t = 0;
    const V = 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
    const pass = (uniforms, frag) => new THREE.ShaderMaterial({ uniforms, vertexShader: V, fragmentShader: 'varying vec2 u;\n' + frag, depthTest: false, depthWrite: false, toneMapped: false });
    const tex = () => ({ value: null });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.scene = new THREE.Scene(); this.scene.add(this.quad);
    this.cam = new THREE.Camera();

    // half size copy; alpha = how far out of focus (negative would be in front, only the amount is needed)
    this.mCoc = pass({ map: tex(), depth: tex(), near: { value: 0.1 }, far: { value: 2000 }, focus: { value: 100 }, blur: { value: 1 } }, `
      uniform sampler2D map, depth; uniform float near, far, focus, blur;
      void main() {
        float z = texture2D(depth, u).x * 2.0 - 1.0, d = 2.0 * near * far / (far + near - z * (far - near));
        float c = clamp(abs(d - focus) / max(d, 0.01) * blur, 0.0, 1.0);
        gl_FragColor = vec4(min(texture2D(map, u).rgb, vec3(12.0)), c);
      }`);
    this.mDof = pass({ map: tex(), px: { value: new THREE.Vector2() } }, `
      uniform sampler2D map; uniform vec2 px;
      void main() {
        float turn = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) * 6.283; vec4 mid = texture2D(map, u); vec3 sum = mid.rgb; float w = 1.0, near = mid.a;
        for (int i = 1; i < 44; i++) {
          float f = float(i), r = sqrt(f / 44.0), a = f * 2.39996 + turn;
          vec4 s = texture2D(map, u + vec2(cos(a), sin(a)) * r * px);
          float k = smoothstep(r - 0.12, r + 0.12, s.a); // a spot only spreads as far as it is blurred
          k *= 1.0 + dot(s.rgb, vec3(0.33)) * 0.6;        // bright spots make clear round lights
          sum += s.rgb * k; w += k; near = max(near, s.a * k);
        }
        gl_FragColor = vec4(sum / w, mid.a);
      }`);
    this.mBright = pass({ map: tex() }, `
      uniform sampler2D map;
      void main() { vec3 c = texture2D(map, u).rgb; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(0.9, 2.2, l), 1.0); }`);
    this.mGauss = pass({ map: tex(), dir: { value: new THREE.Vector2() } }, `
      uniform sampler2D map; uniform vec2 dir;
      void main() {
        vec3 c = texture2D(map, u).rgb * 0.16; float w = 0.16;
        for (int i = 1; i < 9; i++) { float f = float(i), k = exp(-f * f / 26.0) * 0.16; c += (texture2D(map, u + dir * f).rgb + texture2D(map, u - dir * f).rgb) * k; w += 2.0 * k; }
        gl_FragColor = vec4(c / w, 1.0);
      }`);
    this.mOut = pass({ map: tex(), soft: tex(), glowA: tex(), glowB: tex(), t: { value: 0 }, fade: { value: 0 }, exposure: { value: 1.25 }, aspect: { value: 1.7 }, px: { value: new THREE.Vector2() } }, `
      uniform sampler2D map, soft, glowA, glowB; uniform float t, fade, exposure, aspect; uniform vec2 px;
      vec3 aces(vec3 c) {
        c *= exposure / 0.6;
        c = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * c;
        c = (c * (c + 0.0245786) - 0.000090537) / (c * (0.983729 * c + 0.4329510) + 0.238081);
        return clamp(mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * c, 0.0, 1.0);
      }
      float rnd(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main() {
        vec4 s = texture2D(soft, u) * 0.2; // smooth out the blur
        for (int i = 0; i < 8; i++) { float a = float(i) * 0.785; s += texture2D(soft, u + vec2(cos(a), sin(a)) * px * (i / 2 * 2 == i ? 1.0 : 2.0)) * 0.1; }
        vec3 c = mix(texture2D(map, u).rgb, s.rgb, smoothstep(0.06, 0.22, s.a));
        c += texture2D(glowA, u).rgb * 0.35 + texture2D(glowB, u).rgb * vec3(0.4, 0.45, 0.6);
        vec2 p = (u - 0.5) * vec2(aspect / 1.7, 1.0);
        c *= 1.0 - smoothstep(0.25, 0.85, length(p)) * 0.75;
        c = aces(c);
        c = pow(c, vec3(1.0 / 2.2));
        c = max(c - 0.045, 0.0) * 1.07; // deep blacks
        float l = dot(c, vec3(0.3, 0.6, 0.1));
        c = mix(c, c * c * (3.0 - 2.0 * c), 0.55);                              // contrast
        c += mix(vec3(-0.012, 0.006, 0.022), vec3(0.03, 0.008, -0.03), l);       // cool shadows, warm lights
        c += (rnd(u + fract(t)) - 0.5) * 0.035 * (1.0 - l * 0.6);                // film grain
        gl_FragColor = vec4(c * (1.0 - fade), 1.0);
      }`);
  }

  resize() {
    const s = this.r.getDrawingBufferSize(new THREE.Vector2());
    s.multiplyScalar(Math.min(1, Math.sqrt((window.FILM_MAX_PIXELS || 1.3e6) / (s.x * s.y)))).floor(); // enough for a soft film picture, and runs smoothly on laptops (the trailer renderer raises it)
    if (this.w === s.x && this.h === s.y) return;
    this.dispose();
    this.w = s.x; this.h = s.y;
    const rt = (k, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, s.x / k | 0), Math.max(1, s.y / k | 0), { type: THREE.HalfFloatType, depthBuffer: false, ...o });
    this.full = rt(1, { depthBuffer: true, samples: 4, depthTexture: new THREE.DepthTexture(s.x, s.y, THREE.UnsignedIntType) });
    this.coc = rt(2); this.dof = rt(2);
    this.a1 = rt(4); this.a2 = rt(4); this.b1 = rt(12); this.b2 = rt(12);
    this.all = [this.full, this.coc, this.dof, this.a1, this.a2, this.b1, this.b2];
  }

  dispose() { (this.all || []).forEach((t) => { if (t.depthTexture) t.depthTexture.dispose(); t.dispose(); }); this.all = null; this.w = 0; }

  pass(mat, to, values) {
    for (const k in values) { const v = mat.uniforms[k].value; if (v && v.isVector2) v.set(...values[k]); else mat.uniforms[k].value = values[k]; }
    this.quad.material = mat;
    this.r.setRenderTarget(to);
    this.r.render(this.scene, this.cam);
  }

  render(scene, camera) {
    const r = this.r, tone = r.toneMapping;
    this.resize();
    r.toneMapping = THREE.NoToneMapping; // the colours are graded at the end instead
    r.setRenderTarget(this.full);
    r.render(scene, camera);
    const shadows = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
    const asp = this.w / this.h, R = 0.02;
    this.pass(this.mCoc, this.coc, { map: this.full.texture, depth: this.full.depthTexture, near: camera.near, far: camera.far, focus: this.focus, blur: this.blur });
    this.pass(this.mDof, this.dof, { map: this.coc.texture, px: [R / asp, R] });
    this.pass(this.mBright, this.a1, { map: this.dof.texture });
    this.pass(this.mGauss, this.a2, { map: this.a1.texture, dir: [1 / this.a1.width, 0] });
    this.pass(this.mGauss, this.a1, { map: this.a2.texture, dir: [0, 1 / this.a1.height] });
    this.pass(this.mGauss, this.b2, { map: this.a1.texture, dir: [1.5 / this.b1.width, 0] });
    this.pass(this.mGauss, this.b1, { map: this.b2.texture, dir: [0, 1.5 / this.b1.height] });
    this.t = (this.t + 0.0137) % 1;
    this.pass(this.mOut, null, { map: this.full.texture, soft: this.dof.texture, glowA: this.a1.texture, glowB: this.b1.texture, t: this.t, fade: this.fade, exposure: r.toneMappingExposure, aspect: asp, px: [1 / this.dof.width, 1 / this.dof.height] });
    r.shadowMap.autoUpdate = shadows;
    r.toneMapping = tone;
  }
}
