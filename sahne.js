(() => {
  'use strict';

  const $ = (s) => document.querySelector(s);
  const tuval = $('#sahne');
  const c = tuval.getContext('2d');
  const sayfalar = [...document.querySelectorAll('#sayfalar section')];
  const ipucu = $('#sil'), gezinti = $('#gezinti'), geri = $('#geri'), ileri = $('#ileri'), ses = $('#ses');
  const azHareket = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Geceden yeni yılın ilk sabahına giden gökyüzü (üst, orta, ufuk)
  const GECE = [[17, 28, 50], [33, 53, 86], [70, 95, 128]];
  const SABAH = [[45, 56, 100], [88, 86, 134], [240, 178, 150]];
  const TOPRAK_GECE = [13, 22, 36], TOPRAK_SABAH = [44, 40, 68];

  const TAU = Math.PI * 2;
  const sikistir = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ara = (a, b, t) => a + (b - a) * t;
  const renk = (a, b, t, alfa = 1) =>
    `rgba(${a.map((v, i) => Math.round(ara(v, b[i], t))).join(',')},${alfa})`;
  const yumusat = (t) => t * t * (3 - 2 * t);
  const rastgele = (a, b) => a + Math.random() * (b - a);
  const tuvalYap = (w, h) => {
    const t = document.createElement('canvas');
    t.width = Math.max(1, Math.round(w)); t.height = Math.max(1, Math.round(h));
    return t;
  };

  let G, Y, oran, genis;
  let maske, m, cam, k1, k2, k3;
  let damlalar = [], suzulen = [], isiklar = [], yagmur = [], sicramalar = [];
  let buyume = 0, hedef = 0, aktif = -1;
  let camAlfa = 1, silindi = false;
  let izgara = new Set();
  const IZ_X = 12, IZ_Y = 20;

  // "Yağmur" yazısı, parmakla tek çizgi yazılmış gibi
  const HARFLER = [
    'M0 20 C0 48 8 60 24 60 C40 60 48 46 49 20 L49 20 C50 70 48 110 38 128 C30 142 12 140 8 126',
    'M104 66 C90 50 66 60 66 82 C66 106 94 106 103 82 L105 62 C102 86 102 102 116 99',
    'M168 66 C154 50 130 60 130 82 C130 106 158 106 167 82 L169 62 C170 96 170 116 162 130 C153 144 134 140 131 126',
    'M134 34 C140 48 158 48 164 32',
    'M190 62 L191 101 M191 80 C194 56 215 54 215 76 L215 101 M215 80 C218 56 240 54 240 76 C240 92 239 102 249 99',
    'M268 62 C266 84 265 102 279 102 C292 102 300 88 301 62 L301 62 C300 86 300 102 313 99',
    'M331 62 L332 101 M332 82 C335 66 345 58 358 65',
  ];
  let yaziNoktalari = [], yazilan = 0, yaziBasla = 0;

  function yaziHazirla() {
    const olcek = Math.min(G * 0.74, 560) / 358;
    const x0 = (G - 358 * olcek) / 2, y0 = Y * 0.38 - 80 * olcek;
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    yaziNoktalari = [];
    for (const harf of HARFLER) {
      for (const parca of harf.match(/M[^M]+/g)) {
        p.setAttribute('d', parca.trim());
        const u = p.getTotalLength();
        for (let i = 0; i <= u; i += 2) {
          const n = p.getPointAtLength(i);
          yaziNoktalari.push({ x: x0 + n.x * olcek, y: y0 + n.y * olcek, bas: i === 0, r: olcek * 4.7 });
        }
      }
    }
  }

  function boyutla() {
    oran = Math.min(devicePixelRatio || 1, 2);
    G = innerWidth; Y = innerHeight; genis = G >= 900 && G > Y;
    tuval.width = G * oran; tuval.height = Y * oran;

    maske = tuvalYap(G, Y); m = maske.getContext('2d');
    cam = tuvalYap(G * oran, Y * oran);
    k1 = tuvalYap(G / 4, Y / 4); k2 = tuvalYap(G / 12, Y / 12); k3 = tuvalYap(G / 30, Y / 30);
    m.fillStyle = '#fff'; m.fillRect(0, 0, G, Y);
    izgara.clear();
    yaziHazirla(); yazilan = 0;

    const alan = G * Y;
    yagmur = Array.from({ length: sikistir(alan / 3600, 70, 260) | 0 }, () => {
      const z = Math.random();
      return { x: rastgele(-40, G + 40), y: rastgele(0, Y), z, h: ara(520, 1050, z), u: ara(9, 26, z) };
    });
    damlalar = Array.from({ length: sikistir(alan / 5200, 45, 150) | 0 }, () => ({
      x: rastgele(0, G), y: rastgele(0, Y), r: 0.8 + Math.random() ** 3 * 4,
    }));
    isiklar = Array.from({ length: genis ? 26 : 15 }, () => ({
      x: Math.random(), y: rastgele(0.63, 0.735), r: rastgele(5, 17),
      renk: Math.random() < 0.72 ? '255,205,140' : '255,170,150', f: rastgele(0, TAU),
    }));
    suzulen = []; sicramalar = [];
  }

  // ---- Sahne ----
  const zeminY = (x) => Y * 0.865 + Math.sin(x / G * 3 + 0.6) * Y * 0.012;

  function gokyuzu(t) {
    const s = yumusat(buyume);
    const g = c.createLinearGradient(0, 0, 0, Y * 0.86);
    g.addColorStop(0, renk(GECE[0], SABAH[0], s));
    g.addColorStop(0.58, renk(GECE[1], SABAH[1], s));
    g.addColorStop(1, renk(GECE[2], SABAH[2], s));
    c.fillStyle = g; c.fillRect(0, 0, G, Y);

    // Uzaktaki tepeler
    c.fillStyle = renk([30, 47, 74], [104, 86, 124], s);
    c.beginPath(); c.moveTo(0, Y);
    for (let x = 0; x <= G + 8; x += 8) {
      c.lineTo(x, Y * 0.735 - Math.sin(x / G * 4.2 + 1) * Y * 0.022 - Math.sin(x / G * 9) * Y * 0.007);
    }
    c.lineTo(G, Y); c.fill();

    // Uzak evlerin ışıkları, sabaha doğru söner
    for (const i of isiklar) {
      const a = (0.34 + 0.07 * Math.sin(t * 0.7 + i.f)) * (1 - s * 0.85);
      const x = i.x * G, y = i.y * Y + Y * 0.045;
      const g = c.createRadialGradient(x, y, 0, x, y, i.r);
      g.addColorStop(0, `rgba(${i.renk},${a * 1.5})`);
      g.addColorStop(0.55, `rgba(${i.renk},${a * 0.8})`);
      g.addColorStop(1, `rgba(${i.renk},0)`);
      c.fillStyle = g;
      c.beginPath(); c.arc(x, y, i.r, 0, TAU); c.fill();
    }
  }

  function toprak() {
    c.fillStyle = renk(TOPRAK_GECE, TOPRAK_SABAH, yumusat(buyume));
    c.beginPath(); c.moveTo(0, Y);
    for (let x = 0; x <= G + 8; x += 8) c.lineTo(x, zeminY(x));
    c.lineTo(G, Y); c.fill();
  }

  function yagmurCiz(dt) {
    const s = yumusat(buyume);
    c.lineCap = 'round';
    for (let kat = 0; kat < 2; kat++) {
      c.beginPath();
      for (const d of yagmur) {
        if ((d.z > 0.55 ? 1 : 0) !== kat) continue;
        const hiz = d.h * ara(1, 0.72, s);
        d.y += hiz * dt; d.x -= hiz * 0.07 * dt;
        if (d.y > zeminY(d.x) + d.z * Y * 0.09) {
          if (kat && Math.random() < 0.5) sicramalar.push({ x: d.x, y: d.y, o: 0 });
          d.y = rastgele(-120, -10); d.x = rastgele(0, G + 60);
        }
        c.moveTo(d.x, d.y); c.lineTo(d.x + d.u * 0.07, d.y - d.u);
      }
      c.lineWidth = kat ? 1.3 : 0.8;
      c.strokeStyle = renk([190, 212, 240], [255, 232, 218], s, kat ? 0.42 : 0.24);
      c.stroke();
    }
    c.lineWidth = 1;
    sicramalar = sicramalar.filter((d) => (d.o += dt * 2.6) < 1);
    for (const d of sicramalar) {
      c.strokeStyle = renk([190, 212, 240], [255, 226, 210], s, 0.4 * (1 - d.o));
      c.beginPath(); c.ellipse(d.x, d.y, 1 + d.o * 9, 0.5 + d.o * 2.6, 0, 0, TAU); c.stroke();
    }
  }

  // ---- Kokina ----
  // yon: dalın yana açılması, boy: göreli uzunluk, gec: büyümeye başlama sırası
  const DALLAR = [
    { yon: -0.62, boy: 0.74, gec: 0.16 }, { yon: 0.66, boy: 0.7, gec: 0.2 },
    { yon: -0.33, boy: 0.93, gec: 0.08 }, { yon: 0.36, boy: 0.9, gec: 0.11 },
    { yon: 0.02, boy: 1.04, gec: 0 },
  ];

  function dikenliYaprak(x, y, aci, boy, ton) {
    if (boy < 1) return;
    const s = yumusat(buyume), en = boy * 0.2;
    c.save(); c.translate(x, y); c.rotate(aci);
    const ciz = (yan) => {
      c.beginPath(); c.moveTo(0, 0);
      c.bezierCurveTo(boy * 0.18, en * 1.25 * yan, boy * 0.6, en * 1.05 * yan, boy, 0);
      c.closePath(); c.fill();
    };
    // Işık alan ve gölgede kalan iki yarı, yaprağın orta damarını kendiliğinden çizer
    c.fillStyle = renk([44, 98, 78], [70, 128, 84], s, 1); ciz(-1);
    c.fillStyle = renk([25, 66, 58], [36, 88, 66], s, 1); ciz(1);
    if (ton) { c.fillStyle = 'rgba(10,30,40,.24)'; ciz(-1); ciz(1); }
    c.restore();
  }

  function tane(x, y, r) {
    if (r < 0.4) return;
    const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.05, x, y, r);
    g.addColorStop(0, '#ff8d7c'); g.addColorStop(0.28, '#e2323a'); g.addColorStop(1, '#94101f');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    c.fillStyle = 'rgba(255,240,232,.85)';
    c.beginPath(); c.arc(x - r * 0.34, y - r * 0.4, r * 0.15, 0, TAU); c.fill();
  }

  function kokina(t) {
    const s = yumusat(buyume);
    const tamBoy = genis ? Y * 0.52 : Math.min(Y * 0.315, G * 0.74);
    const x0 = genis ? G * 0.75 : G * 0.5, y0 = zeminY(x0) + Y * 0.012;

    // Sabah ışığı dalların arkasında toplanır
    if (s > 0.02) {
      const r = tamBoy * 1.15, gy = y0 - tamBoy * 0.72;
      const g = c.createRadialGradient(x0, gy, 0, x0, gy, r);
      g.addColorStop(0, `rgba(255,222,196,${0.4 * s})`); g.addColorStop(1, 'rgba(255,222,196,0)');
      c.fillStyle = g; c.fillRect(x0 - r, gy - r, r * 2, r * 2);
    }

    DALLAR.forEach((d, sira) => {
      const b = yumusat(sikistir((buyume + 0.1 - d.gec) / 0.72));
      if (b <= 0) return;
      const boy = tamBoy * d.boy * b;
      const ruzgar = azHareket ? 0 : (Math.sin(t * 0.8 + sira) * 0.6 + Math.sin(t * 1.6 + sira * 2) * 0.25) * boy * 0.022;
      const bx = x0 + d.yon * tamBoy * 0.07;
      const ux = bx + d.yon * boy * 0.72 + ruzgar, uy = y0 - boy * (1 - Math.abs(d.yon) * 0.16);
      const kx = bx + d.yon * boy * 0.12, ky = y0 - boy * 0.55;
      const nokta = (u) => ({
        x: (1 - u) ** 2 * bx + 2 * (1 - u) * u * kx + u * u * ux,
        y: (1 - u) ** 2 * y0 + 2 * (1 - u) * u * ky + u * u * uy,
      });
      const egim = (u) => Math.atan2(2 * (1 - u) * (ky - y0) + 2 * u * (uy - ky), 2 * (1 - u) * (kx - bx) + 2 * u * (ux - kx));

      c.strokeStyle = renk([40, 78, 66], [58, 92, 66], s);
      c.lineWidth = ara(1.8, tamBoy * 0.014, b); c.lineCap = 'round';
      c.beginPath(); c.moveTo(bx, y0); c.quadraticCurveTo(kx, ky, ux, uy); c.stroke();

      const arka = sira < 2, yaprakBoy = tamBoy * 0.19;
      for (let i = 0; i < 11; i++) {
        const u = 0.24 + i * 0.076, n = nokta(u), yan = i % 2 ? 1 : -1;
        const buyu = yumusat(sikistir((b - u * 0.72 + 0.12) / 0.3));
        dikenliYaprak(n.x, n.y, egim(u) + yan * ara(0.95, 0.6, u), yaprakBoy * buyu * (1 + Math.sin(i * 3.1 + sira) * 0.12), arka);
      }

      // Uçta yelpaze yapraklar, aralarında kızaran taneler
      const uc = yumusat(sikistir((b - 0.3) / 0.6)), e = egim(1);
      for (let i = -3; i <= 3; i++) dikenliYaprak(ux, uy, e + i * 0.5, yaprakBoy * 1.02 * uc, arka);
      for (let i = 0; i < 9; i++) {
        const olgun = yumusat(sikistir((buyume - 0.36 - d.gec * 0.7 - i * 0.03) / 0.26));
        const a = i * 2.4 + sira, r = tamBoy * 0.026 * Math.sqrt(i) * 1.12;
        tane(ux + Math.cos(a) * r, uy + Math.sin(a) * r, tamBoy * 0.03 * olgun);
      }
    });
  }

  // ---- Buğulu cam ----
  function sil(x, y, r) {
    m.globalCompositeOperation = 'destination-out';
    const g = m.createRadialGradient(x, y, r * 0.55, x, y, r);
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    m.fillStyle = g; m.beginPath(); m.arc(x, y, r, 0, TAU); m.fill();
  }

  function yaziYaz(simdi) {
    if (yazilan >= yaziNoktalari.length || silindi) return;
    const sure = 3300;
    const sinir = azHareket ? yaziNoktalari.length
      : sikistir((simdi - yaziBasla - 700) / sure) * yaziNoktalari.length;
    m.globalCompositeOperation = 'destination-out';
    m.lineCap = 'round'; m.strokeStyle = 'rgba(0,0,0,.93)';
    for (; yazilan < sinir; yazilan++) {
      const n = yaziNoktalari[yazilan], o = yaziNoktalari[n.bas ? yazilan : yazilan - 1];
      m.lineWidth = n.r * 2;
      m.beginPath(); m.moveTo(o.x, o.y); m.lineTo(n.x, n.y + 0.01); m.stroke();
    }
    if (yazilan >= yaziNoktalari.length) {
      ipucu.classList.add('acik');
      // Yazının alt uçlarından birkaç damla süzülür
      if (!azHareket) for (const pay of [0.13, 0.47, 0.72, 0.93]) {
        const n = yaziNoktalari[(yaziNoktalari.length * pay) | 0];
        suzulen.push({ x: n.x, y: n.y, r: rastgele(2, 3), h: rastgele(8, 18), son: n.y + rastgele(50, 170) });
      }
    }
  }

  function camCiz(dt) {
    if (camAlfa <= 0) return;
    if (!azHareket && !silindi && Math.random() < dt * 0.5) {
      suzulen.push({ x: rastgele(0, G), y: rastgele(-10, Y * 0.6), r: rastgele(1.8, 3.4), h: rastgele(25, 80), son: Y + 20 });
    }
    m.globalCompositeOperation = 'destination-out'; m.lineCap = 'round';
    m.strokeStyle = 'rgba(0,0,0,.8)';
    suzulen = suzulen.filter((d) => {
      const ox = d.x, oy = d.y;
      d.y += d.h * dt * (0.5 + Math.abs(Math.sin(d.y * 0.05))); d.x += Math.sin(d.y * 0.07) * 0.12;
      // Damla geçtiği yerde ince, temiz bir iz bırakır
      m.lineWidth = d.r * 1.7;
      m.beginPath(); m.moveTo(ox, oy); m.lineTo(d.x, d.y); m.stroke();
      if (d.y >= d.son) { damlalar.push({ x: d.x, y: d.y, r: d.r }); return false; }
      return true;
    });

    // Bulanık sahne: küçültüp büyütmek her tarayıcıda çalışan ucuz bir bulanıklıktır
    const kopya = (kaynak, hedefT) => {
      const x = hedefT.getContext('2d'); x.imageSmoothingQuality = 'high';
      x.drawImage(kaynak, 0, 0, hedefT.width, hedefT.height);
    };
    kopya(tuval, k1); kopya(k1, k2); kopya(k2, k3); kopya(k3, k2); kopya(k2, k1);

    const f = cam.getContext('2d');
    f.globalCompositeOperation = 'source-over'; f.globalAlpha = 1;
    f.drawImage(k1, 0, 0, cam.width, cam.height);
    const g = f.createLinearGradient(0, 0, 0, cam.height);
    g.addColorStop(0, 'rgba(158,178,204,.62)');
    g.addColorStop(0.55, 'rgba(190,204,222,.68)');
    g.addColorStop(1, 'rgba(174,190,210,.72)');
    f.fillStyle = g; f.fillRect(0, 0, cam.width, cam.height);
    f.globalCompositeOperation = 'destination-in';
    f.drawImage(maske, 0, 0, cam.width, cam.height);

    c.globalAlpha = camAlfa;
    c.drawImage(cam, 0, 0, G, Y);
    for (const d of [...damlalar, ...suzulen]) {
      const dg = c.createLinearGradient(0, d.y - d.r, 0, d.y + d.r * 1.3);
      dg.addColorStop(0, 'rgba(24,38,62,.5)'); dg.addColorStop(1, 'rgba(236,244,255,.72)');
      c.fillStyle = dg;
      c.beginPath(); c.ellipse(d.x, d.y, d.r, d.r * 1.22, 0, 0, TAU); c.fill();
    }
    c.globalAlpha = 1;
  }

  // ---- Etkileşim ----
  let onceki = null;
  function dokun(x, y) {
    const r = Math.max(34, Math.min(G, Y) * 0.095);
    const o = onceki || { x, y };
    const adim = Math.max(1, Math.ceil(Math.hypot(x - o.x, y - o.y) / (r * 0.25)));
    for (let i = 0; i <= adim; i++) {
      const px = ara(o.x, x, i / adim), py = ara(o.y, y, i / adim);
      sil(px, py, r);
      const gx = G / IZ_X, gy = Y / IZ_Y;
      for (let a = -r; a <= r; a += gx * 0.7) for (let b = -r; b <= r; b += gy * 0.7) {
        const hx = Math.floor((px + a) / gx), hy = Math.floor((py + b) / gy);
        if (a * a + b * b < r * r && hx >= 0 && hy >= 0 && hx < IZ_X && hy < IZ_Y) izgara.add(hx + hy * IZ_X);
      }
    }
    damlalar = damlalar.filter((d) => Math.hypot(d.x - x, d.y - y) > r);
    onceki = { x, y };
    ipucu.classList.remove('acik');
    if (izgara.size > IZ_X * IZ_Y * 0.42) camiAc();
  }

  function camiAc() {
    if (silindi) return;
    silindi = true; onceki = null;
    ipucu.classList.remove('acik');
    setTimeout(() => { ipucu.hidden = true; ipucu.style.display = 'none'; }, 1000);
    document.body.classList.add('acildi');
    setTimeout(() => { gezinti.classList.add('acik'); git(0); }, azHareket ? 0 : 1300);
  }

  tuval.addEventListener('pointerdown', (e) => {
    if (silindi) return;
    tuval.setPointerCapture(e.pointerId); onceki = null; dokun(e.clientX, e.clientY);
  });
  tuval.addEventListener('pointermove', (e) => { if (!silindi && onceki) dokun(e.clientX, e.clientY); });
  const birak = () => {
    if (onceki && !silindi && !azHareket) {
      suzulen.push({ x: onceki.x, y: onceki.y + 24, r: 2.8, h: 34, son: onceki.y + rastgele(90, 240) });
    }
    onceki = null;
  };
  tuval.addEventListener('pointerup', birak);
  tuval.addEventListener('pointercancel', birak);
  ipucu.addEventListener('click', camiAc);

  function git(i) {
    if (i < 0 || i >= sayfalar.length) return;
    aktif = i;
    sayfalar.forEach((s, j) => s.classList.toggle('acik', j === i));
    hedef = sayfalar.length > 1 ? ara(0.12, 1, i / (sayfalar.length - 1)) : 1;
    geri.hidden = i === 0;
    ileri.textContent = i === sayfalar.length - 1 ? 'Baştan oku' : 'Devam et';
  }
  ileri.addEventListener('click', () => git(aktif === sayfalar.length - 1 ? 0 : aktif + 1));
  geri.addEventListener('click', () => git(aktif - 1));
  addEventListener('keydown', (e) => {
    if (!silindi) return;
    if (e.key === 'ArrowRight') git(aktif + 1);
    if (e.key === 'ArrowLeft') git(aktif - 1);
  });

  // ---- Ses: dosya indirmeden, tarayıcıda üretilen yağmur ----
  let sesB, kazanc;
  ses.addEventListener('click', () => {
    if (!sesB) {
      sesB = new (window.AudioContext || window.webkitAudioContext)();
      const n = sesB.sampleRate * 4, tampon = sesB.createBuffer(2, n, sesB.sampleRate);
      for (let k = 0; k < 2; k++) {
        const v = tampon.getChannelData(k); let son = 0;
        for (let i = 0; i < n; i++) {
          const b = Math.random() * 2 - 1;
          son = (son + 0.03 * b) / 1.03;
          v[i] = son * 1.6 + b * 0.09 + (Math.random() < 0.0006 ? b * 0.35 : 0);
        }
      }
      const kaynak = sesB.createBufferSource(); kaynak.buffer = tampon; kaynak.loop = true;
      const suz = sesB.createBiquadFilter(); suz.type = 'lowpass'; suz.frequency.value = 5200;
      kazanc = sesB.createGain(); kazanc.gain.value = 0;
      kaynak.connect(suz).connect(kazanc).connect(sesB.destination); kaynak.start();
    }
    const ac = ses.getAttribute('aria-pressed') !== 'true';
    ses.setAttribute('aria-pressed', ac);
    ses.textContent = ac ? 'Sesi kapat' : 'Sesi aç';
    sesB.resume();
    kazanc.gain.setTargetAtTime(ac ? 0.32 : 0, sesB.currentTime, 0.5);
  });
  document.addEventListener('visibilitychange', () => {
    if (sesB) document.hidden ? sesB.suspend() : sesB.resume();
  });

  // ---- Döngü ----
  let eski = 0;
  function kare(simdi) {
    const dt = Math.min(0.05, (simdi - eski) / 1000 || 0.016); eski = simdi;
    const t = simdi / 1000;
    if (!yaziBasla) yaziBasla = simdi;
    // Sayfa değişince kokina acele etmeden büyür
    buyume = azHareket ? hedef : buyume + (hedef - buyume) * (1 - Math.exp(-dt * 0.95));
    if (silindi) camAlfa = Math.max(0, camAlfa - dt / (azHareket ? 0.01 : 1.9));
    c.setTransform(oran, 0, 0, oran, 0, 0);
    gokyuzu(t); toprak(); kokina(t); yagmurCiz(azHareket ? 0 : dt);
    yaziYaz(simdi); camCiz(dt);
    requestAnimationFrame(kare);
  }

  let sonG = 0;
  addEventListener('resize', () => {
    // Mobilde adres çubuğu gizlenince silinen buğu geri gelmesin
    if (!silindi && innerWidth === sonG && Math.abs(innerHeight - Y) < 130) return;
    sonG = innerWidth; boyutla();
  });
  boyutla(); sonG = G;
  requestAnimationFrame(kare);
})();
