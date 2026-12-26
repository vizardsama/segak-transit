/* Jalan Raya Borneo: logik tulen (jalan, fizik, ekonomi). Tiada DOM, jadi boleh diuji dalam Node. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api; else root.Core = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

  // 1 km sebenar = 60 m dalam game. Ketinggian sebenar dibahagi 8.
  const M_PER_KM = 60, ALT = 8;
  // Jarak ialah anggaran jalan raya, bukan data ukur.
  const mkTowns = l => l.map(t => ({ ...t, z: t.km * M_PER_KM }));
  const PAN_TOWNS = mkTowns([
    { id: 'kk', name: 'Kota Kinabalu', km: 0, lon: 116.07, lat: 5.98 },
    { id: 'tamparuli', name: 'Tamparuli', km: 33, lon: 116.27, lat: 6.13 },
    { id: 'kundasang', name: 'Kundasang', km: 92, lon: 116.58, lat: 5.98 },
    { id: 'ranau', name: 'Ranau', km: 107, lon: 116.67, lat: 5.95 },
    { id: 'telupid', name: 'Telupid', km: 200, lon: 117.13, lat: 5.63 },
    { id: 'batu32', name: 'Batu 32, Sandakan', km: 290, lon: 117.75, lat: 5.72 },
    { id: 'kinabatangan', name: 'Kinabatangan', km: 320, lon: 117.85, lat: 5.50 },
    { id: 'lahaddatu', name: 'Lahad Datu', km: 403, lon: 118.33, lat: 5.03 },
    { id: 'kunak', name: 'Kunak', km: 465, lon: 118.25, lat: 4.68 },
    { id: 'tawau', name: 'Tawau', km: 550, lon: 117.89, lat: 4.25 }
  ]);
  const CROCKER_TOWNS = mkTowns([
    { id: 'kk', name: 'Kota Kinabalu', km: 0, lon: 116.07, lat: 5.98 }, { id: 'papar', name: 'Papar', km: 36, lon: 115.96, lat: 5.73 },
    { id: 'kimanis', name: 'Kimanis', km: 47, lon: 115.93, lat: 5.6 }, { id: 'keningau', name: 'Keningau', km: 100, lon: 116.16, lat: 5.34 }
  ]);
  let TOWNS = PAN_TOWNS;
  const town = id => TOWNS.find(t => t.id === id);
  const Z_MIN = -480; let KM_MAX = 550, Z_END = KM_MAX * M_PER_KM, Z_MAX = Z_END + 480;

  // km, altitud sebenar (m), bukit, lekuk jalan, cerun sisi, pantai
  const PAN_KEYS = [
    [-20, 15, 4, .12, 0, 1], [9, 15, 6, .15, 0, 1], [16, 25, 30, .25, 0, 0], [33, 30, 34, .3, 0, 0],
    [42, 140, 60, .75, .4, 0], [60, 700, 70, 1, 1, 0], [80, 1250, 70, 1, 1, 0], [92, 1500, 46, .55, .7, 0],
    [99, 1050, 60, .9, .8, 0], [107, 560, 40, .3, .1, 0], [122, 500, 55, .5, .2, 0], [150, 320, 60, .7, .4, 0],
    [200, 110, 40, .4, .1, 0], [245, 120, 44, .5, .1, 0], [290, 60, 20, .3, 0, 0], [320, 40, 16, .25, 0, 0],
    [360, 90, 34, .4, .1, 0], [403, 40, 20, .25, 0, 0], [440, 90, 38, .45, .2, 0], [465, 50, 26, .3, 0, 0],
    [510, 110, 40, .45, .2, 0], [536, 25, 14, .2, 0, 0], [545, 15, 5, .12, 0, 1], [580, 15, 4, .12, 0, 1]
  ];
  // Puncak jalan Kimanis-Keningau 1,371 m (Wikipedia); titik lain anggaran.
  const CROCKER_KEYS = [
    [-20, 15, 4, .12, 0, 1], [9, 15, 6, .15, 0, 1], [18, 20, 14, .25, 0, .5], [36, 15, 14, .2, 0, 0], [47, 20, 22, .3, 0, 0], [52, 60, 60, .8, .6, 0],
    [60, 560, 74, 1, 1, 0], [72, 1371, 70, 1.05, 1, 0], [78, 1180, 70, 1, 1, 0], [90, 430, 60, .85, .8, 0], [96, 300, 30, .35, .1, 0], [100, 290, 16, .2, 0, 0], [130, 290, 16, .2, 0, 0]
  ];
  let KEYS = PAN_KEYS, route = 'pan', SEA = 1;                         // SEA: +1 laut di kiri, -1 di kanan (arah pergi)
  function profile(km) {
    let i = 0; while (i < KEYS.length - 2 && km > KEYS[i + 1][0]) i++;
    const a = KEYS[i], b = KEYS[i + 1], q = clamp((km - a[0]) / (b[0] - a[0]), 0, 1), t = smooth(q);
    return { alt: lerp(a[1], b[1], lerp(q, t, .35)), amp: lerp(a[2], b[2], t), curve: lerp(a[3], b[3], t), side: lerp(a[4], b[4], t), coast: lerp(a[5], b[5], t) };
  }
  function biome(km) {
    if (route === 'crocker') return km < 8 ? 'bandar' : km < 51 ? 'kampung' : km < 92 ? 'hutan' : 'sawah';
    if (km < 11) return 'bandar';
    if (km < 45) return 'kampung';
    if (km < 84) return 'hutan';
    if (km < 100) return 'tanahtinggi';
    if (km < 124) return 'sawah';
    if (km < 255) return 'hutan';
    if (km < 540) return 'sawit';
    return 'bandar';
  }
  const REGION = { bandar: 'Pesisir', kampung: 'Kampung & sungai', hutan: 'Hutan hujan', tanahtinggi: 'Tanah tinggi', sawah: 'Lembah sawah', sawit: 'Ladang sawit' };
  const mkBridges = l => l.map(b => ({ ...b, z: b.km * M_PER_KM, half: b.km === 324 ? 46 : 26 }));
  const PAN_BRIDGES = mkBridges([{ km: 31, name: 'Sungai Tamparuli' }, { km: 141, name: 'Jambatan hutan' }, { km: 228, name: 'Jambatan lembah' }, { km: 324, name: 'Sungai Kinabatangan' }, { km: 430, name: 'Jambatan ladang' }]), CROCKER_BRIDGES = mkBridges([{ km: 41, name: 'Sungai Papar' }]);
  let BRIDGES = PAN_BRIDGES;
  const PAN_MARKS = [
    { id: 'pantai', km: 4, name: 'Pesisir Kota Kinabalu' }, { id: 'tamparuli', km: 31, name: 'Jambatan Tamparuli' },
    { id: 'aki', km: 72, name: 'Pemandangan Aki Nabalu' }, { id: 'sayur', km: 89, name: 'Gerai sayur Kundasang' },
    { id: 'sawah', km: 114, name: 'Lembah Ranau' }, { id: 'hutan', km: 170, name: 'Hutan hujan Telupid' },
    { id: 'sungai', km: 324, name: 'Sungai Kinabatangan' }, { id: 'sawit', km: 370, name: 'Lautan sawit' }, { id: 'tawau', km: 546, name: 'Pesisir Tawau' }
  ];
  const CROCKER_MARKS = [{ id: 'papar', km: 41, name: 'Sungai Papar' }, { id: 'crocker', km: 72, name: 'Puncak Banjaran Crocker' }, { id: 'keningau', km: 95, name: 'Lembah Keningau' }];
  let LANDMARKS = PAN_MARKS; const ALL_MARKS = [...PAN_MARKS, ...CROCKER_MARKS];

  /* Jalan ialah x = X(z). Kecerunan dX/dz terhad, jadi jalan tak pernah bersilang dan carian titik terdekat ialah O(1). */
  const DZ = 4, T0 = Z_MIN - 1600; let N, TX, TY, TM, TS;
  const ROUTES = {
    pan: { name: 'Lebuh raya ke Tawau', towns: PAN_TOWNS, keys: PAN_KEYS, bridges: PAN_BRIDGES, marks: PAN_MARKS, sea: 1, fog: [76, 86, 109, 120], slow: [45, 108], bad: [110, 440] },
    crocker: { name: 'Banjaran Crocker ke Keningau', towns: CROCKER_TOWNS, keys: CROCKER_KEYS, bridges: CROCKER_BRIDGES, marks: CROCKER_MARKS, sea: -1, fog: [54, 62, 84, 92], slow: [50, 93], bad: [52, 92] }
  };
  function use(id) {
    const r = ROUTES[id] || ROUTES.pan; route = ROUTES[id] ? id : 'pan'; TOWNS = r.towns; KEYS = r.keys; BRIDGES = r.bridges; LANDMARKS = r.marks; SEA = r.sea;
    KM_MAX = TOWNS[TOWNS.length - 1].km; Z_END = KM_MAX * M_PER_KM; Z_MAX = Z_END + 480;
    if (!r.t) r.t = build(); ({ N, TX, TY, TM, TS } = r.t);
  }
  const within = (id, fn) => { const old = route; use(id); try { return fn(); } finally { use(old); } };
  function build() {
    const N = Math.ceil((Z_MAX + 1600 - T0) / DZ) + 1, TX = new Float64Array(N), TY = new Float64Array(N), TM = new Float64Array(N), TS = new Float64Array(N);
    for (let i = 0; i < N; i++) {
      const z = T0 + i * DZ, p = profile(z / M_PER_KM);
      let near = 1e9; for (const t of TOWNS) near = Math.min(near, Math.abs(z - t.z));
      for (const b of BRIDGES) near = Math.min(near, Math.abs(z - b.z) + 40);
      const c = p.curve * lerp(.08, 1, smooth((near - 70) / 160));
      TM[i] = c * (Math.sin(z / 51) * .78 + Math.sin(z / 87 + 1.3) * .42 * p.curve + Math.sin(z / 190 + 4) * .22);
      TY[i] = p.alt / ALT + (1 - p.coast) * 1.6 * Math.sin(z / 95) * smooth((near - 60) / 160);
      if (i) { TX[i] = TX[i - 1] + (TM[i] + TM[i - 1]) / 2 * DZ; TS[i] = TS[i - 1] + Math.hypot(DZ, TX[i] - TX[i - 1]); }
    }
    return { N, TX, TY, TM, TS };
  }
  use('pan');
  const at = (T, z) => { const f = clamp((z - T0) / DZ, 0, N - 1.001), i = f | 0; return T[i] + (T[i + 1] - T[i]) * (f - i); };
  const roadX = z => at(TX, z), roadY = z => at(TY, z), roadM = z => at(TM, z), roadS = z => at(TS, z);
  const roadHead = z => Math.atan(roadM(z));                       // 0 = arah +z, positif = ke +x (kiri pemandu)
  const lateral = (x, z) => (x - roadX(z)) * Math.cos(roadHead(z)); // jarak serenjang dari garis tengah
  const curvature = z => { const m = roadM(z), k = (roadM(z + 6) - roadM(z - 6)) / 12; return k / Math.pow(1 + m * m, 1.5); };

  const hash = (x, z) => { const h = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return h - Math.floor(h); };
  function noise(x, z) { const X = Math.floor(x), Z = Math.floor(z), a = smooth(x - X), b = smooth(z - Z); return lerp(lerp(hash(X, Z), hash(X + 1, Z), a), lerp(hash(X, Z + 1), hash(X + 1, Z + 1), a), b); }
  const fbm = (x, z) => noise(x, z) * .55 + noise(x * 2.1 + 9, z * 2.1) * .29 + noise(x * 4.3, z * 4.3 + 5) * .16;

  const VIEW_Z = 62 * M_PER_KM; // tempat kereta berhenti dalam menu
  const ROAD_HALF = 5.2, LANE = 2.1;
  function townFactor(z) { let n = 1e9; for (const t of TOWNS) n = Math.min(n, Math.abs(z - t.z)); return 1 - smooth((n - 110) / 90); }
  function ground(d, z) {
    const a = Math.abs(d), y = roadY(z);
    if (a < ROAD_HALF + 1) return y - .22;
    const p = profile(z / M_PER_KM), tf = townFactor(z), x = roadX(z) + d;
    const t = smooth((a - 8 - tf * 26) / 85);
    let h = y - .22 + t * (fbm(x * .0085, z * .0085) - .33) * p.amp * 1.5;
    h -= p.side * Math.sign(d) * clamp(a - 8 - tf * 24, 0, 170) * .42 * (1 - tf * .5);   // kiri menurun, kanan mendaki
    if (p.coast > 0 && d * SEA > 0) h = lerp(h, y - .22 - clamp(a - 30, 0, 60) * .14, p.coast);
    for (const b of BRIDGES) { const q = Math.abs(z - b.z); if (q < b.half + 26) h = lerp(h, Math.min(h, y - 7.5), 1 - smooth((q - b.half + 4) / 26)); }
    return h;
  }
  const bridgeAt = z => BRIDGES.find(b => Math.abs(z - b.z) < b.half + 6);
  const railAt = z => { if (bridgeAt(z)) return true; return profile(z / M_PER_KM).side > .35 && townFactor(z) < .05; };
  const edgeLimit = (z, sign) => railAt(z) && (sign > 0 || bridgeAt(z)) ? 5.5 : 14;
  const speedLimit = z => { const k = z / M_PER_KM; for (const t of TOWNS) if (Math.abs(z - t.z) < 170) return 50; const q = ROUTES[route].slow; return k > q[0] && k < q[1] ? 60 : 90; };
  const coastal = z => { const k = z / M_PER_KM; return Math.max(profile(k - 14).coast, profile(k).coast, profile(k + 14).coast) > .02; };
  /* Kabus tanah tinggi, 0..1. Paling tebal pagi, petang dan waktu hujan; berkelompok supaya ada tempat jarak pandang terbuka sikit. */
  function fogAt(z, minutes, rain = 0) {
    const f = ROUTES[route].fog, k = z / M_PER_KM, band = smooth((k - f[0]) / (f[1] - f[0])) * (1 - smooth((k - f[2]) / (f[3] - f[2]))); if (band <= 0) return 0;
    const h = minutes / 60 % 24, time = Math.max(.62, 1 - smooth((h - 8.5) / 2.5), smooth((h - 15) / 2)), bank = lerp(.72, 1.08, noise(z / 210, 7 + Math.floor(minutes / 240)));
    return clamp(band * Math.max(time, rain * .95) * bank, 0, 1);
  }

  /* Lubang datang berkelompok pada tempat tetap, supaya pemain boleh hafal.
     Setiap kelompok ada satu laluan selamat selebar kereta, kadang-kadang di lorong bertentangan. */
  const HOLE_CELL = 42, SAFE = 1.25;
  function holeCluster(i) {
    const z = (i + .15 + hash(i, 3) * .3) * HOLE_CELL, km = z / M_PER_KM;
    if (km < 1 || km > KM_MAX - 1 || townFactor(z) > .02 || townFactor(z + 24) > .02 || bridgeAt(z) || bridgeAt(z + 24)) return null;
    const w = ROUTES[route].bad, bad = km > w[0] && km < w[1], q = hash(i, 7); if (q > (bad ? .85 : .58)) return null;
    const n = 1 + Math.floor(hash(i, 17) * (bad ? 8 : 4)), gap = lerp(-2.9, 2.9, hash(i, 19)), holes = [];
    for (let k = 0; k < n; k++) { const r = lerp(.4, 1.05, hash(i * 9 + k, 13)), d = lerp(-4.1, 4.1, hash(i * 9 + k, 11)); if (Math.abs(d - gap) > r + SAFE) holes.push({ id: i * 9 + k, z: z + hash(i * 9 + k, 23) * 22, d, r }); }
    return holes.length ? { i, z, gap, holes, bad: holes.length >= 4 } : null;
  }
  function potholes(z0, z1) {
    const out = []; for (let i = Math.floor(z0 / HOLE_CELL) - 1; i <= Math.floor(z1 / HOLE_CELL); i++) { const c = holeCluster(i); if (c) for (const h of c.holes) if (h.z >= z0 && h.z < z1) out.push(h); } return out;
  }
  // Hentakan ikut laju: bawah kira-kira 25 km/j hampir tak rosak.
  const holeHit = (v, r) => Math.max(0, Math.abs(v) - 6.5) * r;

  const VEHICLES = {
    sedan: { name: 'Sedan Kampung', price: 0, level: 1, acc: 4.6, vmax: 39, grip: .92, brake: 9, tank: 36, use: 8, cap: 1, tough: 1, off: .5, note: 'Lama tapi setia. Ringan dan jimat.' },
    van: { name: 'Van Barang', price: 900, level: 2, acc: 4.1, vmax: 36, grip: .84, brake: 8.4, tank: 52, use: 10, cap: 1.6, tough: 1.15, off: .5, note: 'Muatan 1.6 kali ganda.' },
    pikap: { name: 'Pikap 4x4', price: 2400, level: 4, acc: 5.4, vmax: 43, grip: .96, brake: 9.4, tank: 68, use: 11, cap: 1.8, tough: 1.6, off: .9, note: 'Tahan lasak, bahu jalan pun jalan.' },
    lori: { name: 'Lori 3 Tan', price: 4800, level: 6, acc: 3.5, vmax: 32, grip: .8, brake: 7.6, tank: 95, use: 15, cap: 3, tough: 1.9, off: .6, note: 'Perlahan, tapi upahnya paling besar.' }
  };
  const UPGRADES = {
    enjin: { name: 'Enjin', note: 'Pecutan dan kuasa mendaki', price: 220 }, tayar: { name: 'Tayar', note: 'Cengkaman, lebih-lebih lagi waktu hujan', price: 180 },
    brek: { name: 'Brek', note: 'Jarak berhenti lebih pendek', price: 160 }, tangki: { name: 'Tangki', note: 'Lebih jauh sebelum isi minyak', price: 140 }
  };
  const UP_MAX = 3, FUEL_PRICE = 2.05;
  function spec(id, ups) {
    const v = VEHICLES[id] || VEHICLES.sedan, u = ups || {};
    return { ...v, id, acc: v.acc * (1 + .12 * (u.enjin || 0)), vmax: v.vmax * (1 + .04 * (u.enjin || 0)), grip: v.grip * (1 + .06 * (u.tayar || 0)), wet: .74 + .06 * (u.tayar || 0), brake: v.brake * (1 + .1 * (u.brek || 0)), tank: Math.round(v.tank * (1 + .2 * (u.tangki || 0))) };
  }

  function createCar(z, dir) {
    const d = LANE * dir, th = roadHead(z);
    return { x: roadX(z) + d / Math.cos(th), z, h: th + (dir < 0 ? Math.PI : 0), v: 0, slip: 0, steer: 0, fuelUsed: 0, dist: 0, d, off: false, hit: 0 };
  }
  /* Satu langkah fizik. inp: {gas, brake, steer(+kiri)}; env: {wet 0..1, assist, load 0..1, fuel} */
  function step(c, inp, sp, env, dt) {
    c.steer += clamp(inp.steer - c.steer, -dt * 5, dt * 5);
    const d0 = lateral(c.x, c.z), th = roadHead(c.z), dir = Math.cos(c.h - th) >= 0 ? 1 : -1;
    c.off = Math.abs(d0) > ROAD_HALF + .3;
    const mu = sp.grip * lerp(1, sp.wet, env.wet) * (c.off ? .62 : 1);
    const slope = (roadY(c.z + 4) - roadY(c.z - 4)) / 8 * Math.cos(c.h);
    const loadK = 1 - .16 * (env.load || 0), gas = env.fuel > 0 ? inp.gas : 0;
    let a = gas * sp.acc * loadK * (1 - Math.pow(clamp(c.v / sp.vmax, 0, 1), 2)) - 9.8 * slope * .6;
    a -= Math.sign(c.v) * (.25 + .0009 * c.v * c.v);
    if (c.off) a -= Math.sign(c.v) * Math.max(0, Math.abs(c.v) - 26 * sp.off) * 1.1;
    if (inp.brake) a += c.v > .4 ? -sp.brake * lerp(1, .8, env.wet) * inp.brake : (c.v > -5 ? -2.6 : 0);
    const before = c.v; c.v += a * dt;
    if (!inp.gas && !inp.brake && Math.abs(c.v) < .5) c.v = 0;            // brek tangan automatik
    if (inp.brake && before > .4 && c.v < 0) c.v = 0;
    const v2 = Math.max(c.v * c.v, 1), kMax = Math.min(.15, .82 * mu * 9.8 / v2);
    let k = c.steer * kMax;
    if (env.assist && c.v > 3) {
      const err = wrap(th + (dir < 0 ? Math.PI : 0) - c.h), free = 1 - Math.abs(c.steer) * .75;
      const ahead = curvature(c.z + dir * c.v * .25) * dir;
      k = clamp(k + (ahead * .9 + err * .075) * free, -kMax, kMax);
    }
    c.h = wrap(c.h + c.v * k * dt);
    c.slip += (-c.v * c.v * k * .035 / mu - c.slip) * Math.min(1, dt * 5);  // gelincir sisi ringan
    const nx = c.x + (Math.sin(c.h) * c.v + Math.cos(c.h) * c.slip) * dt, nz = c.z + (Math.cos(c.h) * c.v - Math.sin(c.h) * c.slip) * dt;
    const moved = Math.hypot(nx - c.x, nz - c.z); c.x = nx; c.z = clamp(nz, Z_MIN, Z_MAX);
    if (c.z !== nz) c.v *= .5;
    c.hit = 0; let d = lateral(c.x, c.z); const lim = edgeLimit(c.z, Math.sign(d));
    if (Math.abs(d) > lim) {
      const th2 = roadHead(c.z), rel = wrap(c.h - th2), into = Math.abs(Math.sin(rel) * c.v);
      c.x = roadX(c.z) + Math.sign(d) * lim / Math.cos(th2); d = Math.sign(d) * lim;
      const face = Math.cos(rel) >= 0 ? th2 : th2 + Math.PI;
      if (Math.sin(rel) * c.v * Math.sign(d) > 0) c.h = wrap(c.h + wrap(face - c.h) * .55);
      c.v *= 1 - Math.min(.5, into * .035); c.hit = into;
    }
    c.d = d; c.dist += moved; c.lat = c.v * c.v * k; c.slope = slope;
    const km = moved / M_PER_KM;
    c.burn = km * sp.use / 100 * (1 + .25 * (env.load || 0) + Math.max(0, slope) * 3) * lerp(.7, 1.15, gas);
    return c;
  }

  const GOODS = {
    papar: [['Kelapa', .1], ['Kuih cincin', .5]], kimanis: [['Ikan segar', .7], ['Alat ganti', .2]], keningau: [['Beras', .1], ['Getah', .1], ['Sayur segar', .6]],
    kk: [['Barang runcit', .2], ['Bungkusan kurier', .3], ['Pelancong', .6]], tamparuli: [['Durian', .3], ['Tuhau', .4], ['Barang tamu', .3]],
    kundasang: [['Sayur segar', .6], ['Strawberi', .9], ['Bunga', .8]], ranau: [['Teh', .2], ['Beras bukit', .1], ['Buah-buahan', .5]],
    telupid: [['Madu lebah', .6], ['Alat ganti', .2]], batu32: [['Makanan laut', .7], ['Barang kilang', .2]],
    kinabatangan: [['Pelancong sungai', .6], ['Kraf tangan', .6]], lahaddatu: [['Ikan segar', .7], ['Peralatan ladang', .1]],
    kunak: [['Ikan masin', .2], ['Rumpai laut', .4]], tawau: [['Koko', .2], ['Udang segar', .8], ['Telur', 1]]
  };
  const levelOf = xp => 1 + Math.floor(Math.sqrt(Math.max(0, xp) / 90));
  const xpFor = lv => 90 * (lv - 1) * (lv - 1);
  function jobs(from, level, cap, rand) {
    const o = town(from), maxKm = 95 + level * 75, others = TOWNS.filter(t => t.id !== from).sort((a, b) => Math.abs(a.km - o.km) - Math.abs(b.km - o.km));
    const reach = others.filter((t, i) => i < 2 || Math.abs(t.km - o.km) <= maxKm), out = [];
    const pool = reach.slice();
    while (out.length < 3 && pool.length) {
      const t = pool.splice(Math.floor(rand() * pool.length), 1)[0], km = Math.abs(t.km - o.km), g = GOODS[from][Math.floor(rand() * GOODS[from].length)];
      const urgent = rand() < .3, len = Math.abs(roadS(t.z) - roadS(o.z));
      out.push({ route, from, to: t.id, goods: g[0], fragile: g[1], km, urgent, time: Math.round(len / (urgent ? 16 : 12.5) + 30), pay: Math.round((22 + km * 1.05) * (1 + g[1] * .35) * (urgent ? 1.35 : 1) * cap) });
    }
    return out.sort((a, b) => a.km - b.km);
  }
  // Di Kota Kinabalu ada kerja untuk kedua-dua laluan.
  const jobsAt = (from, level, cap, rand) => from !== 'kk' ? jobs(from, level, cap, rand) : ['pan', 'crocker'].flatMap(r => within(r, () => jobs(from, level, cap, rand).slice(0, 2)));
  function settle(job, left, cargo) {
    const late = left < 0 ? clamp(1 + left / job.time, .4, 1) : 1, bonus = left > 0 ? Math.round(job.pay * .2 * clamp(left / job.time * 2, 0, 1)) : 0;
    const base = Math.round(job.pay * late * lerp(.3, 1, cargo / 100));
    return { base, bonus, total: base + bonus, xp: Math.round(20 + job.km * .8 + (cargo > 95 ? 20 : 0)), stars: left < 0 || cargo < 60 ? 1 : cargo < 90 ? 2 : 3 };
  }

  const KEY = 'jalan-raya-borneo-v1';
  function normalize(r) {
    r = r && typeof r === 'object' ? r : {};
    const num = (v, d, a, b) => typeof v === 'number' && Number.isFinite(v) ? clamp(v, a, b) : d;
    const owned = (Array.isArray(r.owned) ? r.owned : []).filter(v => VEHICLES[v]); if (!owned.includes('sedan')) owned.unshift('sedan');
    const ups = {}; for (const v of owned) { ups[v] = {}; for (const u in UPGRADES) ups[v][u] = Math.round(num(r.ups?.[v]?.[u], 0, 0, UP_MAX)); }
    const car = owned.includes(r.car) ? r.car : 'sedan';
    const rt = ROUTES[r.route] ? r.route : 'pan', zMax = within(rt, () => Z_MAX);
    const j = r.job, town = id => ROUTES[rt].towns.find(t => t.id === id), ok = j && town(j.to) && town(j.from) && [j.pay, j.time, j.km, j.fragile, j.left, j.cargo].every(Number.isFinite);
    return {
      money: num(r.money, 120, 0, 1e9), xp: num(r.xp, 0, 0, 1e9), car, owned, ups, fuel: num(r.fuel, spec(car, ups[car]).tank, 0, spec(car, ups[car]).tank), cond: num(r.cond, 100, 0, 100),
      route: rt, z: num(r.z, 0, Z_MIN, zMax), dir: r.dir === -1 ? -1 : 1, minutes: num(r.minutes, 405, 0, 1e9), km: num(r.km, 0, 0, 1e9), done: num(r.done, 0, 0, 1e9), played: r.played === true,
      seen: (Array.isArray(r.seen) ? r.seen : []).filter(i => ALL_MARKS.some(l => l.id === i)), job: ok ? { ...j, route: rt, goods: String(j.goods).slice(0, 40), urgent: !!j.urgent } : null,
      set: { sound: r.set?.sound !== false, assist: r.set?.assist !== false, quality: ['low', 'auto', 'high'].includes(r.set?.quality) ? r.set.quality : 'auto', cam: r.set?.cam === 1 ? 1 : 0 }
    };
  }
  return { clamp, lerp, smooth, wrap, hash, noise, fbm, M_PER_KM, ALT, ROUTES, use, within, get route() { return route; }, get SEA() { return SEA; }, get TOWNS() { return TOWNS; }, get KM_MAX() { return KM_MAX; }, get Z_END() { return Z_END; }, get Z_MAX() { return Z_MAX; }, get BRIDGES() { return BRIDGES; }, get LANDMARKS() { return LANDMARKS; }, ALL_MARKS, town, Z_MIN, fogAt, coastal, jobsAt, profile, biome, REGION, roadX, roadY, roadM, roadS, roadHead, lateral, curvature, ROAD_HALF, LANE, VIEW_Z, townFactor, ground, bridgeAt, railAt, edgeLimit, speedLimit, HOLE_CELL, SAFE, holeCluster, potholes, holeHit, VEHICLES, UPGRADES, UP_MAX, FUEL_PRICE, spec, createCar, step, jobs, settle, levelOf, xpFor, KEY, normalize };
});
