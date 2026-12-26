/* Jalan Raya Borneo: gelung permainan, trafik, UI dan bunyi. */
(function () {
  'use strict';
  const C = Core, $ = id => document.getElementById(id), { clamp, lerp, smooth, wrap } = C;
  let S; try { S = C.normalize(JSON.parse(localStorage.getItem(C.KEY) || 'null')); } catch (_) { S = C.normalize(null); }
  let W; try { W = World.create($('view')); } catch (e) { $('prof').textContent = 'Peranti ini tak menyokong WebGL, jadi pemandangan 3D tak dapat dibuka.'; $('play').disabled = true; console.error(e); return; }
  const T = W.T, PAINT = { sedan: '#b3261e', van: '#e8ecee', pikap: '#1f5fa8', lori: '#e0a312' };
  const inp = { left: 0, right: 0, gas: 0, brake: 0 };
  let inWorld = false, fog = 0, inFog = false, mode = 'menu', car, sp, model, camH = 0, camP = new T.Vector3(), shake = 0, t = 0, saveT = 0, offers = {}, toastT = 0, fines = {}, holeT = {}, hornT = 0, stranded = 0, reverseCue = false;
  const env = { wet: 0, assist: true, load: 0, fuel: 1 }, wx = { cloud: .15, rain: 0, wet: 0, target: { cloud: .15, rain: 0 }, next: 60, name: 'Cerah' };
  const ups = () => S.ups[S.car], rm = n => 'RM ' + Math.round(n).toLocaleString('ms-MY');
  const save = () => { if (inWorld) { S.z = car.z; S.dir = Math.cos(car.h) >= 0 ? 1 : -1; } try { localStorage.setItem(C.KEY, JSON.stringify(S)); } catch (_) { } };
  const text = (id, v) => { const e = $(id); if (e.textContent !== v) e.textContent = v; };
  function toast(a, b = '', s = 2.8) { const e = $('toast'); e.textContent = a; if (b) { const q = document.createElement('small'); q.textContent = b; e.append(q); } e.style.opacity = 1; toastT = s; }

  function useCar() { sp = C.spec(S.car, ups()); S.fuel = Math.min(S.fuel, sp.tank); if (model) W.scene.remove(model); model = W.carModel(S.car, PAINT[S.car]); W.scene.add(model); }
  function setRoute(id) { if (C.route !== id) { W.clear(); C.use(id); } }
  function placeCar(z, dir) { car = C.createCar(clamp(z, C.Z_MIN + 5, C.Z_MAX - 5), dir); camH = car.h; pose(0); snapCam(); }

  /* Trafik */
  const traffic = [], KINDS = ['sedan', 'sedan', 'pikap', 'van', 'lori', 'bas', 'motor', 'sedan', 'lori', 'pikap', 'motor', 'van'], COLORS = ['#dfe3e6', '#2b2f36', '#7d8790', '#8c1f24', '#1d4e89', '#d8c9a3', '#3e6b4f', '#c96a1b'];
  KINDS.forEach((k, i) => { const m = W.carModel(k, k === 'bas' ? '#1f7a5a' : COLORS[i * 3 % 8]); m.visible = false; W.scene.add(m); traffic.push({ m, k, on: false, z: 0, dir: 1, v: 0, want: 0, d: 0, len: m.userData.len, wid: m.userData.wid, passed: false }); });
  function spawn(a, first) {
    const me = Math.cos(car.h) >= 0 ? 1 : -1; a.dir = Math.random() < .62 ? -me : me; const ahead = a.dir === -me || Math.random() < .75 ? 1 : -1;
    a.z = car.z + me * ahead * (first ? 90 + Math.random() * 600 : (ahead > 0 ? 480 + Math.random() * 260 : 150 + Math.random() * 60));
    if (a.z < C.Z_MIN || a.z > C.Z_MAX || traffic.some(b => b !== a && b.on && b.dir === a.dir && Math.abs(b.z - a.z) < 28)) return;
    a.want = { sedan: 21, pikap: 22, van: 19, lori: 13.5, bas: 17, motor: 16 }[a.k] * (.85 + Math.random() * .3); a.v = a.want * .8; a.d = a.dir * (a.k === 'motor' ? 3.2 : C.LANE); a.on = true; a.passed = false; a.spin = 0; a.m.visible = true;
  }
  function moveTraffic(dt) {
    const me = Math.cos(car.h) >= 0 ? 1 : -1;
    for (const a of traffic) {
      if (!a.on) { if (Math.random() < dt * .6) spawn(a); continue; }
      const kv = Math.abs(C.curvature(a.z + a.dir * a.v)) + 1e-4; let want = Math.min(a.want, C.speedLimit(a.z) / 3.6 * 1.05 * (1 - fog * .35), Math.sqrt(3.4 / kv));
      for (const b of traffic) if (b !== a && b.on && b.dir === a.dir) { const g = (b.z - a.z) * a.dir - (a.len + b.len) / 2; if (g > -2 && g < 6 + a.v * 1.3) want = Math.min(want, Math.max(0, b.v * (g < 4 ? .4 : .95))); }
      if (Math.abs(car.d - a.d) < 2.2) { const g = (car.z - a.z) * a.dir - a.len / 2 - 2.2; if (g > -1 && g < 7 + a.v * 1.5) { want = Math.min(want, Math.max(0, me === a.dir ? car.v * .95 : 0) * (g < 4 ? .3 : 1)); if (want < 3 && Math.random() < dt * .25) honk(.5, 330); } }
      if (cow.on && Math.abs(cow.d) < 6) { const g = (cow.z - a.z) * a.dir; if (g > 0 && g < 40) want = Math.min(want, Math.max(0, (g - 9) * .7)); }
      a.v += clamp(want - a.v, -7 * dt, 2.2 * dt); a.z += a.dir * a.v * dt * Math.cos(C.roadHead(a.z));
      const gap = (a.z - car.z) * me; if (gap > 860 || gap < -240 || a.z < C.Z_MIN || a.z > C.Z_MAX) { a.on = false; a.m.visible = false; continue; }
      const th = C.roadHead(a.z), y = C.roadY(a.z), u = a.m.userData; a.m.position.set(C.roadX(a.z) + a.d / Math.cos(th), y, a.z); a.m.rotation.set(-Math.atan((C.roadY(a.z + 3) - C.roadY(a.z - 3)) / 6 * Math.cos(th)) * a.dir, th + (a.dir < 0 ? Math.PI : 0), 0, 'YXZ'); for (const w of u.wheels) w.spin.rotation.x += a.v * dt / u.r;
      const lit = lights.night > .4 || fog > .3; u.head.emissiveIntensity = lit ? 3 + fog * 5 : .3; u.tail.emissiveIntensity = want < a.v - 1 ? 2.4 + fog * 4 : lit ? 1 + fog * 4 : .25;
      // Pelanggaran dalam ruang jalan
      const ds = (a.z - car.z) / Math.cos(th), dd = a.d - car.d;
      if (Math.abs(ds) < (a.len + W2.len) / 2 - .2 && Math.abs(dd) < (a.wid + W2.wid) / 2 - .15) {
        const rel = Math.abs(car.v - a.v * a.dir * me); if (rel > 1.5) { crash(rel * (a.k === 'lori' || a.k === 'bas' ? 1.3 : a.k === 'motor' ? .5 : 1), 'Berlanggar dengan ' + { lori: 'lori', bas: 'bas', motor: 'motosikal' }[a.k] || 'kereta'); }
        const front = ds * me > 0; car.v = front ? Math.min(car.v * .35, a.dir === me ? a.v * .6 : 0) : car.v + 2; a.v *= front ? .9 : .3; car.z -= me * (front ? 1 : -1) * .5; a.passed = true;
      }
      if (!a.passed && gap < -(a.len / 2 + 2) && a.dir === me && car.v > a.v + 1) { a.passed = true; if (Math.abs(dd) < 4 && !car.off) { S.xp += 3; if (Math.random() < .35) toast('Potong kemas', '+3 XP', 1.4); } }
    }
  }
  /* Kerbau melintas */
  const cow = { on: false, z: 0, d: 0, s: 1, next: 700 }; const cowM = new T.InstancedMesh(W.GEO.kerbau, W.M.prop, 3); cowM.castShadow = true; cowM.frustumCulled = false; cowM.visible = false; W.scene.add(cowM); const O = new T.Object3D();
  function moveCow(dt) {
    const me = Math.cos(car.h) >= 0 ? 1 : -1;
    if (!cow.on) { cow.next -= Math.abs(car.v) * dt; const z = car.z + me * 190, b = C.biome(z / 60); if (cow.next < 0 && ['kampung', 'sawah', 'sawit'].includes(b) && C.townFactor(z) < .05 && !C.bridgeAt(z) && z > 0 && z < C.Z_END) { Object.assign(cow, { on: true, z, s: Math.random() < .5 ? 1 : -1, next: 1100 + Math.random() * 1300, warned: false }); cow.d = -cow.s * 11; cowM.visible = true; toast('Kerbau di hadapan', 'Perlahan atau hon', 2.2); } return; }
    const near = Math.abs(cow.z - car.z); if (near < 130) cow.d += cow.s * dt * (hornT > 0 && near < 70 ? 4.5 : 1.25);
    for (let i = 0; i < 3; i++) { const z = cow.z + i * 2.7, d = cow.d - cow.s * i * 1.8, th = C.roadHead(z); O.position.set(C.roadX(z) + d / Math.cos(th), Math.max(C.ground(d, z), Math.abs(d) < 6 ? C.roadY(z) : -99) + Math.abs(Math.sin(t * 5 + i)) * .05, z); O.rotation.set(0, th + cow.s * Math.PI / 2, 0); O.scale.setScalar(i === 2 ? .7 : 1); O.updateMatrix(); cowM.setMatrixAt(i, O.matrix); if (Math.abs(z - car.z) < 2.6 && Math.abs(d - car.d) < 1.9 && Math.abs(car.v) > 1.5) { crash(Math.abs(car.v) * .8, 'Terlanggar kerbau'); car.v *= .2; cow.d += cow.s * 5; } }
    cowM.instanceMatrix.needsUpdate = true; if (Math.abs(cow.d) > 17 || (cow.z - car.z) * me < -60) { cow.on = false; cowM.visible = false; }
  }
  const W2 = { len: 4, wid: 1.7 };
  let crashCd = 0; function crash(force, why) { if (crashCd > 0) return; crashCd = .8; const dmg = clamp(force * 1.25 / sp.tough, 1, 45); S.cond = Math.max(0, S.cond - dmg); if (S.job) S.job.cargo = Math.max(0, S.job.cargo - dmg * (.35 + S.job.fragile * .6)); shake = Math.min(1, force * .06); thud(force); toast(why, `Keadaan −${Math.round(dmg)}%`, 2); }

  /* Bunyi: disintesis, tiada fail audio */
  let A = null;
  function audio() { if (A || !S.set.sound) return; try { const c = new (window.AudioContext || window.webkitAudioContext)(), out = c.createGain(); out.gain.value = .5; out.connect(c.destination); const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 400; const eg = c.createGain(); eg.gain.value = 0; f.connect(eg).connect(out); const o1 = c.createOscillator(), o2 = c.createOscillator(); o1.type = 'sawtooth'; o2.type = 'square'; const g2 = c.createGain(); g2.gain.value = .35; o1.connect(f); o2.connect(g2).connect(f); o1.start(); o2.start(); const len = c.sampleRate * 2, b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; const noise = (type, fr) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; const q = c.createBiquadFilter(); q.type = type; q.frequency.value = fr; const g = c.createGain(); g.gain.value = 0; s.connect(q).connect(g).connect(out); s.start(); return { g, q }; }; A = { c, out, o1, o2, f, eg, b, wind: noise('bandpass', 500), rain: noise('highpass', 2600), skid: noise('bandpass', 1500) }; } catch (_) { A = null; } }
  const ramp = (p, v) => p.setTargetAtTime(v, A.c.currentTime, .06);
  function engine() { if (!A) return; const on = mode === 'drive' && S.set.sound; ramp(A.out.gain, on ? .5 : 0); if (!on) return; const v = Math.abs(car.v), gears = [0, 7, 14, 22, 31, 60]; let g = 0; while (v > gears[g + 1]) g++; const r = .3 + .7 * (v - gears[g] * .55) / (gears[g + 1] - gears[g] * .55), base = S.car === 'lori' ? 34 : 48; ramp(A.o1.frequency, base + r * 82); ramp(A.o2.frequency, (base + r * 82) / 2); ramp(A.f.frequency, 260 + r * 500 + inp.gas * 700); ramp(A.eg.gain, .07 + r * .05 + inp.gas * .06); ramp(A.wind.g.gain, v * v * .00016); ramp(A.rain.g.gain, wx.rain * .11); ramp(A.skid.g.gain, clamp((Math.abs(car.slip) - .75) * .12, 0, .12) + (car.off && v > 3 ? .07 : 0)); }
  function honk(vol = 1, f = 390) { if (!A || !S.set.sound) return; const n = A.c.currentTime, g = A.c.createGain(); g.gain.setValueAtTime(.12 * vol, n); g.gain.setTargetAtTime(0, n + .3, .04); g.connect(A.out); for (const k of [1, 1.26]) { const o = A.c.createOscillator(); o.type = 'square'; o.frequency.value = f * k; o.connect(g); o.start(n); o.stop(n + .6); } }
  function thud(p) { if (!A || !S.set.sound) return; const n = A.c.currentTime, s = A.c.createBufferSource(), f = A.c.createBiquadFilter(), g = A.c.createGain(); s.buffer = A.b; f.type = 'lowpass'; f.frequency.value = 260 + p * 40; g.gain.setValueAtTime(clamp(p * .09, .15, 1), n); g.gain.exponentialRampToValueAtTime(.001, n + .35); s.connect(f).connect(g).connect(A.out); s.start(n, Math.random()); s.stop(n + .4); }
  function chime() { if (!A || !S.set.sound) return; [523, 659, 784].forEach((f, i) => { const n = A.c.currentTime + i * .1, o = A.c.createOscillator(), g = A.c.createGain(); o.frequency.value = f; o.type = 'triangle'; g.gain.setValueAtTime(.18, n); g.gain.exponentialRampToValueAtTime(.001, n + .4); o.connect(g).connect(A.out); o.start(n); o.stop(n + .45); }); }

  /* Cuaca dan masa */
  let lights = { night: 0, day: 1 };
  function weather(dt) {
    wx.next -= dt; if (wx.next < 0) { const r = Math.random(), k = r < .45 ? ['Cerah', .15, 0] : r < .72 ? ['Berawan', .6, 0] : r < .9 ? ['Hujan', .85, .6] : ['Hujan lebat', 1, 1]; if (k[0] !== wx.name && k[2] && mode === 'drive') toast(k[0], 'Jalan licin, jaga jarak'); wx.name = k[0]; wx.target = { cloud: k[1], rain: k[2] }; wx.next = 70 + Math.random() * 90; }
    wx.cloud += (wx.target.cloud - wx.cloud) * dt * .12; wx.rain += (wx.target.rain - wx.rain) * dt * .14; wx.wet = clamp(wx.wet + (wx.rain > .1 ? dt * .06 : -dt * .015), 0, 1);
    const h = mode === 'menu' ? 8 : S.minutes / 60 % 24;
    const want = mode === 'menu' ? 0 : C.fogAt(car.z, S.minutes, wx.rain); fog += (want - fog) * Math.min(1, dt * .8); if (mode === 'drive') { if (fog > .5 && !inFog) { inFog = true; toast('Kabus tebal', 'Perlahan, lampu dah dipasang', 3); } if (fog < .25) inFog = false; }
    lights = W.atmosphere(h, wx, fog, model.position, dt); W.raining(wx.rain, dt, car.v);
  }

  function pose(dt) {
    const th = C.roadHead(car.z), onRoad = Math.abs(car.d) < C.ROAD_HALF + 1.4, y = onRoad ? C.roadY(car.z) : Math.max(C.ground(car.d, car.z) + .05, C.roadY(car.z) - 3), dir = Math.cos(car.h - th);
    model.position.x = car.x; model.position.z = car.z; model.position.y = dt ? lerp(model.position.y, y, Math.min(1, dt * 14)) : y;
    const pitch = -Math.atan((C.roadY(car.z + 2.5) - C.roadY(car.z - 2.5)) / 5 * Math.cos(car.h)) + clamp((inp.brake ? .02 : 0) * car.v / 10 - inp.gas * .008, -.02, .035), roll = clamp(-(car.lat || 0) * .006, -.05, .05) + (car.off ? Math.sin(t * 21) * .008 * Math.min(1, Math.abs(car.v) / 8) : 0);
    model.rotation.set(pitch, car.h, roll, 'YXZ'); const u = model.userData; for (const w of u.wheels) { w.spin.rotation.x += car.v * dt / u.r; if (w.front) w.pivot.rotation.y = car.steer * .42 * (1 - clamp(Math.abs(car.v) / 60, 0, .6)); }
    u.head.emissiveIntensity = lights.night > .3 || fog > .3 ? 3.5 : .4; u.tail.emissiveIntensity = inp.brake ? 3.2 : lights.night > .3 || fog > .3 ? 1.1 : .25;
    const fx = Math.sin(car.h), fz = Math.cos(car.h); W.lamp.position.set(car.x + fx * 2, model.position.y + 1, car.z + fz * 2); W.lamp.target.position.set(car.x + fx * 30, model.position.y - .8 - Math.sin(pitch) * 30, car.z + fz * 30);
  }
  function snapCam() { camH = car.h; camera(1); }
  function camera(dt) {
    const c = W.cam, v = Math.abs(car.v), big = S.car === 'lori' ? 1.35 : 1; camH = wrap(camH + wrap(car.h - camH) * Math.min(1, dt * 4.2)); const y = model.position.y; shake = Math.max(0, shake - dt * 2); const sx = (Math.random() - .5) * shake * .5;
    model.visible = S.set.cam === 0 || mode === 'menu';
    if (S.set.cam === 1) { const h = S.car === 'lori' ? 2 : 1.35; c.position.set(car.x + Math.sin(car.h) * .9 + sx, y + h + Math.abs(sx) * .3, car.z + Math.cos(car.h) * .9); O.position.set(car.x + Math.sin(car.h) * 30, y + h - .9 + car.slope * 30, car.z + Math.cos(car.h) * 30); }
    else { const back = (8 + v * .05) * big, up = 3.3 * big; const x = car.x - Math.sin(camH) * back, z = car.z - Math.cos(camH) * back; const gy = Math.max(C.roadY(z), C.ground(C.lateral(x, z), z)); camP.set(x + sx, Math.max(y + up, gy + 1.5), z); c.position.lerp(camP, dt >= 1 ? 1 : Math.min(1, dt * 16)); O.position.set(car.x + Math.sin(car.h) * 9, y + .35 + (car.slope || 0) * 9, car.z + Math.cos(car.h) * 9); }
    c.lookAt(O.position);
  }
  function menuCam(dt) { // kereta berhenti di tepi jalan, Gunung Kinabalu di belakang
    const c = W.cam, a = Math.sin(t * .06) * .05, y = model.position.y, wide = W.cam.aspect > 1; const h = (wide ? 1.22 : .95) + a; // arah tetap: gunung di sebelah kanan bingkai
    c.position.set(car.x - Math.sin(h) * (wide ? 8.2 : 11), y + 1.75, car.z - Math.cos(h) * (wide ? 8.2 : 11)); const s = wide ? 2.6 : 0; O.position.set(car.x + Math.cos(h) * s, y + (wide ? 1.9 : 3.4), car.z - Math.sin(h) * s); c.lookAt(O.position);
  }

  /* Pemanduan */
  let town = null;
  function drive(dt) {
    t += dt; S.minutes += dt * 1.5; crashCd -= dt; hornT -= dt;
    env.wet = wx.wet; env.assist = S.set.assist; env.load = S.job ? .8 : 0; env.fuel = S.fuel;
    const worn = S.cond < 30 ? .72 : 1; C.step(car, { gas: inp.gas * worn, brake: inp.brake, steer: inp.left - inp.right }, sp, env, dt);
    S.fuel = Math.max(0, S.fuel - car.burn); S.km += Math.abs(car.v) * dt / 60; S.xp += Math.abs(car.v) * dt / 60 * .35;
    if (car.hit > 2.5) crash(car.hit, 'Bergesel penghadang');
    // Lubang
    if (Math.abs(car.v) > 1.5) for (const h of C.potholes(car.z - 3, car.z + 3)) if (!(holeT[h.id] > t) && Math.abs(h.z - car.z) < .5 + h.r && [-.72, .72].some(o => Math.abs(car.d + o - h.d) < h.r + .08)) {
      holeT[h.id] = t + 3; const p = C.holeHit(car.v, h.r); model.position.y -= .05 + h.r * .06; shake = Math.max(shake, .1 + Math.min(.45, p * .03)); thud(1 + p * .4); if (p <= 0) continue;
      S.cond = Math.max(0, S.cond - p * .13 / sp.tough); if (S.job) S.job.cargo = Math.max(0, S.job.cargo - p * .14 * (.2 + S.job.fragile)); car.v *= 1 - Math.min(.12, p * .008); car.h = wrap(car.h + Math.sign(car.d - h.d || 1) * Math.min(.03, p * .002)); if (p > 8) toast('Lubang', 'Perlahan atau elak', 1.1); }
    if (S.job) { S.job.left -= dt; if (Math.abs(car.lat) > 6.2) S.job.cargo = Math.max(0, S.job.cargo - dt * S.job.fragile * 1.6); }
    moveTraffic(dt); moveCow(dt);
    // Had laju di bandar: kamera
    town = null; for (const q of C.TOWNS) { const g = Math.abs(car.z - q.z); if (g < 46) town = q; if (g < 60 && Math.abs(car.v) * 3.6 > 78 && !(fines[q.id] > t)) { fines[q.id] = t + 60; const f = Math.min(S.money, 30); S.money -= f; toast('Kamera laju', `Saman ${rm(f)}. Had di bandar 50 km/j`); } }
    for (const l of C.LANDMARKS) if (!S.seen.includes(l.id) && Math.abs(car.z - l.km * 60) < 50) { S.seen.push(l.id); S.xp += 25; chime(); toast(l.name, `Mercu tanda ${S.seen.length}/${C.ALL_MARKS.length}, +25 XP`, 3.5); }
    const idle = Math.abs(car.v) < 1.2, wrong = (car.z >= C.Z_MAX - 6 || car.z <= C.Z_MIN + 6) && idle;
    stranded = idle && (S.fuel <= 0 || S.cond <= 0 || wrong) ? stranded + dt : 0; if (S.cond <= 0) car.v *= Math.exp(-dt);
    const st = $('stop'); let label = ''; if (town && idle && !car.off || town && idle && Math.abs(car.d) < 12) label = S.job && S.job.to === town.id ? 'Hantar barang' : S.job && S.job.from === town.id ? '' : 'Singgah di ' + town.name.split(',')[0]; else if (stranded > 1) label = 'Panggil trak tunda';
    st.hidden = !label; if (label) text('stop', label); if (town && S.job && S.job.to === town.id && !idle && toastT <= 0) toast('Berhenti di sini', 'Petak kuning di tepi jalan', .6);
    saveT += dt; if (saveT > 5) { saveT = 0; save(); }
  }
  function stopAction() {
    if ($('stop').hidden) return; car.v = 0; clearInput();
    if (town) { if (S.job && S.job.to === town.id) return deliver(); return openTown('kerja'); }
    const near = C.TOWNS.reduce((a, b) => Math.abs(b.z - car.z) < Math.abs(a.z - car.z) ? b : a), cost = Math.min(S.money, 45), dir = Math.cos(car.h) >= 0 ? 1 : -1; S.money -= cost; S.fuel = Math.max(S.fuel, sp.tank * .3); S.cond = Math.max(S.cond, 35); if (S.job) S.job.left -= 45; stranded = 0; reset(near.z, dir); W.stream(car.z, dir, true); toast('Ditunda ke ' + near.name, `Kos ${rm(cost)}, termasuk minyak kecemasan`);
  }
  function reset(z, dir) { traffic.forEach(a => { a.on = false; a.m.visible = false; }); cow.on = false; cowM.visible = false; placeCar(z, dir); W2.len = model.userData.len; W2.wid = model.userData.wid; traffic.slice(0, 8).forEach(a => spawn(a, true)); }

  /* Panel */
  let tab = '', back = null;
  const el = (n, txt, cls) => { const e = document.createElement(n); if (txt != null) e.textContent = txt; if (cls) e.className = cls; return e; };
  function item(title, desc, btn, fn, off, alt) { const r = el('div', null, 'it'), l = el('div'); l.append(el('b', title), el('p', desc)); r.append(l); if (btn) { const b = el('button', btn, alt ? 'alt' : ''); b.disabled = !!off; b.onclick = fn; r.append(b); } return r; }
  function panel(title, sub, tabs, cur, fill, close = 'Tutup') {
    mode = 'panel'; $('panel').hidden = false; text('pT', title); text('pS', sub || ''); text('close', close); $('msg').textContent = ''; const T0 = $('tabs'); T0.replaceChildren(); T0.hidden = !tabs;
    const show = k => { tab = k; [...T0.children].forEach(b => b.setAttribute('aria-selected', b.dataset.k === k)); const b = $('body'); b.replaceChildren(); fill(k, b); };
    for (const [k, n] of tabs || []) { const b = el('button', n); b.dataset.k = k; b.setAttribute('role', 'tab'); b.onclick = () => { $('msg').textContent = ''; show(k); $('body').scrollTop = 0; }; T0.append(b); } show(cur); $('body').scrollTop = 0; $('close').focus({ preventScroll: true });
  }
  function closePanel() { $('panel').hidden = true; clearInput(); save(); if (back === 'menu') { mode = 'menu'; menu(); } else { mode = 'drive'; last = performance.now(); } }
  const say = m => { text('msg', m); };
  const pay = n => { if (S.money < n) { say('Duit belum cukup. Perlu ' + rm(n) + '.'); return false; } S.money -= n; return true; };
  const goRoute = id => { setRoute(id); S.route = id; };
  function openTown(cur) {
    back = 'drive'; const q = town; offers[q.id] ||= C.jobsAt(q.id, C.levelOf(S.xp), sp.cap, Math.random); const sub = () => text('pS', `${rm(S.money)} · Tahap ${C.levelOf(S.xp)}`);
    const re = () => { panelFill(); sub(); };
    function panelFill() { const b = $('body'); b.replaceChildren(); fill(tab, b); }
    function fill(k, b) {
      if (k === 'kerja') {
        if (S.job) b.append(item(`${S.job.goods} ke ${C.town(S.job.to).name}`, `Sedang dihantar. Upah ${rm(S.job.pay)}, barang ${Math.round(S.job.cargo)}% elok.`, 'Batalkan', () => { S.job = null; say('Kerja dibatalkan.'); re(); }, false, true));
        else for (const j of offers[q.id]) b.append(item(`${j.goods} ke ${C.ROUTES[j.route].towns.find(a => a.id === j.to).name}`, `${j.route === 'crocker' && q.id === 'kk' ? 'Laluan Crocker · ' : ''}${j.km} km · had ${clock(j.time)} · ${j.fragile > .55 ? 'mudah rosak' : 'tahan lasak'}${j.urgent ? ' · segera' : ''}`, rm(j.pay), () => { S.job = { ...j, left: j.time, cargo: 100 }; offers[q.id] = null; goRoute(j.route); const d = C.town(j.to).z > q.z ? 1 : -1; reset(q.z, d); W.stream(car.z, d, true); closePanel(); toast(`Hantar ${j.goods.toLowerCase()}`, `Ke ${C.town(j.to).name}, ${j.km} km`, 4); }));
        if (q.id === 'kk' && !S.job) { const o = C.route === 'pan' ? 'crocker' : 'pan'; b.append(item('Pandu bebas', `Sekarang: ${C.ROUTES[C.route].name}. Tukar ke: ${C.ROUTES[o].name}.`, 'Tukar', () => { goRoute(o); reset(0, 1); W.stream(car.z, 1, true); closePanel(); toast(C.ROUTES[o].name, `${C.KM_MAX} km`, 4); }, false, true)); }
        b.append(el('p', 'Pilih kerja, dan kenderaan akan dihalakan ke arah yang betul.', 'note'));
      }
      if (k === 'servis') {
        const need = Math.max(0, sp.tank - S.fuel), fc = Math.ceil(need * C.FUEL_PRICE), rc = Math.ceil((100 - S.cond) * 1.5);
        b.append(item('Isi minyak', `${S.fuel.toFixed(0)} / ${sp.tank} liter`, need < .5 ? 'Penuh' : rm(Math.min(fc, Math.max(1, S.money))), () => { const c = Math.min(fc, Math.floor(S.money)); if (c < 1) return say('Duit dah habis. Ambil satu kerja dulu.'); S.money -= c; S.fuel = Math.min(sp.tank, S.fuel + c / C.FUEL_PRICE); say('Minyak diisi.'); re(); }, need < .5));
        b.append(item('Baiki kenderaan', `Keadaan ${Math.round(S.cond)}%`, rc < 1 ? 'Elok' : rm(Math.min(rc, Math.max(1, S.money))), () => { const c = Math.min(rc, Math.floor(S.money)); if (c < 1) return say('Duit dah habis. Ambil satu kerja dulu.'); S.money -= c; S.cond = Math.min(100, S.cond + c / 1.5); say('Siap dibaiki.'); re(); }, rc < 1));
        b.append(item('Rehat sampai pagi', `Sekarang ${hhmm()}. Bangun jam 6:45 pagi.${S.job ? ' Tamatkan kerja dulu.' : ''}`, 'Rehat', () => { S.minutes = (Math.floor(S.minutes / 1440) + (S.minutes % 1440 > 405 ? 1 : 0)) * 1440 + 405; offers[q.id] = C.jobsAt(q.id, C.levelOf(S.xp), sp.cap, Math.random); say('Hari baru, kerja pun baru.'); re(); }, !!S.job, true));
      }
      if (k === 'upgrade') { b.append(el('h3', C.VEHICLES[S.car].name)); for (const u in C.UPGRADES) { const U = C.UPGRADES[u], n = ups()[u], c = U.price * (n + 1); b.append(item(`${U.name} ${n}/${C.UP_MAX}`, U.note, n >= C.UP_MAX ? 'Maksimum' : rm(c), () => { if (!pay(c)) return; ups()[u]++; sp = C.spec(S.car, ups()); say(U.name + ' dinaik taraf.'); re(); }, n >= C.UP_MAX)); } }
      if (k === 'garaj') for (const v in C.VEHICLES) { const V = C.VEHICLES[v], own = S.owned.includes(v), lv = C.levelOf(S.xp) < V.level; b.append(item(V.name, `${V.note} ${Math.round(V.vmax * 3.6)} km/j, tangki ${V.tank} L.${lv && !own ? ` Perlu tahap ${V.level}.` : ''}`, S.car === v ? 'Dipakai' : own ? 'Guna' : rm(V.price), () => { if (S.job) return say('Habiskan penghantaran dulu sebelum tukar kenderaan.'); if (!own) { if (!pay(V.price)) return; S.owned.push(v); S.ups[v] = { enjin: 0, tayar: 0, brek: 0, tangki: 0 }; S.fuel = V.tank; S.cond = 100; } const r = own ? S.fuel / sp.tank : 1; S.car = v; useCar(); S.fuel = sp.tank * r; const d = Math.cos(car.h) >= 0 ? 1 : -1; reset(car.z, d); offers[q.id] = C.jobsAt(q.id, C.levelOf(S.xp), sp.cap, Math.random); say(V.name + ' sedia dipandu.'); re(); }, S.car === v || lv && !own, own)); }
    }
    panel(q.name, '', [['kerja', 'Kerja'], ['servis', 'Minyak & baiki'], ['upgrade', 'Naik taraf'], ['garaj', 'Kenderaan']], cur, fill, 'Jalan'); sub();
  }
  function deliver() {
    const q = town, j = S.job, lv = C.levelOf(S.xp), r = C.settle(j, j.left, j.cargo); S.job = null; S.money += r.total; S.xp += r.xp; S.done++; offers[q.id] = null; chime(); save(); back = 'drive';
    panel('Barang sampai', `${j.goods} ke ${q.name}`, null, '', (k, b) => { const a = el('button', 'Cari kerja seterusnya', 'act'); a.style.margin = '10px 0 4px'; a.onclick = () => openTown('kerja'); b.append(el('div', rm(r.total), 'big'), a, item('Upah', `Barang ${Math.round(j.cargo)}% elok${j.left < 0 ? ', lewat ' + clock(-j.left) : ''}`, null), item('Bonus awal', r.bonus ? `+${rm(r.bonus)}` : 'Tiada kali ini', null), item('Pengalaman', `+${r.xp} XP${C.levelOf(S.xp) > lv ? `. Naik ke tahap ${C.levelOf(S.xp)}` : ''}`, null)); }, 'Jalan');
  }
  // Pesisir Sabah, dipermudah (lon, lat)
  const COAST = [[115.45, 5.45], [115.6, 5.55], [115.75, 5.6], [115.9, 5.78], [116.05, 5.95], [116.1, 6.1], [116.3, 6.2], [116.35, 6.4], [116.55, 6.65], [116.72, 7.02], [116.85, 6.9], [116.8, 6.62], [117.0, 6.65], [117.12, 6.95], [117.3, 6.88], [117.25, 6.6], [117.5, 6.55], [117.72, 6.4], [117.7, 6.15], [117.95, 5.95], [118.12, 5.85], [117.98, 5.72], [118.35, 5.78], [118.6, 5.55], [118.95, 5.42], [119.25, 5.2], [119.1, 5.05], [118.75, 5.05], [118.45, 4.98], [118.25, 4.85], [118.4, 4.65], [118.62, 4.48], [118.4, 4.35], [118.1, 4.3], [117.9, 4.23], [117.65, 4.2], [117.55, 4.17], [116.9, 4.35], [116.4, 4.33], [115.85, 4.38], [115.65, 4.6], [115.55, 4.95], [115.45, 5.2]];
  function lonlat(z) { const km = clamp(z / 60, 0, C.KM_MAX), L = C.TOWNS; let i = 0; while (i < L.length - 2 && km > L[i + 1].km) i++; const a = L[i], b = L[i + 1], q = clamp((km - a.km) / (b.km - a.km), 0, 1), w = Math.sin(q * Math.PI) * .05 * Math.sin(q * 9 + i); return [lerp(a.lon, b.lon, q) + w, lerp(a.lat, b.lat, q) + w * .6]; }
  function drawMap(cv) {
    const w = Math.min(cv.parentNode.clientWidth - 40, innerHeight * .95), h = Math.round(w * .74), r = Math.min(2, devicePixelRatio || 1); cv.width = w * r; cv.height = h * r; cv.style.cssText = `width:${w}px;height:${h}px;margin:auto`; const g = cv.getContext('2d'); g.scale(r, r); g.fillStyle = '#1b6f94'; g.fillRect(0, 0, w, h);
    const px = ([x, y]) => [(x - 115.3) / 4.1 * w, (7.15 - y) / 3.1 * h], line = (p, m) => { g.beginPath(); p.forEach((q, i) => { const [x, y] = px(q); i ? g.lineTo(x, y) : g.moveTo(x, y); }); if (m) g.closePath(); }; g.lineJoin = 'round';
    line(COAST, 1); g.fillStyle = '#5e9a4c'; g.fill(); g.strokeStyle = '#e4d29d'; g.lineWidth = 3; g.stroke();
    for (const r of [C.route === 'pan' ? 'crocker' : 'pan', C.route]) { const now = C.route; C.within(r, () => { const pts = []; for (let z = 0; z <= C.Z_END; z += 60) pts.push(lonlat(z)); line(pts); g.strokeStyle = '#1c2126'; g.lineWidth = 7; g.stroke(); g.strokeStyle = r === now ? '#ffcb1f' : '#fff'; g.lineWidth = 3; g.stroke(); }); }
    const fs = w < 460 ? 12 : 15; g.font = `700 ${fs}px Overpass,sans-serif`; g.textBaseline = 'middle'; const [kx, ky] = px([116.56, 6.075]); g.fillStyle = '#e9eef2'; g.beginPath(); g.moveTo(kx - 9, ky + 7); g.lineTo(kx, ky - 9); g.lineTo(kx + 9, ky + 7); g.fill();
    const lab = { papar: [-1, -3], kimanis: [-1, 7], keningau: [1, 9], kk: [-1, 0], tamparuli: [-1, -8], kundasang: [-1, 13], ranau: [1, 9], telupid: [-1, 10], batu32: [1, -10], kinabatangan: [1, 8], lahaddatu: [-1, 0], kunak: [-1, 0], tawau: [-1, -10] };
    for (const q of [...C.ROUTES.pan.towns, ...C.ROUTES.crocker.towns.slice(1)]) { const [x, y] = px([q.lon, q.lat]), goal = S.job && S.job.to === q.id; g.fillStyle = goal ? '#ff6b4a' : '#fff'; g.beginPath(); g.arc(x, y, goal ? 8 : 5, 0, 7); g.fill(); const [s, dy] = lab[q.id], n = q.id === 'kk' && w < 560 ? 'KK' : q.name.split(',')[0]; const left = s < 0 && x - g.measureText(n).width - 14 > 0; g.textAlign = left ? 'right' : 'left'; g.lineWidth = 4; g.strokeStyle = '#0b2a58'; const X = x + (left ? -11 : 11); g.strokeText(n, X, y + dy); g.fillStyle = '#fff'; g.fillText(n, X, y + dy); }
    const [x, y] = px(lonlat(car.z)); g.fillStyle = '#0a4aa3'; g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); g.stroke();
  }
  function openMap() { back = 'drive'; panel('Peta Sabah', `${C.ROUTES[C.route].name} · km ${clamp(Math.round(car.z / 60), 0, C.KM_MAX)} · ${C.REGION[C.biome(car.z / 60)]}`, null, '', (k, b) => { const c = el('canvas'); c.id = 'map'; b.append(c); const n = C.ALL_MARKS.map(l => (S.seen.includes(l.id) ? l.name : null)).filter(Boolean); b.append(el('h3', `Mercu tanda ${n.length}/${C.ALL_MARKS.length}`), el('p', n.length ? n.join(', ') : 'Belum ada. Terus memandu untuk menemuinya.')); b.append(el('p', 'Jarak dan pesisir dipermudah. Satu kilometer sebenar jadi 60 meter dalam game.', 'note')); requestAnimationFrame(() => drawMap(c)); }, 'Jalan'); }
  function openGuide(from) { back = from; panel('Panduan', '', null, '', (k, b) => { for (const [a, c] of [['Memandu', 'W atau anak panah atas untuk minyak, S untuk brek dan undur, A dan D untuk stereng. Pada telefon, guna butang di skrin.'], ['Ikut kiri', 'Macam jalan sebenar. Memotong guna lorong kanan, jadi tengok dulu kalau ada kereta dari depan.'], ['Ambil kerja', 'Berhenti di petak kuning dalam bandar, kemudian tekan Singgah. Hantar sebelum masa habis dan jaga barang.'], ['Lubang', 'Paling teruk antara Ranau dan Lahad Datu. Setiap kelompok ada ruang untuk mengelak, atau perlahankan bawah 25 km/j. Titik coklat pada peta kecil ialah lubang di hadapan.'], ['Kabus', 'Tebal di Kundasang ke Ranau dan di Banjaran Crocker antara Kimanis dan Keningau, lebih-lebih lagi awal pagi, petang dan waktu hujan. Tengok lampu kereta depan.'], ['Bahaya lain', 'Kerbau melintas, lori perlahan dan jalan basah. Tekan H untuk hon.'], ['Kekunci lain', 'C tukar kamera, M buka peta, E singgah, Esc ke menu.']]) b.append(item(a, c)); }, from === 'menu' ? 'Kembali' : 'Jalan'); }
  function openSet(from) {
    back = from; const fill = (k, b) => { const re = () => { b.replaceChildren(); fill(k, b); save(); }, s = S.set, Q = { auto: 'Auto', low: 'Rendah', high: 'Tinggi' };
      b.append(item('Bunyi', 'Enjin, hujan dan hon', s.sound ? 'Buka' : 'Tutup', () => { s.sound = !s.sound; audio(); re(); }, false, !s.sound), item('Bantuan stereng', 'Kereta ikut selekoh sikit bila stereng dilepaskan', s.assist ? 'Buka' : 'Tutup', () => { s.assist = !s.assist; re(); }, false, !s.assist), item('Kualiti grafik', 'Pilih Rendah kalau telefon terasa berat', Q[s.quality], () => { s.quality = { auto: 'low', low: 'high', high: 'auto' }[s.quality]; W.quality(s.quality); W.stream(car.z, 1, true); re(); }));
      let sure = false; b.append(item('Mula semula', 'Padam duit, kenderaan dan kemajuan', 'Padam', e => { if (!sure) { sure = true; e.target.textContent = 'Betul, padam'; return; } const set = S.set; S = C.normalize({ set }); offers = {}; useCar(); toMenu(); $('panel').hidden = true; try { localStorage.setItem(C.KEY, JSON.stringify(S)); } catch (_) { } }, false, true)); };
    panel('Tetapan', '', null, '', fill, from === 'menu' ? 'Kembali' : 'Jalan');
  }

  /* HUD */
  const clock = s => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }, hhmm = () => { const m = Math.floor(S.minutes) % 1440; return Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0'); };
  function hud() {
    const v = Math.round(Math.abs(car.v) * 3.6), lim = C.speedLimit(car.z), dir = Math.cos(car.h) >= 0 ? 1 : -1; text('spd', String(v)); text('lim', String(lim)); $('dash').classList.toggle('over', v > lim + 8);
    const bar = (id, q) => { $(id).style.transform = `scaleX(${clamp(q, 0, 1)})`; $(id).style.background = q < .2 ? 'var(--bad)' : ''; }; bar('gF', S.fuel / sp.tank); bar('gC', S.cond / 100);
    const j = S.job, q = j ? C.town(j.to) : C.TOWNS.filter(a => (a.z - car.z) * dir > 30).sort((a, b) => Math.abs(a.z - car.z) - Math.abs(b.z - car.z))[0] || (dir > 0 ? C.TOWNS[C.TOWNS.length - 1] : C.TOWNS[0]), km = Math.abs(q.z - car.z) / 60;
    text('tTo', (j ? j.goods + ' ke ' : 'Ke ') + q.name); text('tKm', km.toFixed(km < 10 ? 1 : 0) + ' km' + (j && (q.z - car.z) * dir < -120 ? ', pusing balik' : '')); text('tTime', j ? (j.left < 0 ? 'Lewat ' + clock(-j.left) : clock(j.left)) : hhmm()); $('tBarW').hidden = !j; if (j) bar('tBar', j.cargo / 100); text('cash', `${rm(S.money)} · Tahap ${C.levelOf(S.xp)}`);
  }
  let aT = 0; function ahead() { const c = $('ahead'), w = c.clientWidth, h = c.clientHeight; if (!w) return; const r = Math.min(2, devicePixelRatio || 1); if (c.width !== Math.round(w * r)) { c.width = w * r; c.height = h * r; } const g = c.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, w, h); const k = h / 330, sn = Math.sin(car.h), cs = Math.cos(car.h), P = (x, z) => { const a = x - car.x, b = z - car.z; return [w / 2 - (a * cs - b * sn) * k, h * .84 - (a * sn + b * cs) * k]; };
    g.beginPath(); for (let q = -60; q <= 330; q += 8) { const z = car.z + q * (cs >= 0 ? 1 : -1), [x, y] = P(C.roadX(z), z); q === -60 ? g.moveTo(x, y) : g.lineTo(x, y); } g.lineJoin = 'round'; g.strokeStyle = '#fff'; g.lineWidth = 6; g.stroke(); g.fillStyle = '#6b4a2c'; for (const q of C.potholes(car.z - (cs > 0 ? 40 : 280), car.z + (cs > 0 ? 280 : 40))) { const [x, y] = P(C.roadX(q.z) + q.d / Math.cos(C.roadHead(q.z)), q.z); g.fillRect(x - 1.5, y - 1.5, 3, 3); } g.fillStyle = '#ff6b4a'; for (const a of traffic) if (a.on) { const [x, y] = P(a.m.position.x, a.z); g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); } if (cow.on) { const [x, y] = P(C.roadX(cow.z), cow.z); g.fillStyle = '#ffcb1f'; g.fillRect(x - 4, y - 4, 8, 8); } g.fillStyle = '#ffcb1f'; g.beginPath(); g.moveTo(w / 2, h * .84 - 9); g.lineTo(w / 2 + 6, h * .84 + 6); g.lineTo(w / 2 - 6, h * .84 + 6); g.fill(); }

  /* Menu */
  function menu() { $('menu').hidden = false; $('hud').hidden = true; text('playT', S.played ? 'Sambung memandu' : 'Mula memandu'); text('prof', S.played ? `Tahap ${C.levelOf(S.xp)} · ${rm(S.money)} · ${S.done} penghantaran · ${Math.round(S.km)} km` : 'Hantar barang, elak lubang, sampai ke Tawau atau Keningau.'); }
  function toMenu() { inWorld = false; mode = 'menu'; fog = 0; traffic.forEach(a => { a.on = false; a.m.visible = false; }); cow.on = false; cowM.visible = false; setRoute('pan'); placeCar(C.VIEW_Z, 1); const th = C.roadHead(car.z); car.x = C.roadX(car.z) + 4.1 / Math.cos(th); car.d = 4.1; pose(0); W.stream(car.z, 1, true); menu(); }
  function play() { S.set.sound && audio(); A?.c.resume?.(); $('menu').hidden = true; $('hud').hidden = false; const fresh = !S.played; S.played = true; setRoute(S.route); reset(S.z, S.dir); inWorld = true; fog = C.fogAt(S.z, S.minutes); W.stream(car.z, S.dir, true); mode = 'drive'; last = performance.now(); if (fresh) { town = C.town('kk'); openTown('kerja'); } else toast('Selamat memandu', S.job ? 'Penghantaran masih berjalan' : 'Berhenti di petak kuning untuk cari kerja'); save(); }

  /* Input */
  const KEYS = { ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'brake', KeyS: 'brake', Space: 'brake', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
  function clearInput() { for (const k in inp) inp[k] = 0; document.querySelectorAll('.pad .on').forEach(b => b.classList.remove('on')); }
  const cam = () => { S.set.cam = 1 - S.set.cam; snapCam(); }, horn = () => { hornT = 1.2; honk(); }, leave = () => { save(); toMenu(); };
  addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey) return; if (mode === 'panel') { if (e.code === 'Escape') closePanel(); return; } if (mode !== 'drive') return; const k = KEYS[e.code]; if (k) { inp[k] = 1; e.preventDefault(); return; } if (e.repeat) return; if (e.code === 'KeyC') cam(); if (e.code === 'KeyH') horn(); if (e.code === 'KeyM') openMap(); if (e.code === 'KeyE' || e.code === 'Enter' && document.activeElement?.tagName !== 'BUTTON') stopAction(); if (e.code === 'Escape') leave(); });
  addEventListener('keyup', e => { const k = KEYS[e.code]; if (k) inp[k] = 0; });
  document.querySelectorAll('.pad button').forEach(b => { const on = e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (_) { } inp[b.dataset.k] = 1; b.classList.add('on'); }, off = () => { inp[b.dataset.k] = 0; b.classList.remove('on'); }; b.addEventListener('pointerdown', on); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, off); b.addEventListener('contextmenu', e => e.preventDefault()); });
  if (matchMedia('(pointer:coarse)').matches) document.body.classList.add('touch'); addEventListener('touchstart', () => document.body.classList.add('touch'), { once: true, passive: true });
  $('view').addEventListener('pointerdown', () => { if (mode === 'drive') horn(); });
  $('play').onclick = play; $('close').onclick = closePanel; $('stop').onclick = stopAction; $('bMap').onclick = openMap; $('bCam').onclick = e => { cam(); e.currentTarget.blur(); }; $('bMenu').onclick = leave; $('mGuide').onclick = () => openGuide('menu'); $('mSet').onclick = () => openSet('menu');
  addEventListener('resize', () => W.resize()); addEventListener('blur', clearInput); document.addEventListener('visibilitychange', () => { if (document.hidden) { clearInput(); if (mode !== 'menu') save(); if (A) A.c.suspend(); } else { last = performance.now(); if (A) A.c.resume(); } }); addEventListener('pagehide', () => { if (mode !== 'menu') save(); });

  /* Gelung */
  let last = performance.now(), acc = 0, slow = 0, fast = 0; const STEP = 1 / 60;
  function frame(now) {
    requestAnimationFrame(frame); const raw = Math.min(.25, (now - last) / 1000), dt = Math.min(.1, raw); last = now;
    if (mode === 'drive') { acc += dt; let n = 0; while (acc >= STEP && n++ < 8 && mode === 'drive') { drive(STEP); acc -= STEP; } if (acc > STEP) acc = 0; pose(dt); camera(dt); W.stream(car.z, Math.cos(car.h) >= 0 ? 1 : -1); hud(); if ((aT += dt) > .06) { aT = 0; ahead(); }
      if (S.set.quality === 'auto') { if (raw > .03) slow += raw; else slow = Math.max(0, slow - raw * .5); if (slow > 2.5 && W.ratio > .7) { slow = 0; W.setRatio(Math.max(.7, W.ratio * .8)); } } }
    else if (mode === 'menu') { t += dt; menuCam(dt); }
    if (mode !== 'panel') weather(mode === 'menu' ? Math.min(dt, .02) : dt); engine(); if (toastT > 0 && (toastT -= dt) <= 0) $('toast').style.opacity = 0; W.render();
  }
  W.quality(S.set.quality); useCar(); toMenu(); requestAnimationFrame(frame);
  if (location.hash === '#ujian') window.__g = { get S() { return S; }, get car() { return car; }, get fog() { return fog; }, set fog(v) { fog = v; }, setRoute(r) { setRoute(r); S.route = r; }, get mode() { return mode; }, inp, wx, traffic, cow, W, C, tick(s) { for (let i = 0; i < s * 60 && mode === 'drive'; i++) drive(STEP); pose(0); snapCam(); W.stream(car.z, Math.cos(car.h) >= 0 ? 1 : -1, true); }, go(z, dir, min) { if (min != null) S.minutes = min; reset(z, dir || 1); W.stream(z, dir || 1, true); } };
})();
