// southsky.js — สูตรคำนวณร่วมของเว็บ "ท้องฟ้าใต้" (ยกเว้นจันทร์เสี้ยว ซึ่งใช้ hilal/js/hilal.js เดิม)
// ใช้ได้ทั้งในเบราว์เซอร์ (window.SouthSky) และ Node (require('./southsky.js')(Astronomy))
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory;
  else root.SouthSky = factory(root.Astronomy);
})(this, function (A) {
  'use strict';
  const TZ = 7, RAD = Math.PI / 180, DEG = 180 / Math.PI, DAY = 864e5;
  const norm = a => ((a % 360) + 360) % 360;

  // สถานที่ตัวอย่าง: พิกัดโดยประมาณชุดเดียวกับเว็บดูจันทร์เสี้ยว (ไม่ใช่ตำแหน่งศาสนสถาน)
  const PLACES = [
    { id: 'tangkuan', name: 'สงขลา (เขาตังกวน)', lat: 7.206, lon: 100.597 },
    { id: 'pattani', name: 'ตัวเมืองปัตตานี', lat: 6.869, lon: 101.250 },
    { id: 'narathiwat', name: 'ตัวเมืองนราธิวาส', lat: 6.426, lon: 101.823 },
    { id: 'pakbara', name: 'ปากบารา สตูล', lat: 6.861, lon: 99.722 },
    { id: 'pakmeng', name: 'หาดปากเมง ตรัง', lat: 7.505, lon: 99.311 },
    { id: 'aonang', name: 'อ่าวนาง กระบี่', lat: 8.031, lon: 98.822 },
    { id: 'promthep', name: 'แหลมพรหมเทพ ภูเก็ต', lat: 7.762, lon: 98.305 }];

  // กะอ์บะฮ์ (latlong.net: 21.422487, 39.826206)
  const KAABA = { lat: 21.422487, lon: 39.826206 };

  // ทิศจากจุด a ไปจุด b ตามเส้นวงกลมใหญ่ (องศาจากเหนือตามเข็ม)
  function bearing(lat1, lon1, lat2, lon2) {
    const p1 = lat1 * RAD, p2 = lat2 * RAD, dl = (lon2 - lon1) * RAD;
    return norm(Math.atan2(Math.sin(dl) * Math.cos(p2), Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl)) * DEG);
  }
  function distanceKm(lat1, lon1, lat2, lon2) {
    const p1 = lat1 * RAD, p2 = lat2 * RAD, dp = p2 - p1, dl = (lon2 - lon1) * RAD;
    const h = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
    return 2 * 6371.0088 * Math.asin(Math.sqrt(h));
  }
  const qibla = (lat, lon) => ({ az: bearing(lat, lon, KAABA.lat, KAABA.lon), km: distanceKm(lat, lon, KAABA.lat, KAABA.lon) });
  // ส่วนต่างเชิงมุมแบบมีเครื่องหมาย (-180..180)
  const diff = (a, b) => ((a - b + 540) % 360) - 180;

  // ตำแหน่งดวงดาวที่ผู้สังเกตเห็น (มุมเงย, ทิศ) refr=true รวมการหักเหของแสง
  function altaz(body, t, obs, refr) {
    const eq = A.Equator(body, t, obs, true, true);
    const h = A.Horizon(t, obs, eq.ra, eq.dec, refr ? 'normal' : null);
    return { alt: h.altitude, az: h.azimuth, ra: eq.ra, dec: eq.dec };
  }

  // วันที่ดวงอาทิตย์อยู่เหนือกะอ์บะฮ์พอดี (ร็อศดุลกิบลัต): เที่ยงที่มักกะฮ์ซึ่งมุมเดคลิเนชันเท่าละติจูดกะอ์บะฮ์
  function rasdQibla(year) {
    const kaaba = new A.Observer(KAABA.lat, KAABA.lon, 0), out = [];
    for (const [m, d0] of [[5, 15], [7, 5]]) {
      const days = [];
      for (let k = 0; k < 25; k++) {
        const start = A.MakeTime(new Date(Date.UTC(year, m - 1, d0 + k, 6)));
        const tr = A.SearchHourAngle(A.Body.Sun, kaaba, 0, start).time;
        const eq = A.Equator(A.Body.Sun, tr, kaaba, true, true);
        days.push({ t: tr, dec: eq.dec, off: eq.dec - KAABA.lat });
      }
      days.sort((a, b) => Math.abs(a.off) - Math.abs(b.off));
      const best = days[0], second = days[1];
      // ดวงอาทิตย์เคลื่อนผ่านละติจูดกะอ์บะฮ์ระหว่างสองวันนี้ หยิบมาทั้งสองวันตามที่ประกาศทั่วไป
      out.push({ month: m, days: [best, second].sort((a, b) => a.t.ut - b.t.ut) });
    }
    return out;
  }

  // ทิศดวงอาทิตย์ขึ้น/ตกทุกวันของปี ที่ขอบฟ้าสูง hz องศา (ภูเขาหรือสิ่งบัง)
  const refr = h => 1 / Math.tan((h + 7.31 / (h + 4.4)) * RAD) / 60;
  const _sy = {};
  function sunYear(lat, lon, hz, year) {
    const key = [lat, lon, hz, year].join();
    if (_sy[key]) return _sy[key];
    const obs = new A.Observer(lat, lon, 0), target = hz - refr(hz) - 0.2667, rise = [], set = [];
    const n = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0 ? 366 : 365;
    for (let d = 0; d < n; d++) {
      const mid = A.MakeTime(new Date(Date.UTC(year, 0, 1 + d) - (TZ) * 36e5)); // เที่ยงคืนเวลาไทย
      for (const [dir, arr] of [[+1, rise], [-1, set]]) {
        const t = A.SearchAltitude(A.Body.Sun, obs, dir, mid, 1, target);
        arr.push(t ? { t: t.date, day: d, az: altaz(A.Body.Sun, t, obs, false).az } : null);
      }
    }
    return (_sy[key] = { rise, set, n });
  }
  // วันที่ทิศดวงอาทิตย์ตรงกับแนว az (ข้ามเส้นนั้นระหว่างสองวันติดกัน)
  function crossings(arr, az) {
    const r = [];
    for (let i = 1; i < arr.length; i++) {
      const a = arr[i - 1], b = arr[i];
      if (!a || !b) continue;
      const da = diff(a.az, az), db = diff(b.az, az);
      if (Math.abs(da) > 20 || Math.abs(db) > 20) continue;
      if (da === 0 || da * db < 0) r.push(Math.abs(da) <= Math.abs(db) ? a : b);
    }
    return r;
  }
  function seasons(year) {
    const s = A.Seasons(year);
    return [['วิษุวัต มี.ค.', s.mar_equinox.date], ['ครีษมายัน มิ.ย.', s.jun_solstice.date], ['ศารทวิษุวัต ก.ย.', s.sep_equinox.date], ['เหมายัน ธ.ค.', s.dec_solstice.date]];
  }
  function alignments(lat, lon, az, hz, year) {
    const c = sunYear(lat, lon, hz, year), back = norm(az + 180), ss = seasons(year), ev = [];
    for (const [arr, dir, kind] of [[c.rise, az, 'ขึ้นตรงแนวด้านหน้า'], [c.set, az, 'ตกตรงแนวด้านหน้า'], [c.rise, back, 'ขึ้นตรงแนวด้านหลัง'], [c.set, back, 'ตกตรงแนวด้านหลัง']])
      for (const x of crossings(arr, dir)) {
        let near = null;
        for (const [nm, d] of ss) { const k = Math.round((x.t - d) / DAY); if (Math.abs(k) <= 7 && (!near || Math.abs(k) < Math.abs(near.k))) near = { nm, k }; }
        ev.push({ kind, t: x.t, day: x.day, near });
      }
    ev.sort((a, b) => a.day - b.day);
    const azs = c.rise.filter(Boolean).map(x => x.az), sz = c.set.filter(Boolean).map(x => x.az);
    return { c, ev, ss, back, riseRange: [Math.min(...azs), Math.max(...azs)], setRange: [Math.min(...sz), Math.max(...sz)] };
  }

  // ท้องฟ้าคืนหนึ่ง: ตะวันตก สนธยา ดวงจันทร์ และดาวเคราะห์ที่ตาเปล่าเห็น
  const PLANETS = [['Mercury', 'ดาวพุธ'], ['Venus', 'ดาวศุกร์'], ['Mars', 'ดาวอังคาร'], ['Jupiter', 'ดาวพฤหัสบดี'], ['Saturn', 'ดาวเสาร์']];
  function night(y, m, d, lat, lon) {
    const obs = new A.Observer(lat, lon, 0);
    const noon = A.MakeTime(new Date(Date.UTC(y, m - 1, d, 12 - TZ)));
    const find = (body, dir, alt, from) => { const t0 = from || noon; const t = alt == null ? A.SearchRiseSet(body, obs, dir, t0, 1.2) : A.SearchAltitude(body, obs, dir, t0, 1.2, alt); return t ? t.date : null; };
    const sunset = find(A.Body.Sun, -1), dusk = find(A.Body.Sun, -1, -6), dark = find(A.Body.Sun, -1, -18);
    const dawn = find(A.Body.Sun, +1, -18, A.MakeTime(sunset)), sunrise = find(A.Body.Sun, +1, null, A.MakeTime(sunset));
    // สุ่มเวลาทุก 10 นาทีจากตะวันตกถึงตะวันขึ้น; "เห็นได้" = สูงกว่า 10° ขณะดวงอาทิตย์ต่ำกว่า -6° (หมดแสงสนธยา)
    const steps = [];
    for (let t = sunset.getTime(); t <= sunrise.getTime(); t += 6e5) steps.push(A.MakeTime(new Date(t)));
    const sunAlt = steps.map(t => altaz(A.Body.Sun, t, obs, false).alt);
    function track(body) {
      let best = null, from = null, to = null;
      const alt = steps.map((t, i) => {
        const p = altaz(body, t, obs, true);
        if (sunAlt[i] < -6) {
          if (!best || p.alt > best.alt) best = { ...p, t: t.date };
          if (p.alt > 10) { if (!from) from = t.date; to = t.date; }
        }
        return p.alt;
      });
      const con = A.Constellation(best.ra, best.dec);
      return { best, from, to, con: con.name, alt };
    }
    const mt = A.MakeTime(dusk || sunset);
    const moon = { ...track(A.Body.Moon), illum: A.Illumination(A.Body.Moon, mt).phase_fraction, phase: A.MoonPhase(mt),
      rise: find(A.Body.Moon, +1), set: find(A.Body.Moon, -1) };
    const planets = PLANETS.map(([key, th]) => {
      const b = A.Body[key], il = A.Illumination(b, mt);
      return { key, th, mag: il.mag, elong: A.AngleFromSun(b, mt), ...track(b) };
    });
    return { sunset, dusk, dark, dawn, sunrise, steps: steps.map(t => t.date), sunAlt, moon, planets };
  }

  // ปฏิทินดวงจันทร์กับน้ำทะเล: จันทร์ดับ เพ็ญ ครึ่งดวง และจุดใกล้-ไกลโลก
  function moonEvents(from, days) {
    const until = from.getTime() + days * DAY, ev = [];
    let q = A.SearchMoonQuarter(A.MakeTime(from));
    while (q.time.date.getTime() < until) { ev.push({ type: 'q' + q.quarter, t: q.time.date }); q = A.NextMoonQuarter(q); }
    let ap = A.SearchLunarApsis(A.MakeTime(from));
    while (ap.time.date.getTime() < until) { ev.push({ type: ap.kind === 0 ? 'peri' : 'apo', t: ap.time.date, km: ap.dist_km }); ap = A.NextLunarApsis(ap); }
    return ev.sort((a, b) => a.t - b.t);
  }
  function moonDay(date) {
    const t = A.MakeTime(date);
    return { phase: A.MoonPhase(t), illum: A.Illumination(A.Body.Moon, t).phase_fraction,
      km: A.GeoMoon(t).Length() * 149597870.7 };
  }

  return { TZ, PLACES, KAABA, bearing, distanceKm, qibla, diff, norm, altaz, rasdQibla, sunYear, alignments, seasons, night, moonEvents, moonDay, PLANETS };
});
