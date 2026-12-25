// 家まるごとの三角形・平均の色・照明の位置を書き出す（光の計算に使う）
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 200, height: 150 } });
  p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto('http://localhost:8765/u.html?plan=1205b&r=k&gi=0&design=q1', { waitUntil: 'load' });
  await p.waitForFunction(() => window._dbg && window._light && window._light.state() && window._light.state().rooms && window._store, null, { timeout: 90000 });
  await p.waitForTimeout(12000);
  const r = await p.evaluate(async () => {
    const d = window._dbg, THREE = await import('three'); d.rig.updateMatrixWorld(true);
    const inv = d.rig.matrixWorld.clone().invert(), cv = document.createElement('canvas'); cv.width = cv.height = 16; const cx = cv.getContext('2d', { willReadFrequently: true });
    const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    const tc = new Map();
    const avg = (t) => { if (!t || !t.image) return [1,1,1]; if (tc.has(t.uuid)) return tc.get(t.uuid); let o = [1,1,1]; try { cx.clearRect(0,0,16,16); cx.drawImage(t.image, 0, 0, 16, 16); const q = cx.getImageData(0,0,16,16).data; o = [0,0,0]; for (let i = 0; i < 256; i++) for (let c = 0; c < 3; c++) o[c] += lin(q[i*4+c]) / 256; } catch (e) { console.log(e.message); } tc.set(t.uuid, o); return o; };
    const tris = [], mats = [], mi = new Map(), stat = {}, v = new THREE.Vector3(), M = new THREE.Matrix4(), I = new THREE.Matrix4();
    const walk = (o, path) => {
      if (!o.visible || (path.includes('lightplan') && o.userData.noOcc)) return;
      if (o.isMesh && o.geometry && o.geometry.attributes.position && !(o.parent && o.parent.name === 'markG')) {
        const ms = Array.isArray(o.material) ? o.material : [o.material], g = o.geometry, P = g.attributes.position, ix = g.index, n = ix ? ix.count : P.count;
        const gr = Array.isArray(o.material) && g.groups.length ? g.groups : [{ start: 0, count: n, materialIndex: 0 }];
        const inst = o.isInstancedMesh ? o.count : 1;
        for (const G of gr) {
          const m = ms[G.materialIndex || 0]; if (!m || m.visible === false) continue;
          const glass = m.name === 'glass' || (m.transparent && m.opacity < 0.75);
          if (m.name !== 'glass' && (glass || m.blending === THREE.AdditiveBlending || m.depthTest === false || m.isShaderMaterial)) continue;
          if (['lotline','north','stakecap'].includes(m.name)) continue;
          let id = mi.get(m.uuid);
          if (id === undefined) { const a = avg(m.map), c = m.color || { r: .5, g: .5, b: .5 }; id = mats.length; mi.set(m.uuid, id); mats.push([c.r*a[0], c.g*a[1], c.b*a[2], m.name === 'glass' ? 1 : 0, m.name || '', m.map && m.map.image && m.map.image.src ? m.map.image.src.split('/').pop() : '']); }
          const top = path.split('/').slice(0, 3).join('/') + ':' + (m.name || m.type); 
          for (let k = 0; k < inst; k++) {
            M.multiplyMatrices(inv, o.matrixWorld); if (o.isInstancedMesh) { o.getMatrixAt(k, I); M.multiply(I); }
            const end = Math.min(n, G.start + G.count);
            for (let i = G.start; i + 2 < end; i += 3) { for (let j = 0; j < 3; j++) { const q = ix ? ix.getX(i + j) : i + j; v.fromBufferAttribute(P, q).applyMatrix4(M); tris.push(v.x, v.y, v.z); } tris.push(id); }
            stat[top] = (stat[top] || 0) + G.count / 3;
          }
        }
      }
      for (const c of o.children) walk(c, path + '/' + (c.name || c.type));
    };
    walk(d.rig, 'rig');
    const S = window._light.state(), out = { rooms: S.rooms.map((R) => ({ id: R.r.id, name: R.r.name, fl: R.r.fl, r: R.r.r, area: R.r.area, lm: R.lm })), fx: S.fx.map((f) => ({ rid: f.rid, type: f.type, x: f.x, y: f.y, o: f.o, lm: f.lm, src: f.src.toArray(), mesh: f.meshes.map((m) => { m.geometry.computeBoundingBox(); const bb = m.geometry.boundingBox; return { p: m.position.toArray(), ry: m.rotation.y, s: [bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z] }; }) })) };
    const f = new Float32Array(tris); let s = ''; const u = new Uint8Array(f.buffer); for (let i = 0; i < u.length; i += 30000) s += String.fromCharCode.apply(null, u.subarray(i, i + 30000));
    const suns = {}; for (const [k, m, dd] of [['w',12,22],['e',3,20],['s',6,21]]) { let a = null, z = null; for (let h = 3; h < 21; h += 1/120) { const y = d.sunDir(m, dd, h, new THREE.Vector3()).y; if (y > 0.01 && a === null) a = h; if (y > 0.01) z = h; } suns[k] = { rise: a, set: z, dirs: [0.05,0.2,0.35,0.5,0.65,0.8,0.95].map((q) => d.sunDir(m, dd, a + (z - a) * q, new THREE.Vector3()).toArray()) }; }
    return { b: btoa(s), n: tris.length / 10, mats, stat, lights: out, suns, tris: d.renderer.info.render };
  });
  fs.writeFileSync('tris.bin', Buffer.from(r.b, 'base64')); fs.writeFileSync('scene.json', JSON.stringify({ mats: r.mats, lights: r.lights, suns: r.suns }));
  console.log(r.n, 'tris', r.mats.length, 'mats'); console.log(Object.entries(r.stat).sort((a, b) => b[1] - a[1]).slice(0, 60).map((x) => x.join(' ')).join('\n'));
  console.log(JSON.stringify(r.suns)); console.log(r.lights.rooms.map((q) => q.id + ' ' + q.name + ' fl' + q.fl + ' lm' + q.lm + ' ' + JSON.stringify(q.r)).join('\n'));
  await b.close();
})();
