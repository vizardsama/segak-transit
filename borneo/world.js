/* Jalan Raya Borneo: dunia 3D (three.js). Semua geometri dan tekstur dijana dalam kod. */
(function (root) {
  'use strict';
  const T = THREE, C = root.Core, { clamp, lerp, smooth, hash } = C;
  const col = h => new T.Color(h).convertSRGBToLinear();
  const dummy = new T.Object3D(), tmpC = new T.Color();

  // three.js mencampur kabus selepas tone mapping, jadi warnanya lari daripada langit. Pindahkan ke sebelum.
  for (const k of ['lambert', 'standard', 'basic']) { const L = T.ShaderLib[k === 'standard' ? 'physical' : k], f = '#include <fog_fragment>', m = '#include <tonemapping_fragment>'; for (const q of [L, T.ShaderLib[k]]) if (q.fragmentShader.indexOf(f) > q.fragmentShader.indexOf(m)) q.fragmentShader = q.fragmentShader.replace(f, '').replace(m, f + '\n' + m); }

  // Gabung beberapa bentuk jadi satu geometri berwarna.
  function merge(parts) {
    const P = [], N = [], K = [];
    for (const [g0, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0] of parts) {
      const g = g0.index ? g0.toNonIndexed() : g0.clone();
      dummy.position.set(x, y, z); dummy.rotation.set(rx, ry, rz); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); g.applyMatrix4(dummy.matrix); g.computeVertexNormals();
      const c = col(color), n = g.attributes.position.count; P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); for (let i = 0; i < n; i++) K.push(c.r, c.g, c.b);
    }
    const r = new T.BufferGeometry(); r.setAttribute('position', new T.Float32BufferAttribute(P, 3)); r.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); r.setAttribute('color', new T.Float32BufferAttribute(K, 3)); return r;
  }
  const box = (w, h, d) => new T.BoxGeometry(w, h, d), cyl = (a, b, h, n = 7) => new T.CylinderGeometry(a, b, h, n), cone = (r, h, n = 7) => new T.ConeGeometry(r, h, n), blob = (r, d = 0) => new T.IcosahedronGeometry(r, d);
  function frond(len, w, droop) { // pelepah melengkung
    const g = new T.PlaneGeometry(w, len, 1, 3); g.translate(0, len / 2, 0); g.rotateX(Math.PI / 2 - .5); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const q = Math.hypot(p.getZ(i), p.getY(i)) / len; p.setY(i, p.getY(i) - q * q * droop); if (q > .8) p.setX(i, p.getX(i) * .2); } return g;
  }
  function fronds(n, len, w, droop, color, y) { const a = []; for (let i = 0; i < n; i++) a.push([frond(len * (i % 2 ? 1 : .85), w, droop * (i % 2 ? 1 : .55)), i % 2 ? color[0] : color[1], 0, y, 0, 0, i / n * Math.PI * 2, 0]); return a; }
  const GEO = {
    pokok: merge([[cyl(.25, .45, 7), '#6a5642', 0, 3.5], [blob(3, 1), '#2f6b35', 0, 8.6], [blob(2.2, 1), '#3f8040', 1.7, 7.4, .8], [blob(2.1, 1), '#275c30', -1.5, 7.7, -.9]]),
    rimba: merge([[cyl(.35, .7, 15), '#8a7a66', 0, 7.5], [blob(3.9, 1), '#2b6334', 0, 16.4], [blob(3, 1), '#3b7a3c', 2.6, 14.9, .5], [blob(2.8, 1), '#22532d', -2.3, 15, -1.2]]),
    pain: merge([[cyl(.16, .32, 4), '#5d4836', 0, 2], [cone(2.1, 4), '#2a5a41', 0, 4.4], [cone(1.6, 3.5), '#326749', 0, 6.6], [cone(1, 3), '#3b7553', 0, 8.7]]),
    semak: merge([[blob(1.3), '#4d8a3f', 0, .6], [blob(1), '#5f9a48', 1.1, .45, .4], [blob(.9), '#3f7838', -.9, .4, -.5]]),
    kelapa: merge([[cyl(.16, .3, 9, 6), '#8d7a63', 0, 4.5], ...fronds(9, 3.9, .95, 2.6, ['#5b9440', '#74ab4b'], 8.8)]),
    sawit: merge([[cyl(.5, .6, 4.4, 7), '#5c4a38', 0, 2.2], [blob(.9), '#8a3c1e', 0, 4.3], ...fronds(12, 4.6, 1.05, 2.9, ['#36702f', '#4b8a3a'], 4.3)]),
    pisang: merge([[cyl(.14, .22, 2.4, 5), '#9aa65a', 0, 1.2], ...fronds(6, 2.4, .85, 1.1, ['#6fae45', '#83c052'], 2.3)]),
    rumah: merge([[box(8, 3, 6.4), '#d9c7a1', 0, 3.4], [box(8.6, .3, 7), '#7a5a3c', 0, 1.8], ...[-3.6, 0, 3.6].flatMap(x => [-2.8, 2.8].map(z => [cyl(.16, .16, 1.9, 5), '#6b513a', x, .8, z])), [cyl(.1, 5.7, 2.5, 4), '#a5452f', 0, 6.1, 0, 0, Math.PI / 4], [box(1.2, 2, .1), '#4b6f78', -1.5, 3.1, 3.25], [box(1.4, 1, .1), '#3b5560', 1.8, 3.6, 3.25], [box(2, .2, 2.4), '#7a5a3c', -1.5, 1.2, 4]]),
    gerai: merge([[box(5, 1, 2), '#9b6b3e', 0, .8], ...[-2.3, 2.3].flatMap(x => [-1, 1].map(z => [cyl(.07, .07, 3, 5), '#6b513a', x, 1.5, z])), [box(5.6, .14, 3), '#e8b52a', 0, 3, 0, .12], ...[-1.8, -.6, .6, 1.8].map((x, i) => [blob(.5), ['#7fc04a', '#e8542f', '#f4f0df', '#b7d85a'][i], x, 1.5, .2])]),
    kubis: merge([[blob(.42), '#8fc46a', 0, .2], [blob(.3), '#b9dc8d', 0, .4]]),
    kerbau: merge([[box(.95, 1.05, 2.1), '#4b4541', 0, 1.15], [box(.6, .6, .8), '#544d48', 0, 1.35, 1.35], [cyl(.05, .1, .8, 5), '#cfc4ae', .45, 1.65, 1.3, 0, 0, -1.1], [cyl(.05, .1, .8, 5), '#cfc4ae', -.45, 1.65, 1.3, 0, 0, 1.1], ...[-.3, .3].flatMap(x => [-.75, .75].map(z => [box(.22, .75, .24), '#3a3532', x, .37, z]))])
  };

  function canvasTex(w, h, draw, repeat) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping; return t; }
  const roadTex = solid => canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#43474d'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { const v = 60 + Math.random() * 50 | 0; g.fillStyle = `rgba(${v},${v},${v + 4},.35)`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    const m = u => (u + C.ROAD_HALF) / (2 * C.ROAD_HALF) * w;
    for (const u of [-2.9, -1.2, 1.2, 2.9]) { const q = g.createLinearGradient(m(u) - 24, 0, m(u) + 24, 0); q.addColorStop(0, '#30343800'); q.addColorStop(.5, '#30343855'); q.addColorStop(1, '#30343800'); g.fillStyle = q; g.fillRect(m(u) - 24, 0, 48, h); }
    g.fillStyle = '#e9e7df'; for (const u of [-4.25, 4.25]) g.fillRect(m(u) - 3, 0, 6, h);
    if (solid) { g.fillRect(m(-.16) - 3, 0, 5, h); g.fillRect(m(.16) - 2, 0, 5, h); } else g.fillRect(m(0) - 3, 0, 6, h * .4);
  }, true);
  const FONT = '900 {}px Overpass,"Arial Black",Arial,sans-serif', font = n => FONT.replace('{}', n);
  function signTex(lines, w = 512, h = 256, bg = '#0a4aa3') {
    return canvasTex(w, h, g => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 8; g.strokeRect(12, 12, w - 24, h - 24); g.fillStyle = '#fff'; g.textBaseline = 'middle'; const lh = (h - 50) / lines.length;
      lines.forEach(([a, b], i) => { const y = 25 + lh * (i + .54); let s = Math.min(62, lh * .72); g.font = font(s); const room = w - 70 - (b ? 90 : 0); while (g.measureText(a).width > room && s > 16) g.font = font(--s); g.textAlign = b ? 'left' : 'center'; g.fillText(a, b ? 34 : w / 2, y); if (b) { g.textAlign = 'right'; g.fillText(b, w - 34, y); } }); });
  }
  const NAMES = ['KEDAI KOPI', 'PASAR MINI', 'KEDAI RUNCIT', 'RESTORAN', 'FARMASI', 'KEDAI GAMBAR', 'BUNDLE MURAH', 'KEDAI TAYAR'];
  const shopTex = i => canvasTex(512, 512, (g, w, h) => {
    const wall = ['#e9dcc0', '#cfe0d6', '#f0cfae', '#d9dbe2', '#e8d3d0', '#dbe3c4', '#f1e3a8', '#c9d8e6'][i], sg = ['#b3261e', '#0a4aa3', '#1f7a43', '#7a2a6b', '#0f766e', '#c2570c', '#21252b', '#b38600'][i];
    g.fillStyle = wall; g.fillRect(0, 0, w, h); g.fillStyle = '#0002'; for (let y = 6; y < h; y += 170) g.fillRect(0, y, w, 6);
    for (const x of [50, 200, 350]) for (const y of [48]) { g.fillStyle = '#37505f'; g.fillRect(x, y, 112, 120); g.fillStyle = '#9fc2cf'; g.fillRect(x + 6, y + 6, 46, 108); g.fillRect(x + 60, y + 6, 46, 108); g.fillStyle = '#fff'; g.fillRect(x - 6, y + 120, 124, 8); }
    g.fillStyle = sg; g.fillRect(0, 214, w, 86); g.fillStyle = '#fff'; g.font = font(56); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(NAMES[i], w / 2, 262, w - 40);
    g.fillStyle = '#2a2f33'; g.fillRect(30, 324, 452, 188); g.fillStyle = '#d8b264'; g.fillRect(44, 338, 200, 174); g.fillStyle = '#8a9299'; for (let y = 338; y < 512; y += 12) g.fillRect(266, y, 200, 8);
    g.fillStyle = ['#c2410c', '#3f6212', '#fff'][i % 3]; for (let k = 0; k < 4; k++) g.fillRect(56 + k * 46, 420 + (k % 2) * 16, 34, 92);
  });
  const towerTex = canvasTex(256, 512, (g, w, h) => { g.fillStyle = '#b9c9d3'; g.fillRect(0, 0, w, h); for (let y = 10; y < h; y += 25) for (let x = 8; x < w; x += 31) { g.fillStyle = Math.random() < .15 ? '#e8d9a0' : ['#5d7f93', '#6e93a7', '#4f7085'][Math.random() * 3 | 0]; g.fillRect(x, y, 24, 17); } });

  /* Kenderaan */
  function carModel(kind, paint) {
    const g = new T.Group(), body = new T.MeshStandardMaterial({ color: col(paint), roughness: .35, metalness: .25 }), glass = new T.MeshStandardMaterial({ color: col('#1a2a33'), roughness: .12, metalness: .5 }), dark = new T.MeshStandardMaterial({ color: col('#22262a'), roughness: .9 }), steel = new T.MeshStandardMaterial({ color: col('#c9ced2'), roughness: .4, metalness: .6 });
    const head = new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2cc, emissiveIntensity: .3 }), tail = new T.MeshStandardMaterial({ color: col('#a01515'), emissive: 0xff1a10, emissiveIntensity: .25 });
    const add = (geo, m, x, y, z, rx = 0) => { const q = new T.Mesh(geo, m); q.position.set(x, y, z); q.rotation.x = rx; q.castShadow = true; g.add(q); return q; };
    // Siluet sisi: titik [z, y], diekstrud ikut lebar.
    const side = (pts, w, m, bev = .07) => { const s = new T.Shape(); pts.forEach((p, i) => i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1])); const e = new T.ExtrudeGeometry(s, { depth: w - bev * 2, bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelSegments: 2 }); e.translate(0, 0, -(w - bev * 2) / 2); e.rotateY(-Math.PI / 2); return add(e, m, 0, 0, 0); };
    const S = { sedan: { w: 1.72, l: 4.2, wb: 1.28, r: .31 }, van: { w: 1.8, l: 4.7, wb: 1.45, r: .33 }, pikap: { w: 1.9, l: 5.2, wb: 1.6, r: .41 }, lori: { w: 2.2, l: 6.6, wb: 2.1, r: .46 }, bas: { w: 2.5, l: 10.5, wb: 3.3, r: .5 }, motor: { w: .6, l: 1.9, wb: .65, r: .3 } }[kind];
    const h = S.l / 2, f = h, b = -h;
    if (kind === 'sedan') { side([[b, .42], [f, .42], [f, .72], [f - .25, .84], [f - 1.15, .95], [b + .85, .98], [b, .9]], S.w, body); side([[f - 1.3, .95], [f - 1.95, 1.4], [b + 1.25, 1.42], [b + .55, .97]], S.w - .2, glass); side([[f - 1.92, 1.38], [f - 2, 1.45], [b + 1.3, 1.47], [b + 1.15, 1.38]], S.w - .22, body, .04); }
    if (kind === 'van') { side([[b, .45], [f, .45], [f, .85], [f - .35, 1.05], [f - 1.05, 1.9], [b + .1, 1.95], [b, 1.8]], S.w, body); side([[f - .42, 1.1], [f - 1, 1.8], [f - 1.95, 1.8], [f - 1.95, 1.1]], S.w + .03, glass, .02); add(box(S.w - .3, .6, .05), glass, 0, 1.45, b - .04); }
    if (kind === 'pikap') { side([[b, .6], [f, .6], [f, 1.02], [f - .2, 1.12], [f - 1.3, 1.18], [b, 1.15]], S.w, body); side([[f - 1.35, 1.15], [f - 1.95, 1.72], [f - 3.2, 1.74], [f - 3.4, 1.15]], S.w - .16, glass); side([[f - 1.92, 1.7], [f - 3.2, 1.72], [f - 3.2, 1.8], [f - 2, 1.8]], S.w - .18, body, .04); add(box(S.w - .3, .12, 1.6), dark, 0, 1.2, b + .95); add(box(.08, .5, .08), dark, .7, 1.45, b + 1.7); add(box(.08, .5, .08), dark, -.7, 1.45, b + 1.7); add(box(1.5, .08, .08), dark, 0, 1.7, b + 1.7); }
    if (kind === 'lori') { side([[f - 1.7, .6], [f, .6], [f, 1.25], [f - .2, 2.2], [f - 1.7, 2.25]], S.w - .05, body); add(box(S.w - .3, .7, .06), glass, 0, 1.75, f - .03, -.2); add(box(S.w + .02, .5, .7), glass, 0, 1.75, f - .85); add(box(S.w - .5, .25, S.l - .6), dark, 0, .7, -.2); add(box(S.w + .1, 1.5, S.l - 2), steel, 0, 1.75, b + (S.l - 2) / 2); add(box(S.w + .14, .22, S.l - 2), body, 0, 1.2, b + (S.l - 2) / 2); }
    if (kind === 'bas') { side([[b, .5], [f, .5], [f, 1.2], [f - .3, 3], [b, 3]], S.w, body); add(box(S.w + .04, .95, S.l - 1.2), glass, 0, 2.15, -.2); add(box(S.w - .3, 1.2, .08), glass, 0, 2.05, f - .06, -.15); }
    if (kind === 'motor') { add(box(.22, .4, 1.1), body, 0, .7, 0); add(box(.3, .12, .6), dark, 0, .95, -.25); add(box(.42, .62, .28), new T.MeshStandardMaterial({ color: col('#d9d2c2') }), 0, 1.3, -.2, .15); add(new T.SphereGeometry(.17, 10, 8), new T.MeshStandardMaterial({ color: col('#e8b52a') }), 0, 1.78, -.12); add(box(.6, .06, .06), dark, 0, 1.1, .5); }
    const wheels = [], wg = cyl(S.r, S.r, kind === 'motor' ? .12 : .24, 16); wg.rotateZ(Math.PI / 2); const hub = cyl(S.r * .55, S.r * .55, kind === 'motor' ? .13 : .26, 8); hub.rotateZ(Math.PI / 2);
    for (const sx of kind === 'motor' ? [0] : [-1, 1]) for (const sz of [-1, 1]) { const p = new T.Group(), s = new T.Group(); s.add(new T.Mesh(wg, dark), new T.Mesh(hub, steel)); s.children[0].castShadow = true; p.add(s); p.position.set(sx * (S.w / 2 - .1), S.r, sz * S.wb); g.add(p); wheels.push({ pivot: p, spin: s, front: sz > 0 }); }
    const ly = { sedan: .72, van: .78, pikap: .95, lori: .95, bas: .9, motor: 1 }[kind];
    for (const s of kind === 'motor' ? [0] : [-1, 1]) { add(box(.34, .15, .06), head, s * (S.w / 2 - .28), ly, f + .06); add(box(.34, .17, .06), tail, s * (S.w / 2 - .26), ly + .04, b - .07); }
    if (kind !== 'motor') { const pl = add(box(.6, .16, .04), dark, 0, .55, b - .08); pl.castShadow = false; }
    g.userData = { wheels, head, tail, r: S.r, len: S.l, wid: S.w }; return g;
  }

  function create(canvas) {
    const R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    R.outputEncoding = T.sRGBEncoding; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.14; R.shadowMap.type = T.PCFSoftShadowMap;
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(60, 1, .3, 9000); scene.fog = new T.Fog(0xbfd6e6, 120, 1300); scene.add(cam);
    const hemi = new T.HemisphereLight(0xcfe6ff, 0x5b6b3d, .8), sun = new T.DirectionalLight(0xfff0d0, 2.4); scene.add(hemi, sun, sun.target);
    sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 1, far: 400 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .06;
    const lamp = new T.SpotLight(0xfff0cc, 0, 110, .5, .6, 1); scene.add(lamp, lamp.target);

    // Langit
    const skyU = { top: { value: new T.Color() }, hor: { value: new T.Color() }, sunD: { value: new T.Vector3(0, 1, 0) }, sunC: { value: new T.Color() }, cloud: { value: .3 }, cc: { value: new T.Color() }, haze: { value: 0 }, star: { value: 0 }, time: { value: 0 } };
    const sky = new T.Mesh(new T.SphereGeometry(7000, 32, 20), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, uniforms: skyU, vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 d;uniform vec3 top,hor,sunD,sunC,cc;uniform float cloud,star,time,haze;
      float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+7.;a*=.5;}return s;}
      void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(hor,top,pow(y,.48));float s=max(dot(v,sunD),0.);
      c+=sunC*(pow(s,900.)*3.+pow(s,24.)*.28+pow(s,5.)*.12);
      if(v.y>.01){vec2 p=v.xz/(v.y+.12)*1.5+time*.004;float q=fb(p),e=fb(p+sunD.xz*.12);float a=smoothstep(.72-cloud*.45,.98-cloud*.4,q)*smoothstep(.01,.16,v.y);vec3 k=cc*(1.05-.55*smoothstep(.45,.9,e))+sunC*pow(s,6.)*.25;c=mix(c,k,a*.92);
      if(star>0.){vec2 g=floor(v.xz/(v.y+.3)*260.);c+=vec3(step(.9975,h(g))*star*(1.-a));}}
      c=mix(c,hor,clamp(haze*1.25-y*.25,0.,1.));
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <encodings_fragment>
      }` })); sky.frustumCulled = false; sky.renderOrder = -2; scene.add(sky);

    // Laut dan Gunung Kinabalu
    const seaTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#2f86a0'; g.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { g.fillStyle = i % 3 ? '#4ba2b855' : '#1f6f8b66'; g.fillRect(Math.random() * w, Math.random() * h, 20 + Math.random() * 60, 2); } }, true); seaTex.repeat.set(260, 260);
    const sea = new T.Mesh(new T.PlaneGeometry(9000, 9000), new T.MeshStandardMaterial({ map: seaTex, roughness: .22, metalness: .15 })); sea.rotation.x = -Math.PI / 2; scene.add(sea);
    const KZ = 92 * 60, KX = C.roadX(KZ) + 2500; const kin = (() => {
      const n = 96, g = new T.PlaneGeometry(4200, 4200, n, n); g.rotateX(-Math.PI / 2); const p = g.attributes.position, K = [];
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x * 1.15, z * .82) / 2100, q = clamp(1 - r, 0, 1); const rid = 1 - Math.abs(C.fbm(x * .0032 + 4, z * .0032 + 9) * 2 - 1);
        let y = Math.pow(q, 1.7) * 620 + rid * 150 * smooth(q * 2.2) - 30; const top = smooth((y - 400) / 120); y += top * ((C.noise(x * .011, z * .011) - .35) * 230 - 40); p.setY(i, y);
        const rock = smooth((y - 330 + C.noise(x * .01, z * .01) * 90) / 90); tmpC.copy(col('#2c5a3c')).lerp(col('#466b43'), C.noise(x * .006, z * .006)).lerp(col(C.noise(x * .02, z * .02) > .5 ? '#8d9299' : '#737985'), rock); K.push(tmpC.r, tmpC.g, tmpC.b); }
      g.setAttribute('color', new T.Float32BufferAttribute(K, 3)); const f = g.toNonIndexed(); f.computeVertexNormals(); const m = new T.Mesh(f, new T.MeshLambertMaterial({ vertexColors: true, fog: false })); m.position.set(KX, 90, KZ); scene.add(m); return m; })();

    const M = {
      land: new T.MeshLambertMaterial({ vertexColors: true }), prop: new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide }),
      road: new T.MeshStandardMaterial({ map: roadTex(false), roughness: .92 }), solid: new T.MeshStandardMaterial({ map: roadTex(true), roughness: .92 }),
      rail: new T.MeshStandardMaterial({ color: col('#c3c9cc'), roughness: .45, metalness: .5, side: T.DoubleSide }), conc: new T.MeshLambertMaterial({ color: col('#918e86'), side: T.DoubleSide }), hole: new T.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }), water: new T.MeshStandardMaterial({ color: col('#8fa3ad'), roughness: .08, metalness: .3, transparent: true, opacity: 0, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }), patch: new T.MeshLambertMaterial({ color: col('#26292d'), polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
      river: new T.MeshStandardMaterial({ color: col('#7c6a48'), roughness: .25, metalness: .1 }), steel: new T.MeshLambertMaterial({ color: col('#8b9298') }), white: new T.MeshLambertMaterial({ color: col('#eef0ec') }), bay: new T.MeshBasicMaterial({ color: col('#ffcb1f'), polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
      shops: NAMES.map((_, i) => new T.MeshLambertMaterial({ map: shopTex(i) })), tower: new T.MeshLambertMaterial({ map: towerTex }), roof: new T.MeshLambertMaterial({ color: col('#8a4a36') })
    };
    const jag = (r, y, seed) => { const g = new T.CircleGeometry(r, 13); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let i = 1; i < p.count; i++) { const k = .84 + .3 * hash((i - 1) % 13, seed); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.translate(0, y, 0); return g; };
    const holeGeo = merge([[jag(1.16, 0, 3), '#8d8474'], [jag(.98, .006, 5), '#4a3d2e'], [jag(.76, .012, 8), '#15100c']]), waterGeo = jag(.86, .02, 5), patchGeo = new T.PlaneGeometry(1, 1); patchGeo.rotateX(-Math.PI / 2); const unit = box(1, 1, 1);

    const CH = 160, OFF = [-1500, -900, -560, -360, -250, -180, -130, -95, -70, -50, -36, -26, -18, -12, -8.4, -6.2, -3, 0, 3, 6.2, 8.4, 12, 18, 26, 36, 50, 70, 95, 130, 180, 250, 360, 560, 900, 1500];
    const GRASS = { bandar: ['#7fa650', '#8fb35a'], kampung: ['#6f9f45', '#8ab552'], hutan: ['#3f7038', '#558544'], tanahtinggi: ['#6f9f4c', '#8cb65c'], sawah: ['#9dbb4a', '#c0c95c'], sawit: ['#6b8f42', '#83a04d'] }, PAL = {}; for (const k in GRASS) PAL[k] = GRASS[k].map(col);
    const sand = col('#dcc896'), dirt = col('#a5805a'), far = col('#3d6b40'), pave = col('#827f78'), shoulder = col('#8d8168');
    const chunks = new Map();

    function strip(z0, z1, a, b, ya, yb, mat, dz = 5) { // jalur sepanjang jalan antara sisihan a dan b
      const P = [], U = [], I = []; const n = Math.round((z1 - z0) / dz);
      for (let i = 0; i <= n; i++) { const z = z0 + (z1 - z0) * i / n, k = 1 / Math.cos(C.roadHead(z)), x = C.roadX(z), y = C.roadY(z), v = C.roadS(z) / 12; P.push(x + a * k, y + ya, z, x + b * k, y + yb, z); U.push(1, v, 0, v); if (i < n) { const q = i * 2; I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return new T.Mesh(g, mat);
    }
    function place(m, d, z, y = 0, turn = 0) { const th = C.roadHead(z); m.position.set(C.roadX(z) + d / Math.cos(th), y, z); m.rotation.y = th + turn; return m; }

    function build(id) {
      const g = new T.Group(), z0 = id * CH, z1 = z0 + CH, own = []; g.userData.own = own; const keep = m => { own.push(m.geometry); g.add(m); return m; };
      const km = (z0 + CH / 2) / C.M_PER_KM, bi = C.biome(km), pr = C.profile(km);
      // Tanah
      const nz = 32, W = OFF.length, P = new Float32Array((nz + 1) * W * 3), K = new Float32Array((nz + 1) * W * 3), I = [];
      for (let i = 0; i <= nz; i++) { const z = z0 + i * CH / nz, k = 1 / Math.cos(C.roadHead(z)), x = C.roadX(z), tf = C.townFactor(z), kk = z / C.M_PER_KM, pal = PAL[C.biome(kk + (hash(i, id) - .5) * 2)], co = C.profile(kk).coast;
        for (let j = 0; j < W; j++) { const d = OFF[j], y = C.ground(d, z), q = (i * W + j), wx = x + d * k; P[q * 3] = wx; P[q * 3 + 1] = y; P[q * 3 + 2] = z; const a = Math.abs(d);
          tmpC.copy(pal[0]).lerp(pal[1], C.noise(wx * .03, z * .03)); if (a < 10) tmpC.lerp(shoulder, .75); else if (a < 30 && tf > .3) tmpC.lerp(pave, tf * .9); if (a > 120) tmpC.lerp(far, smooth((a - 120) / 300) * .8);
          if (co > .3 && d * C.SEA > 28) tmpC.lerp(sand, co * smooth((a - 28) / 14)); if (pr.side > .5 && d < -11 && d > -30) tmpC.lerp(dirt, .55);
          K[q * 3] = tmpC.r; K[q * 3 + 1] = tmpC.g; K[q * 3 + 2] = tmpC.b; if (i < nz && j < W - 1) I.push(q, q + W, q + 1, q + 1, q + W, q + W + 1); } }
      const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.BufferAttribute(P, 3)); lg.setAttribute('color', new T.BufferAttribute(K, 3)); lg.setIndex(I); lg.computeVertexNormals(); keep(new T.Mesh(lg, M.land)).receiveShadow = true;
      const rh = C.ROAD_HALF; keep(strip(z0, z1, rh, -rh, 0, 0, pr.curve > .5 ? M.solid : M.road, 4)).receiveShadow = true;
      keep(strip(z0, z1, rh + .9, rh, -.3, -.01, M.conc)); keep(strip(z0, z1, -rh, -rh - .9, -.01, -.3, M.conc));
      // Penghadang jalan dan jambatan
      for (const s of [1, -1]) { let from = null; for (let z = z0; z <= z1; z += 8) { const on = z < z1 && C.railAt(z + 4) && (s > 0 || C.bridgeAt(z + 4)); if (on && from === null) from = z; if (!on && from !== null) { const d = s * 5.95; keep(strip(from, z, d, d + .01, .85, .5, M.rail, 4)).castShadow = true; const n = Math.round((z - from) / 4), im = new T.InstancedMesh(unit, M.steel, n); for (let q = 0; q < n; q++) { const zz = from + q * 4; dummy.position.set(C.roadX(zz) + (d + s * .08) / Math.cos(C.roadHead(zz)), C.roadY(zz) + .35, zz); dummy.rotation.set(0, 0, 0); dummy.scale.set(.12, .95, .12); dummy.updateMatrix(); im.setMatrixAt(q, dummy.matrix); } im.frustumCulled = false; g.add(im); from = null; } } }
      for (const b of C.BRIDGES) if (b.z >= z0 && b.z < z1) {
        const w = new T.Mesh(new T.PlaneGeometry(900, b.half * 2 + 26), M.river); w.rotation.x = -Math.PI / 2; w.position.set(C.roadX(b.z), C.roadY(b.z) - 5.6, b.z); keep(w);
        keep(strip(b.z - b.half - 8, b.z + b.half + 8, 5.9, -5.9, -.35, -.35, M.conc)); keep(strip(b.z - b.half - 8, b.z + b.half + 8, 5.9, 5.91, -1.4, 0, M.conc)); keep(strip(b.z - b.half - 8, b.z + b.half + 8, -5.91, -5.9, 0, -1.4, M.conc));
        for (let q = -b.half + 8; q <= b.half - 8; q += 18) { const m = new T.Mesh(unit, M.conc); m.scale.set(9, 9, 1.6); place(m, 0, b.z + q, C.roadY(b.z) - 5.8); g.add(m); }
        board(g, own, b.z - b.half - 24, 1, [[b.name]], 4.6, 1.3, 512, 144); board(g, own, b.z + b.half + 24, -1, [[b.name]], 4.6, 1.3, 512, 144);
        if (b.km === 31) for (const s of [-1, 1]) { const zt = b.z, m = new T.Mesh(unit, M.white); m.scale.set(.5, 12, .5); place(m, 34, zt + s * 26, C.roadY(zt)); g.add(m); for (let q = 0; q < 13; q++) { const u = (q / 12) * s, y = C.roadY(zt) - 2 + u * u * 7.5, c = new T.Mesh(unit, M.steel); c.scale.set(.1, .1, 2.6); place(c, 34, zt + u * 26, y); c.rotation.x = -s * u * u * .55; g.add(c); const dk = new T.Mesh(unit, M.roof); dk.scale.set(1.6, .12, 2.3); place(dk, 34, zt + u * 26, C.roadY(zt) - 2.4); g.add(dk); } }
      }
      // Tumbuhan
      const put = (geo, list) => { if (!list.length) return; const im = new T.InstancedMesh(geo, M.prop, list.length); list.forEach(([d, z, s, r, lift = 0], i) => { const x = C.roadX(z) + d / Math.cos(C.roadHead(z)); dummy.position.set(x, C.ground(d, z) + lift, z); dummy.rotation.set(0, r, 0); dummy.scale.setScalar(s); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); }); im.castShadow = true; im.frustumCulled = false; im.userData.d = list; g.add(im); };
      const L = { pokok: [], rimba: [], pain: [], semak: [], kelapa: [], sawit: [], pisang: [], rumah: [], gerai: [], kubis: [] }; let rn = 0; const rnd = () => hash(id * 1.37 + (++rn) * .731, rn * 2.17);
      const free = (d, z) => { const a = Math.abs(d), tf = C.townFactor(z); if (C.route === 'pan' && d > 0 && z > C.VIEW_Z - 30 && z < C.VIEW_Z + 210) return d < 300 && C.ground(d, z) < C.roadY(z) - 16; return a > 9.5 + tf * 26 && !C.BRIDGES.some(b => Math.abs(z - b.z) < b.half + 16 && C.ground(d, z) < C.roadY(b.z) - 4) && !(C.profile(z / 60).coast > .3 && d * C.SEA > 40); };
      const spread = (type, n, d0, d1, s0, s1, bias = 1.7) => { for (let i = 0; i < n; i++) { const s = rnd() < .5 ? -1 : 1, d = s * lerp(d0, d1, Math.pow(rnd(), bias)), z = z0 + rnd() * CH; if (free(d, z)) L[type].push([d, z, lerp(s0, s1, rnd()), rnd() * 6.28]); } };
      if (bi === 'bandar') { spread('kelapa', 26, 10, 90, .8, 1.25); spread('pokok', 22, 14, 160, .6, 1); spread('semak', 24, 9, 60, .7, 1.4); spread('rumah', 5, 30, 90, .9, 1.1, 1); }
      if (bi === 'kampung') { spread('pokok', 44, 14, 220, .7, 1.25); spread('kelapa', 14, 11, 80, .8, 1.2); spread('pisang', 22, 9.5, 45, .8, 1.4); spread('semak', 34, 9, 80, .7, 1.5); spread('rumah', 4, 22, 70, .9, 1.1, 1); }
      if (bi === 'hutan') { spread('rimba', 120, 13, 300, .6, 1.15, 2); spread('pokok', 90, 11, 180, .7, 1.3, 2); spread('semak', 80, 9, 60, .8, 1.8); spread('pisang', 12, 9.5, 24, .9, 1.5); }
      if (bi === 'tanahtinggi') { spread('pain', 70, 11, 220, .7, 1.4); spread('semak', 30, 9, 70, .6, 1.2); spread('rumah', 5, 20, 100, .8, 1, 1); if (hash(id, 2) < .75) for (let r = 0; r < 6; r++) for (let q = 0; q < 34; q++) L.kubis.push([-(15 + r * 1.5) - 0, z0 + 20 + q * 2.4, 1.1, q]); if (hash(id, 6) < .6) for (let q = 0; q < 4; q++) L.gerai.push([10.5, z0 + 50 + q * 8, 1, -Math.PI / 2]); }
      if (bi === 'sawah') { spread('pokok', 30, 40, 240, .7, 1.2); spread('kelapa', 8, 12, 60, .8, 1.1); spread('rumah', 3, 24, 60, .9, 1, 1); spread('semak', 24, 9, 40, .5, 1); spread('pain', 14, 30, 160, .8, 1.2); }
      if (bi === 'sawit') { for (const s of [-1, 1]) for (let r = 0; r < 9; r++) for (let q = 0; q < 17; q++) { const d = s * (14 + r * 9.4), z = z0 + (q + (r % 2) * .5) * CH / 17; if (free(d, z) && C.townFactor(z) < .4) L.sawit.push([d, z, lerp(.85, 1.15, rnd()), rnd() * 6.28]); } spread('semak', 30, 9, 13, .5, 1); spread('pokok', 8, 30, 200, .8, 1.2); }
      for (const k of L.rumah) k[3] = k[0] > 0 ? -Math.PI / 2 : Math.PI / 2;
      L.pokok = L.pokok.filter(p => !L.rumah.some(h => Math.hypot(h[0] - p[0], h[1] - p[1]) < 8)); for (const k in L) put(GEO[k], L[k]);
      // Lubang
      const flat = (geo, mat, list) => { if (!list.length) return; const im = new T.InstancedMesh(geo, mat, list.length); list.forEach(([d, z, sx, sz, ry], i) => { dummy.position.set(C.roadX(z) + d / Math.cos(C.roadHead(z)), C.roadY(z) + .025, z); dummy.rotation.set(-Math.atan((C.roadY(z + 1) - C.roadY(z - 1)) / 2), ry, 0); dummy.scale.set(sx, 1, sz); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); }); im.frustumCulled = false; g.add(im); return im; };
      const ph = C.potholes(z0, z1).map(h => [h.d, h.z, h.r, h.r * 1.25, (hash(h.id, 2) - .5) * .8]); flat(holeGeo, M.hole, ph); flat(waterGeo, M.water, ph);
      const pt = []; for (let i = Math.floor(z0 / C.HOLE_CELL); i <= z1 / C.HOLE_CELL; i++) { const z = (i + .8) * C.HOLE_CELL; if (hash(i, 31) < .55 && z >= z0 && z < z1 && !C.bridgeAt(z) && C.townFactor(z) < .1) pt.push([lerp(-3.4, 3.4, hash(i, 33)), z, lerp(1, 2.6, hash(i, 35)), lerp(1.5, 5, hash(i, 37)), C.roadHead(z)]); } flat(patchGeo, M.patch, pt);
      for (let i = Math.floor(z0 / C.HOLE_CELL); i < z1 / C.HOLE_CELL; i++) { const c = C.holeCluster(i); if (!c || !c.bad || c.z < z0 || c.z >= z1 || hash(i, 41) > .4) continue; for (const dir of [1, -1]) { const z = c.z + 11 - dir * 52; if (C.townFactor(z) < .02 && !C.bridgeAt(z)) board(g, own, z, dir, [['AWAS'], ['JALAN ROSAK']], 2.9, 1.5, 256, 132, '#c2570c'); } }
      // Papan tanda jarak
      const sz = z0 + 80; if (id % 4 === 0 && C.townFactor(sz) < .1 && sz > 0 && sz < C.Z_END) for (const dir of [1, -1]) { const list = C.TOWNS.filter(t => (t.z - sz) * dir > 0).sort((a, b) => Math.abs(a.z - sz) - Math.abs(b.z - sz)); const show = list.slice(0, 2); if (list.length > 2) show.push(list[list.length - 1]); if (show.length) board(g, own, sz + dir * 20, dir, show.map(t => [t.name.split(',')[0], String(Math.round(Math.abs(t.z - sz) / 60))]), 5.2, 2.7); }
      const warn = (km, dir, lines) => { const z = km * 60; if (z >= z0 && z < z1) board(g, own, z, dir, lines, 3.4, 1.7, 256, 128, '#c2570c'); }, fz = C.ROUTES[C.route].fog; warn(fz[0] + 2, 1, [['KABUS TEBAL'], ['PASANG LAMPU']]); warn(fz[3] - 2, -1, [['KABUS TEBAL'], ['PASANG LAMPU']]);
      if (C.route === 'crocker') { warn(51, 1, [['CERUN CURAM'], ['GEAR RENDAH']]); warn(92, -1, [['CERUN CURAM'], ['GEAR RENDAH']]); warn(73, 1, [['CERUN CURAM'], ['GEAR RENDAH']]); warn(71, -1, [['CERUN CURAM'], ['GEAR RENDAH']]); }
      for (const t of C.TOWNS) if (t.z >= z0 && t.z < z1) townBuild(g, own, t);
      scene.add(g); return g;
    }
    // Papan di bahu kiri bagi pemandu arah dir
    function board(g, own, z, dir, lines, w, h, tw, th, bg) {
      const tex = signTex(lines, tw, th, bg), m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshLambertMaterial({ map: tex })); own.push(m.geometry, tex, m.material); const d = dir * (6.6 + w / 2), y = C.roadY(z);
      place(m, d, z, y + 2.2 + h / 2, dir > 0 ? Math.PI : 0); g.add(m); const back = new T.Mesh(unit, M.steel); back.scale.set(w, h, .06); place(back, d, z + dir * .05, y + 2.2 + h / 2); g.add(back);
      for (const s of [-1, 1]) { const p = new T.Mesh(unit, M.steel); p.scale.set(.14, 4 + h, .14); place(p, d + s * w * .32, z + dir * .12, y + .4 + h / 2); p.castShadow = true; g.add(p); }
    }
    function townBuild(g, own, t) {
      const y = C.roadY(t.z), big = t.id === 'kk' || t.id === 'tawau';
      for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { if (i === 4 && s > 0) continue; const z = t.z - 72 + i * 18, k = Math.floor(hash(i + s * 3, t.km) * 8), h = 7.4 + (hash(i, t.km + s) > .6 ? 2.6 : 0), m = new T.Mesh(unit, [M.white, M.white, M.roof, M.white, M.shops[k], M.shops[k]]); m.scale.set(15, h, 9.4); place(m, s * 23, z, C.roadY(z) + h / 2 - .4, s > 0 ? -Math.PI / 2 : Math.PI / 2); m.scale.set(15.6, h, 10); m.castShadow = m.receiveShadow = true; g.add(m);
        const aw = new T.Mesh(unit, M.roof); aw.scale.set(15.6, .16, 2.2); place(aw, s * 17.2, z, C.roadY(z) + 3.1, s > 0 ? -Math.PI / 2 : Math.PI / 2); aw.castShadow = true; g.add(aw); }
      if (big) for (let i = 0; i < 9; i++) { const h = 26 + hash(i, 9 + t.km) * 44, w = 15 + hash(i, 4) * 10, m = new T.Mesh(unit, [M.tower, M.tower, M.white, M.white, M.tower, M.tower]); m.scale.set(w, h, w); place(m, -C.SEA * (52 + (i % 3) * 32), t.z - 130 + i * 30, y + h / 2 - 2); g.add(m); }
      // Stesen minyak di kiri (arah Tawau)
      const roof = new T.Mesh(unit, M.white); roof.scale.set(10, .7, 13); place(roof, 17, t.z, y + 5.2); roof.castShadow = true; g.add(roof); const tr = new T.Mesh(unit, M.bay); tr.scale.set(10.1, .25, 13.1); place(tr, 17, t.z, y + 5.1); g.add(tr);
      for (const dz of [-4, 4]) { const p = new T.Mesh(unit, M.steel); p.scale.set(.4, 5, .4); place(p, 17, t.z + dz, y + 2.4); g.add(p); const q = new T.Mesh(unit, M.roof); q.scale.set(.9, 1.7, 1.2); place(q, 15.4, t.z + dz, y + .8); g.add(q); }
      const ot = signTex([['STESEN MINYAK']], 512, 96, '#1b6b3a'), om = new T.Mesh(new T.PlaneGeometry(9, 1.6), new T.MeshLambertMaterial({ map: ot })); own.push(om.geometry, ot, om.material); place(om, 11.9, t.z, y + 6.3, -Math.PI / 2); g.add(om);
      // Petak singgah
      for (const s of [-1, 1]) for (const [w, l, dd, dz] of [[.22, 90, 5.7, 0], [.22, 90, 9.3, 0], [3.6, .3, 7.5, -45], [3.6, .3, 7.5, 45], [3.6, .3, 7.5, 0]]) { const m = new T.Mesh(unit, M.bay); m.scale.set(w, .05, l); place(m, s * dd, t.z + dz, y + .02); g.add(m); }
      for (const s of [-1, 1]) { const m = new T.Mesh(unit, M.conc); m.scale.set(6, .24, 100); place(m, s * 8, t.z, y - .15); m.receiveShadow = true; g.add(m); }
      // Gerbang nama
      for (const dir of [1, -1]) { const z = t.z - dir * 98, gy = C.roadY(z), tex = signTex([['SELAMAT DATANG'], [t.name.toUpperCase()]], 1024, 224), m = new T.Mesh(new T.PlaneGeometry(13, 2.8), new T.MeshLambertMaterial({ map: tex })); own.push(m.geometry, tex, m.material); place(m, 0, z, gy + 7.4, dir > 0 ? Math.PI : 0); g.add(m); const b = new T.Mesh(unit, M.steel); b.scale.set(15, 2.9, .3); place(b, 0, z + dir * .2, gy + 7.4); b.castShadow = true; g.add(b); for (const s of [-1, 1]) { const p = new T.Mesh(unit, M.steel); p.scale.set(.5, 9, .5); place(p, s * 7.3, z + dir * .2, gy + 4.3); g.add(p); } }
    }
    function drop(id) { const g = chunks.get(id); scene.remove(g); g.userData.own.forEach(o => o.dispose()); g.traverse(o => { if (o.isInstancedMesh) o.dispose(); }); chunks.delete(id); }
    const clear = () => { for (const i of [...chunks.keys()]) drop(i); };
    let reach = 1100, budget = 1;
    function stream(z, dir, all) {
      const a = Math.floor((z - (dir > 0 ? 170 : reach)) / CH), b = Math.floor((z + (dir > 0 ? reach : 170)) / CH), want = []; for (let i = a; i <= b; i++) if (!chunks.has(i)) want.push(i);
      want.sort((p, q) => Math.abs((p + .5) * CH - z) - Math.abs((q + .5) * CH - z)); for (const i of all ? want : want.slice(0, budget)) chunks.set(i, build(i));
      for (const i of [...chunks.keys()]) if (i < a - 1 || i > b + 1) drop(i);
    }

    // Hujan
    const RN = 900, rp = new Float32Array(RN * 6), rv = new Float32Array(RN); for (let i = 0; i < RN; i++) { rp[i * 6] = rp[i * 6 + 3] = (Math.random() - .5) * 44; rp[i * 6 + 2] = rp[i * 6 + 5] = (Math.random() - .5) * 44; rv[i] = Math.random() * 20; }
    const rg = new T.BufferGeometry(); rg.setAttribute('position', new T.BufferAttribute(rp, 3)); const rainM = new T.LineBasicMaterial({ color: 0xd5e4ee, transparent: true, opacity: 0 }), rain = new T.LineSegments(rg, rainM); rain.frustumCulled = false; scene.add(rain);

    const cA = new T.Color(), cB = new T.Color(), hor = new T.Color(), sunDir = new T.Vector3();
    const SKY = [[0, '#050b1c', '#101d38', 0], [5.2, '#0c1838', '#3a3d5c', 0], [6.2, '#3f6fa8', '#f3b184', .75], [7.5, '#3a80c4', '#e8dcc2', 1], [10, '#2a76c8', '#c4deee', 1], [15, '#2b75c4', '#c9dfea', 1], [17.3, '#3e6ea6', '#f1c48a', .95], [18.4, '#3a3f78', '#ec7f52', .5], [19.4, '#101a3c', '#453a5a', 0], [24, '#050b1c', '#101d38', 0]];
    function atmosphere(hour, w, fogLocal, focus, dt) {
      let i = 0; while (i < SKY.length - 2 && hour > SKY[i + 1][0]) i++; const a = SKY[i], b = SKY[i + 1], t = clamp((hour - a[0]) / (b[0] - a[0]), 0, 1), day = lerp(a[3], b[3], t);
      const grey = w.cloud * .75; skyU.top.value.copy(cA.copy(col(a[1])).lerp(cB.copy(col(b[1])), t)).lerp(cB.copy(col('#74828e')).multiplyScalar(.1 + day * .9), grey * .8);
      hor.copy(col(a[2])).lerp(cB.copy(col(b[2])), t).lerp(cB.copy(col('#aab4ba')).multiplyScalar(.08 + day * .92), clamp(grey + fogLocal * .7, 0, 1) * .85); skyU.hor.value.copy(hor); scene.fog.color.copy(hor);
      const ang = (hour - 6) / 12 * Math.PI, up = Math.sin(ang); sunDir.set(-Math.cos(ang) * -.75, Math.max(up, .12), .45).normalize(); skyU.sunD.value.set(Math.cos(ang) * .75, up, .55).normalize(); sunDir.x = Math.cos(ang) * .75; sunDir.normalize();
      const low = 1 - smooth(up * 2.2); skyU.sunC.value.set(1, lerp(.93, .55, low), lerp(.78, .25, low)).multiplyScalar(day * (1 - w.cloud * .8)); sun.color.setRGB(1, lerp(.95, .66, low), lerp(.84, .4, low));
      sun.intensity = 2.15 * day * (1 - w.cloud * .72) * (1 - fogLocal * .6) + .12; hemi.intensity = .16 + day * (.85 - w.cloud * .2); hemi.color.copy(skyU.top.value).lerp(cA.setRGB(1, 1, 1), .55); hemi.groundColor.set(col('#6f7a4c')); skyU.cloud.value = .15 + w.cloud * .85; skyU.cc.value.setRGB(1, lerp(1, .8, low), lerp(1, .68, low)).multiplyScalar((.05 + day * .95) * (1 - w.cloud * .4)); skyU.star.value = 1 - smooth(day * 4); skyU.time.value += dt;
      const base = lerp(reach * .97, 420, w.rain * .7), vis = base * Math.pow(62 / base, fogLocal); scene.fog.far = vis; scene.fog.near = lerp(vis * .12, 1, fogLocal); skyU.haze.value = smooth(fogLocal * 1.3);
      const haze = clamp(.24 + w.cloud * .45 + fogLocal, 0, 1); kin.material.color.setScalar(1 - haze); kin.material.emissive.copy(hor).multiplyScalar(haze); kin.visible = C.route === 'pan' && Math.abs(focus.z - KZ) < 6200;
      const mist = clamp(w.rain * .4 + (w.wet || 0) * .6, 0, 1); M.water.opacity = clamp((w.wet || 0) * 1.6, 0, .9); M.road.roughness = M.solid.roughness = lerp(.92, .38, mist); M.road.color.setScalar(lerp(1, .62, mist)); M.solid.color.copy(M.road.color);
      sun.position.copy(focus).addScaledVector(sunDir, 180); sun.target.position.copy(focus); sky.position.copy(cam.position);
      sea.visible = C.coastal(focus.z); sea.position.set(focus.x, -.6, focus.z); seaTex.offset.set(focus.x / 34.6 + skyU.time.value * .01, -focus.z / 34.6);
      const night = 1 - smooth(day * 1.6); lamp.intensity = Math.max(night, fogLocal * .7) * 3.2; return { night, day };
    }
    function raining(amount, dt, v) { rain.visible = amount > .02; if (!rain.visible) return; rainM.opacity = amount * .5; rain.position.copy(cam.position); for (let i = 0; i < RN; i++) { rv[i] = (rv[i] + dt * 26) % 20; const y = 10 - rv[i]; rp[i * 6 + 1] = y; rp[i * 6 + 4] = y + .75; } rg.attributes.position.needsUpdate = true; }

    let q = 'auto', ratio = 1, W = 0, H = 0;
    function resize() { W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight; R.setPixelRatio(ratio); R.setSize(W, H, false); cam.aspect = W / H; cam.fov = W < H ? 74 : 58; cam.updateProjectionMatrix(); }
    function quality(k) { q = k; const lo = k === 'low'; ratio = Math.min(devicePixelRatio || 1, lo ? 1 : k === 'high' ? 2 : 1.5); reach = lo ? 620 : k === 'high' ? 1500 : 1100; if (R.shadowMap.enabled === lo) { R.shadowMap.enabled = sun.castShadow = !lo; scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => { m.needsUpdate = true; }); }); } resize(); }
    return { clear, T, R, scene, cam, lamp, M, GEO, stream, build, atmosphere, raining, resize, quality, setRatio(r) { ratio = r; resize(); }, get ratio() { return ratio; }, carModel, chunks, col, render() { R.render(scene, cam); } };
  }
  root.World = { create };
})(window);
