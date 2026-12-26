// node --test borneo/
const test = require('node:test'), assert = require('node:assert'), C = require('./core.js');
function drive(from, to, id, env = {}) {
  const a = C.town(from), b = C.town(to), dir = b.z > a.z ? 1 : -1, c = C.createCar(a.z, dir), sp = C.spec(id, {}); let t = 0, off = 0, fuel = 0, hits = 0;
  while ((b.z - c.z) * dir > 0 && t < 3000) {
    let safe = 99; for (let q = 0; q < 90; q += 6) { const k = Math.abs(C.curvature(c.z + dir * q)) + 1e-4; safe = Math.min(safe, Math.sqrt(.5 * 9.8 * sp.grip * (env.wet ? .7 : 1) / k + 2 * 4 * q)); }
    safe = Math.min(safe, 25);
    const e = C.LANE * dir - c.d, want = Math.atan2(e * dir, 9), err = C.wrap(C.roadHead(c.z + dir * c.v * .5) + (dir < 0 ? Math.PI : 0) + want - c.h);
    C.step(c, { gas: c.v < safe ? 1 : 0, brake: c.v > safe + 1 ? 1 : 0, steer: C.clamp(err * 5, -1, 1) }, sp, { wet: env.wet || 0, assist: true, load: 1, fuel: 1 }, 1 / 60);
    t += 1 / 60; fuel += c.burn; if (c.off) off += 1 / 60; if (c.hit > 1) hits++;
  }
  return { t, off, fuel, hits };
}
for (const route of ['pan', 'crocker']) {
const on = fn => () => { C.use(route); try { fn(); } finally { C.use('pan'); } };
test(route + ': jalan tidak terlalu tajam atau curam', on(() => {
  let k = 0, g = 0; for (let z = C.Z_MIN; z < C.Z_MAX; z += 4) { k = Math.max(k, Math.abs(C.curvature(z))); g = Math.max(g, Math.abs(C.roadY(z + 8) - C.roadY(z)) / 8); }
  console.log('radius min', (1 / k).toFixed(1), 'm; cerun maks', (g * 100).toFixed(1), '%'); assert(1 / k > 28); assert(g < .21);
}));
test(route + ': setiap pasangan bandar bersebelahan boleh dipandu dua hala, dalam masa', on(() => {
  for (let i = 0; i < C.TOWNS.length - 1; i++) for (const [a, b] of [[i, i + 1], [i + 1, i]]) for (const id of ['sedan', 'lori']) {
    const A = C.TOWNS[a], B = C.TOWNS[b], r = drive(A.id, B.id, id), len = Math.abs(C.roadS(A.z) - C.roadS(B.z));
    if (id === 'sedan' && a < b) console.log(A.id, '>', B.id, r.t.toFixed(0) + 's', 'had', (len / 16 + 30).toFixed(0), 'minyak', r.fuel.toFixed(1), 'luar', r.off.toFixed(1));
    assert(r.t < len / 12.5 + 30, `${A.id}>${B.id} ${id}: ${r.t} lawan ${len / 12.5 + 30}`); assert(r.off < 3, `luar jalan ${r.off} ${A.id}>${B.id} ${id}`);
    assert(r.fuel < C.spec(id, {}).tank);
  }
}));
}
test('jalan basah masih boleh dipandu', () => { const r = drive('tamparuli', 'kundasang', 'sedan', { wet: 1 }); assert(r.off < 3 && r.hits === 0); });
test('banyak lubang, tapi setiap kelompok boleh dielak', () => {
  let n = 0, bad = 0; for (let i = 0; i < C.Z_END / C.HOLE_CELL; i++) { const c = C.holeCluster(i); if (!c) continue; n += c.holes.length; bad += c.bad; for (const h of c.holes) { assert(Math.abs(h.d - c.gap) - h.r >= C.SAFE - 1e-9); assert(Math.abs(h.d) < C.ROAD_HALF); assert(!C.bridgeAt(h.z)); } }
  console.log('lubang', n, '; kelompok teruk', bad); assert(n > 700); assert.strictEqual(C.potholes(0, C.Z_END).length, n); assert.strictEqual(C.holeHit(6, 1), 0);
});
test('kabus tebal di Kundasang-Ranau dan Banjaran Crocker sahaja', () => {
  const avg = (a, b, m) => { let s = 0, n = 0; for (let k = a; k <= b; k += .5, n++) s += C.fogAt(k * 60, m); return s / n; };
  assert(avg(88, 107, 420) > .8 && avg(88, 107, 720) > .5); assert.strictEqual(avg(0, 60, 420), 0); assert.strictEqual(avg(130, 550, 420), 0);
  C.within('crocker', () => { assert(avg(63, 83, 1080) > .8 && avg(63, 83, 720) > .5); assert.strictEqual(avg(0, 47, 420), 0); }); assert.strictEqual(C.route, 'pan');
});
test('KK menawarkan kerja untuk dua laluan, simpanan ikut laluan', () => {
  let n = 1; const js = C.jobsAt('kk', 2, 1, () => C.hash(++n, 5)); assert(js.some(j => j.route === 'pan') && js.some(j => j.route === 'crocker'));
  const j = js.find(j => j.route === 'crocker'), s = C.normalize({ route: 'crocker', z: 1e9, job: { ...j, left: 9, cargo: 100 } }); assert.strictEqual(s.job.to, j.to); assert.strictEqual(s.z, 6480); assert.strictEqual(C.normalize({ route: 'pan', job: { ...j, to: 'keningau', left: 9, cargo: 100 } }).job, null);
});
test('kerja sah dan bayaran munasabah', () => {
  for (const t of C.TOWNS) for (let s = 0; s < 40; s++) { let n = s; const js = C.jobs(t.id, 1 + s % 6, 1, () => C.hash(++n, 5)); assert(js.length >= 2); for (const j of js) { assert(j.to !== t.id && j.pay > 20 && j.time > 30); assert(C.settle(j, 10, 100).total >= j.pay); assert(C.settle(j, -9999, 0).total > 0); } }
});
test('simpanan rosak dipulihkan', () => {
  for (const r of [null, 5, 'x', {}, { money: NaN, owned: ['__proto__', 'kapal'], car: 'kapal', job: { to: 'x' } }, { fuel: 1e9, z: -1e9 }]) { const s = C.normalize(r); assert(s.money >= 0 && s.owned.includes('sedan') && s.car === 'sedan' && s.job === null); assert(s.fuel <= 36); }
  const s = C.normalize({ job: { from: 'kk', to: 'ranau', goods: 'Teh', pay: 1, time: 1, km: 1, fragile: 0, left: 1, cargo: 100 } }); assert.deepStrictEqual(C.normalize(JSON.parse(JSON.stringify(s))), s);
});
