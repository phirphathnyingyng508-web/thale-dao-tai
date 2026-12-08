// ui.js — ตัวช่วยหน้าเว็บที่ใช้ร่วมกันทุกหน้า
(function () {
  'use strict';
  const TH_M = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  const TH_D = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];
  // แปลงเป็นเวลาไทย (UTC+7) โดยไม่สนเขตเวลาของเครื่อง
  const tz = d => new Date(new Date(d).getTime() + 7 * 36e5);
  const p2 = n => String(n).padStart(2, '0');
  const U = {
    esc: s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    date: (d, wd) => { const t = tz(d); return (wd ? TH_D[t.getUTCDay()] + ' ' : '') + t.getUTCDate() + ' ' + TH_M[t.getUTCMonth()] + ' ' + (t.getUTCFullYear() + 543); },
    time: d => { if (!d) return '–'; const t = tz(d); return p2(t.getUTCHours()) + ':' + p2(t.getUTCMinutes()); },
    ymd: d => { const t = tz(d); return [t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()]; },
    iso: (y, m, d) => y + '-' + p2(m) + '-' + p2(d),
    // วันนี้ตามเวลาไทย
    today: () => U.ymd(new Date()),
    parseISO: s => s.split('-').map(Number),
    get(k, def) { try { const v = localStorage.getItem('ss-' + k); return v == null ? def : JSON.parse(v); } catch (e) { return U._mem[k] ?? def; } },
    set(k, v) { U._mem[k] = v; try { localStorage.setItem('ss-' + k, JSON.stringify(v)); } catch (e) {} },
    _mem: {},
    parseLL(s) { const m = String(s).match(/(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)/); return m && Math.abs(+m[1]) <= 90 && Math.abs(+m[2]) <= 180 ? [+m[1], +m[2]] : null; },
    // ชื่อกลุ่มดาวภาษาไทย (เฉพาะกลุ่มที่ดวงอาทิตย์ ดวงจันทร์ และดาวเคราะห์ผ่านบ่อย)
    CON: { Aries: 'แกะ', Taurus: 'วัว', Gemini: 'คนคู่', Cancer: 'ปู', Leo: 'สิงโต', Virgo: 'หญิงสาว', Libra: 'คันชั่ง', Scorpius: 'แมงป่อง', Ophiuchus: 'คนแบกงู',
      Sagittarius: 'คนยิงธนู', Capricornus: 'แพะทะเล', Aquarius: 'คนแบกหม้อน้ำ', Pisces: 'ปลา', Cetus: 'ปลาวาฬ', Orion: 'นายพราน', Sextans: 'เซ็กสแตนท์' },
    con: n => U.CON[n] ? `กลุ่มดาว${U.CON[n]}` : `กลุ่มดาว ${n}`,
    // วาดเฟสดวงจันทร์ใน viewBox 0 0 200 200 (phase 0 = ดับ, 180 = เพ็ญ) ข้างขึ้นสว่างด้านขวา
    // ดวงจันทร์เสมือนจริง: ผิวมีทะเล (มาเรีย) ตำแหน่งโดยประมาณตามด้านใกล้โลก ขอบมืดลง เส้นแบ่งเงานุ่ม ด้านมืดมีแสงโลกสะท้อนจางๆ
    moonSVG(phase, r, ring) {
      const id = 'mn' + (U._mid = (U._mid || 0) + 1);
      const k = Math.cos(phase * Math.PI / 180), wax = phase < 180, rx = Math.abs(k) * r;
      const d = `M100,${100 - r} A${r},${r} 0 0 ${wax ? 1 : 0} 100,${100 + r} A${rx},${r} 0 0 ${wax ? (k > 0 ? 0 : 1) : (k > 0 ? 1 : 0)} 100,${100 - r}Z`;
      const P = (x, y) => [100 + x * r, 100 + y * r].map(v => v.toFixed(1));
      const mare = [[-.36, -.36, .3, .27, -20], [.2, -.36, .17, .16, 0], [.33, -.08, .2, .17, 10], [.66, -.27, .11, .13, 0], [.55, .17, .13, .17, 20], [.33, .33, .09, .09, 0],
        [-.6, -.02, .24, .46, 15], [-.15, .36, .17, .13, 0], [-.46, .38, .09, .09, 0], [-.05, -.68, .38, .07, 0], [.02, .02, .08, .07, 0], [-.05, .15, .09, .06, 0]]
        .map(([x, y, a, b, t], i) => { const [cx, cy] = P(x, y); return `<ellipse cx="${cx}" cy="${cy}" rx="${(a * r).toFixed(1)}" ry="${(b * r).toFixed(1)}" transform="rotate(${t} ${cx} ${cy})" opacity="${(.55 + (i * 37 % 10) / 25).toFixed(2)}"/>`; }).join('');
      const crat = [[-.1, .66, .05, 1], [-.27, -.1, .04, .8], [-.5, -.26, .03, .6], [.45, .5, .035, .5], [.12, .6, .03, .5], [-.3, .58, .03, .45], [.6, -.55, .03, .45]]
        .map(([x, y, cr, o]) => { const [cx, cy] = P(x, y); return `<circle cx="${cx}" cy="${cy}" r="${(cr * r).toFixed(1)}" fill="#fffdf6" opacity="${(o * .8).toFixed(2)}" filter="url(#${id}s2)"/><circle cx="${cx}" cy="${cy}" r="${(cr * r * .45).toFixed(1)}" fill="#fff" opacity="${o}"/>`; }).join('');
      const [tx, ty] = P(-.1, .66), rays = [0, 40, 80, 125, 170, 215, 260, 300].map(a => `<path d="M${tx},${ty} l${(Math.cos(a * Math.PI / 180) * r * .5).toFixed(1)},${(Math.sin(a * Math.PI / 180) * r * .5).toFixed(1)}" />`).join('');
      return `<defs><radialGradient id="${id}g" cx="45%" cy="42%" r="62%"><stop offset="0" stop-color="#f4f1e8"/><stop offset=".7" stop-color="#dcd7ca"/><stop offset="1" stop-color="#9d978a"/></radialGradient>
        <filter id="${id}b" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="${(r * .045).toFixed(2)}"/></filter>
        <filter id="${id}d" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency=".028" numOctaves="3" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="${(r * .32).toFixed(1)}" xChannelSelector="R" yChannelSelector="G"/><feGaussianBlur stdDeviation="${(r * .025).toFixed(2)}"/></filter>
        <filter id="${id}n" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="4" seed="9"/><feColorMatrix values="0 0 0 0 .35  0 0 0 0 .33  0 0 0 0 .3  1.6 0 0 0 -.75"/></filter>
        <filter id="${id}s2" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${(r * .02).toFixed(2)}"/></filter>
        <filter id="${id}s" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="${(r * .035).toFixed(2)}"/></filter>
        <clipPath id="${id}c"><circle cx="100" cy="100" r="${r}"/></clipPath>
        <mask id="${id}m"><path d="${d}" fill="#fff" filter="url(#${id}s)"/></mask>
        <radialGradient id="${id}h"><stop offset=".6" stop-color="#fff3d0" stop-opacity=".22"/><stop offset="1" stop-color="#fff3d0" stop-opacity="0"/></radialGradient>
        <g id="${id}t" clip-path="url(#${id}c)"><circle cx="100" cy="100" r="${r}" fill="url(#${id}g)"/>
          <g fill="#77736b" opacity=".62" filter="url(#${id}d)">${mare}</g><rect x="${100 - r}" y="${100 - r}" width="${2 * r}" height="${2 * r}" filter="url(#${id}n)" opacity=".55"/>
          <g stroke="#fffaf0" stroke-opacity=".16" stroke-width="${(r * .018).toFixed(2)}" filter="url(#${id}b)">${rays}</g>${crat}
          <circle cx="100" cy="100" r="${r}" fill="none" stroke="#5b564e" stroke-opacity=".35" stroke-width="${(r * .08).toFixed(1)}" filter="url(#${id}b)"/></g></defs>` +
        (ring ? `<circle cx="100" cy="100" r="${r + 14}" fill="none" stroke="var(--line)"/>` : '') +
        `<circle cx="100" cy="100" r="${(r * 1.32).toFixed(1)}" fill="url(#${id}h)" opacity="${(Math.max(0, (1 - k) / 2) * .9 + .1).toFixed(2)}"/>` +
        `<circle cx="100" cy="100" r="${r}" fill="#0b0f1f"/><use href="#${id}t" opacity=".07"/><use href="#${id}t" mask="url(#${id}m)"/>` +
        `<circle cx="100" cy="100" r="${r}" fill="none" stroke="#c8cfe8" stroke-opacity=".18" stroke-width="1"/>`;
    },
    // เมนูเลือกสถานที่ ใช้ร่วมกันทุกหน้า จำค่าที่เลือกไว้
    placeSelect(sel, onChange) {
      const P = SouthSky.PLACES, cur = U.get('place', P[0].id), custom = U.get('custom', null);
      sel.innerHTML = P.map(p => `<option value="${p.id}">${U.esc(p.name)}</option>`).join('') + '<option value="custom">พิกัดของฉัน…</option>';
      sel.value = P.some(p => p.id === cur) || (cur === 'custom' && custom) ? cur : P[0].id;
      const get = () => sel.value === 'custom' ? (U.get('custom', null) || P[0]) : P.find(p => p.id === sel.value);
      sel.addEventListener('change', () => {
        if (sel.value === 'custom') {
          const box = document.getElementById('customBox');
          if (box) { box.hidden = false; box.querySelector('input').focus(); return; }
        }
        U.set('place', sel.value); onChange(get());
      });
      const box = document.getElementById('customBox');
      if (box) box.addEventListener('submit', e => {
        e.preventDefault();
        const ll = U.parseLL(box.querySelector('input').value), msg = box.querySelector('.err');
        if (!ll) { msg.textContent = 'พิมพ์เป็น ละติจูด, ลองจิจูด เช่น 7.0086, 100.4747'; return; }
        msg.textContent = ''; box.hidden = true;
        const c = { id: 'custom', name: `พิกัด ${ll[0].toFixed(4)}, ${ll[1].toFixed(4)}`, lat: ll[0], lon: ll[1] };
        U.set('custom', c); U.set('place', 'custom');
        sel.querySelector('[value=custom]').textContent = c.name; sel.value = 'custom'; onChange(c);
      });
      if (custom) sel.querySelector('[value=custom]').textContent = custom.name;
      return get();
    },
  };
  window.UI = U;
  // แถบเมนูบนมือถือเลื่อนข้างได้: เลื่อนหน้าปัจจุบันให้เห็น และจางขอบด้านที่ยังมีเมนูซ่อนอยู่
  const navFade = () => {
    const w = document.querySelector('.bar .tabs');
    if (!w) return;
    const cur = w.querySelector('[aria-current=page]');
    if (cur && w.scrollWidth > w.clientWidth) w.scrollLeft = cur.offsetLeft - (w.clientWidth - cur.offsetWidth) / 2;
    const upd = () => {
      w.classList.toggle('more-l', w.scrollLeft > 4);
      w.classList.toggle('more-r', w.scrollLeft + w.clientWidth < w.scrollWidth - 4);
    };
    upd(); w.addEventListener('scroll', upd, { passive: true }); addEventListener('resize', upd);
    const g = document.querySelector('.bar a.guide');   // กดดูคู่มือแล้ว เลิกกะพริบ
    if (g) { if (U.get('guideSeen', false)) g.classList.add('seen'); g.addEventListener('click', () => U.set('guideSeen', true)); }
    const hov = w.querySelector('.hov');   // แถบไฮไลต์เลื่อนตามเมาส์
    if (hov) { w.addEventListener('pointerover', e => { const a = e.target.closest('a'); if (!a) return; hov.style.width = a.offsetWidth + 'px'; hov.style.transform = `translateX(${a.offsetLeft}px)`; hov.style.opacity = 1; });
      w.addEventListener('pointerleave', () => { hov.style.opacity = 0; }); }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', navFade); else navFade();
})();
/* แสงวาบเมื่อกดปุ่ม */
(function () {
  const sel = 'button:not(.pc),.btn';
  document.addEventListener('pointerdown', e => { const b = e.target.closest && e.target.closest(sel); if (!b) return; b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); });
  document.addEventListener('animationend', e => { if (e.animationName === 'btnpop') e.target.classList.remove('pop'); });
})();

/* แปลงเวลา (เช่น 04:15) ในหน้าให้แสดงแบบนาฬิกาดิจิทัล */
(function () {
  const RE = /\b([01]?\d|2[0-3]):([0-5]\d)\b/g, SKIP = /^(SCRIPT|STYLE|TEXTAREA|INPUT|SELECT|OPTION|svg|text|tspan|title)$/;
  const ok = n => { for (let e = n.parentNode; e && e !== document.body; e = e.parentNode) { if (SKIP.test(e.nodeName) || (e.classList && e.classList.contains('clk'))) return false; } return true; };
  function wrap(root) {
    if (!root || root.nodeType === 1 && SKIP.test(root.nodeName)) return;
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), list = [];
    if (root.nodeType === 3) list.push(root); else while (tw.nextNode()) list.push(tw.currentNode);
    for (const t of list) {
      const s = t.nodeValue; RE.lastIndex = 0; if (!RE.test(s) || !ok(t)) continue;
      const f = document.createDocumentFragment(); let last = 0; RE.lastIndex = 0; let m;
      while ((m = RE.exec(s))) {
        if (m.index > last) f.append(s.slice(last, m.index));
        const hh = m[1].padStart(2, '0'), sp = document.createElement('span');
        sp.className = 'clk'; sp.dataset.g = '88:88'; sp.setAttribute('aria-label', hh + ':' + m[2]);
        sp.innerHTML = `${hh}<span class="cl">:</span>${m[2]}`; f.append(sp); last = m.index + m[0].length;
      }
      if (last < s.length) f.append(s.slice(last));
      t.parentNode.replaceChild(f, t);
    }
  }
  const start = () => { wrap(document.body);
    new MutationObserver(rs => { for (const r of rs) { if (r.type === 'characterData') wrap(r.target); else for (const n of r.addedNodes) if (!(n.classList && n.classList.contains('clk'))) wrap(n); } })
      .observe(document.body, { childList: true, subtree: true, characterData: true }); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
