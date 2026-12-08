// hilal.js — คำนวณการมองเห็นจันทร์เสี้ยว (ฮิลาล) + ปฏิทินฮิจเราะห์แบบคำนวณ
// ใช้ได้ทั้งในเบราว์เซอร์ (window.Hilal) และ Node (require('./hilal.js')(Astronomy))
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory;
  else root.Hilal = factory(root.Astronomy);
})(this, function (A) {
  'use strict';
  const TZ = 7;                       // เวลาประเทศไทย UTC+7
  const RAD = Math.PI / 180, DEG = 180 / Math.PI;
  const HOUR = 3600e3, DAY = 86400e3;
  const MOON_R_KM = 1737.4, AU_KM = 149597870.7;

  const observer = (lat, lon) => new A.Observer(lat, lon, 0);
  // เที่ยงวันตามเวลาไทยของวันที่ y-m-d (เป็น Date แบบ UTC)
  const localNoon = (y, m, d) => new Date(Date.UTC(y, m - 1, d, 12 - TZ));

  // ตำแหน่งบนท้องฟ้าแบบท็อปโพเซนทริก; refr=true รวมการหักเหของบรรยากาศ
  function horiz(body, t, obs, refr) {
    const eq = A.Equator(body, t, obs, true, true);
    const h = A.Horizon(t, obs, eq.ra, eq.dec, refr ? 'normal' : null);
    return { alt: h.altitude, az: h.azimuth, distKm: eq.dist * AU_KM };
  }
  // มุมห่างระหว่างสองจุดบนท้องฟ้า (องศา)
  function sep(a, b) {
    const c = Math.sin(a.alt * RAD) * Math.sin(b.alt * RAD) +
      Math.cos(a.alt * RAD) * Math.cos(b.alt * RAD) * Math.cos((a.az - b.az) * RAD);
    return Math.acos(Math.max(-1, Math.min(1, c))) * DEG;
  }
  // จันทร์ดับ (conjunction) ครั้งล่าสุดก่อนเวลา t
  function prevNewMoon(t) {
    let nm = A.SearchMoonPhase(0, A.MakeTime(new Date(t.date.getTime() - 32 * DAY)), 35);
    for (;;) {
      const nx = A.SearchMoonPhase(0, nm.AddDays(1), 35);
      if (!nx || nx.ut > t.ut) return nm;
      nm = nx;
    }
  }
  function nextNewMoon(date) { return A.SearchMoonPhase(0, A.MakeTime(date), 35); }

  // เกณฑ์ Odeh (2004): ARCV เทียบกับเส้นโค้งตามความกว้างเสี้ยว W (ลิปดา)
  const odehCurve = W => 7.1651 - 6.3226 * W + 0.7319 * W * W - 0.1018 * W * W * W;
  function odehZone(V) {
    if (V >= 5.65) return 'A';
    if (V >= 2) return 'B';
    if (V >= -0.96) return 'C';
    return 'D';
  }

  // ผลรวมของค่ำหนึ่ง: y,m,d = วันที่ (ตามเวลาไทย) ที่ออกไปดูจันทร์ตอนพลบค่ำ
  // eyeH = ความสูงสายตาเหนือระดับน้ำทะเล (ม.) มีผลต่อเวลาตก (เส้นขอบฟ้าต่ำลง)
  function evening(y, m, d, lat, lon, eyeH) {
    eyeH = eyeH || 0;
    const obs = observer(lat, lon);
    const noon = A.MakeTime(localNoon(y, m, d));
    const sunsetStd = A.SearchRiseSet(A.Body.Sun, obs, -1, noon, 1, 0);  // ตะวันตกมาตรฐาน (ขอบฟ้าอุดมคติ)
    if (!sunsetStd) return null;
    const sunset = eyeH > 0 ? A.SearchRiseSet(A.Body.Sun, obs, -1, noon, 1, eyeH) : sunsetStd;
    const from = sunsetStd.AddDays(-0.25);
    const moonsetStd = A.SearchRiseSet(A.Body.Moon, obs, -1, from, 1.2, 0);
    const moonset = eyeH > 0 ? A.SearchRiseSet(A.Body.Moon, obs, -1, from, 1.2, eyeH) : moonsetStd;
    const t = sunsetStd;
    const sunA = horiz(A.Body.Sun, t, obs, false), moonA = horiz(A.Body.Moon, t, obs, false);
    const moonR = horiz(A.Body.Moon, t, obs, true);
    const nm = prevNewMoon(t);
    const ageH = (t.ut - nm.ut) * 24;
    const lagMin = moonsetStd ? (moonsetStd.ut - t.ut) * 1440 : NaN;
    const illum = A.Illumination(A.Body.Moon, t).phase_fraction;
    const arcl = sep(sunA, moonA);
    // Odeh ประเมินที่ "เวลาดีที่สุด" Tb = ตะวันตก + 4/9 ของช่วงห่างระหว่างตะวันตกกับจันทร์ตก (Yallop 1997)
    let odeh = null;
    if (lagMin > 0) {
      const tb = t.AddDays(lagMin * 4 / 9 / 1440);
      const s = horiz(A.Body.Sun, tb, obs, false), mo = horiz(A.Body.Moon, tb, obs, false);
      const ARCL = sep(s, mo), ARCV = mo.alt - s.alt;
      const SD = Math.asin(MOON_R_KM / mo.distKm) * DEG * 60;   // รัศมีปรากฏ (ลิปดา)
      const W = SD * (1 - Math.cos(ARCL * RAD));
      const V = ARCV - odehCurve(W);
      odeh = { best: tb, ARCL, ARCV, W, V, zone: odehZone(V) };
    }
    const mabims = moonA.alt >= 3 && arcl >= 6.4;
    const dip = 1.76 / 60 * Math.sqrt(eyeH);                       // มุมกดของขอบฟ้า (องศา)
    let level;                                                     // ระดับคำตัดสินอย่างง่าย
    if (ageH < 0 || !(lagMin > 0)) level = 'none';
    else level = { A: 'eye', B: 'hard', C: 'scope', D: 'none' }[odeh.zone];
    return {
      obs, sunset, sunsetStd, moonset, moonsetStd, newMoon: nm, ageH, lagMin, illum,
      moonAlt: moonA.alt, moonAltApparent: moonR.alt, moonAz: moonA.az, sunAz: sunA.az,
      arcl, daz: moonA.az - sunA.az, odeh, mabims, danjon: arcl >= 7, dip, level,
    };
  }

  // ตำแหน่งดวงอาทิตย์/ดวงจันทร์ (มีการหักเห) ณ เวลาใดๆ สำหรับวาดภาพ
  function positions(t, obs) {
    return { sun: horiz(A.Body.Sun, t, obs, true), moon: horiz(A.Body.Moon, t, obs, true),
      illum: A.Illumination(A.Body.Moon, t).phase_fraction };
  }

  // ---------- ปฏิทินฮิจเราะห์แบบตาราง (tabular / Kuwaiti, epoch 16 ก.ค. 622 จูเลียน) ----------
  // เป็นการคำนวณทางคณิตศาสตร์ อาจคลาดจากวันที่ประกาศจริง (ซึ่งอิงการดูจันทร์) ได้ 1–2 วัน
  const EPOCH = 1948439.5;
  const gregToJD = (y, m, d) => Date.UTC(y, m - 1, d) / DAY + 2440587.5;
  function jdToGreg(jd) { const dt = new Date((jd - 2440587.5) * DAY); return [dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate()]; }
  const hijriToJD = (y, m, d) => d + Math.ceil(29.5 * (m - 1)) + (y - 1) * 354 + Math.floor((3 + 11 * y) / 30) + EPOCH - 1;
  function jdToHijri(jd) {
    jd = Math.floor(jd) + 0.5;
    const y = Math.floor((30 * (jd - EPOCH) + 10646) / 10631);
    const m = Math.min(12, Math.ceil((jd - (29 + hijriToJD(y, 1, 1))) / 29.5) + 1);
    const d = jd - hijriToJD(y, m, 1) + 1;
    return [y, m, d];
  }
  const gregToHijri = (y, m, d) => jdToHijri(gregToJD(y, m, d));
  const hijriToGreg = (y, m, d) => jdToGreg(hijriToJD(y, m, d));

  return { TZ, evening, positions, prevNewMoon, nextNewMoon, observer, localNoon, odehCurve, odehZone, sep,
    gregToHijri, hijriToGreg, gregToJD, jdToGreg };
});
