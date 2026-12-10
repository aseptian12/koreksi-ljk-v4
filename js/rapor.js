/* ===== rapor.js — Lembar Rapor (format "Aplikasi Nilai Rapor" Excel) =====
   Meniru sheet PKN / B. Sunda: Nilai 1–5 sumatif harian (LM) + rata-rata, asesmen sumatif + rata-rata, ASTS, ASAS,
   Nilai Akhir (Rapor) + konversi ke rentang harapan, rekap absen S/I/A → nilai kehadiran, sikap, keaktifan,
   nilai akhir rapor berbobot persen, dan peringkat. Bagian murni (tanpa DOM) agar mudah diuji. */
(function () {
  'use strict';
  const L = window.L, R = (L.rapor = {});
  const r2 = x => Math.round(x * 100) / 100;
  const num = v => (v === '' || v == null || isNaN(+v)) ? null : +v;
  const rata = a => { const b = a.filter(x => typeof x === 'number' && isFinite(x)); return b.length ? b.reduce((t, x) => t + x, 0) / b.length : null; };

  /** Kelompok kolom pada lembar rapor. */
  R.GRUP = [
    { k: 'LM', t: 'Nilai Asli Sumatif Harian (LM)', r: 'Rata-rata Nilai Sumatif Harian', n: 'Nilai' },
    { k: 'ASM', t: 'Nilai Asli Asesmen Sumatif', r: 'Rata-rata Nilai Asesmen Sumatif', n: 'Nilai' },
    { k: 'ASTS', t: 'ASTS', r: null, n: 'ASTS' },
    { k: 'ASAS', t: 'ASAS', r: null, n: 'ASAS' }
  ];
  /** Tabel konversi (sheet "KETERANGAN SIKAP DAN KEAKTIFAN"). */
  R.SIKAP = { A: { t: 'Sangat Baik', v: 90 }, B: { t: 'Baik', v: 85 }, C: { t: 'Cukup', v: 80 }, D: { t: 'Perlu Bimbingan', v: 70 }, E: { t: 'Perlu Pendampingan Intensif', v: 60 } };
  R.AKTIF = { 4: { t: 'Sangat Aktif', v: 100 }, 3: { t: 'Aktif', v: 90 }, 2: { t: 'Kurang Aktif', v: 80 }, 1: { t: 'Tidak Aktif', v: 70 } };

  R.ATUR_DEFAULT = {
    bobotGrup: { LM: 1, ASM: 1, ASTS: 1, ASAS: 1 },          // Nilai Akhir (Rapor) = rata-rata berbobot kelompok yang terisi
    konversi: true, jaga: true,                               // konversi min–maks ke rentang harapan; jaga = tidak pernah menurunkan nilai siswa
    harapan: { tinggi: 95, rendah: 75 },
    persen: { rapor: 100, hadir: 0, sikap: 0, aktif: 0 }     // bobot nilai akhir rapor (%)
  };
  /** Gabungkan pengaturan tersimpan dengan bawaan (aman terhadap data lama/kosong). */
  R.atur = function (a) {
    a = a || {}; const d = R.ATUR_DEFAULT, n = x => (x === '' || x == null || isNaN(+x)) ? null : +x;
    const g = Object.assign({}, d.bobotGrup, a.bobotGrup || {}), h = Object.assign({}, d.harapan, a.harapan || {}), p = Object.assign({}, d.persen, a.persen || {});
    Object.keys(g).forEach(k => { g[k] = Math.max(0, n(g[k]) == null ? d.bobotGrup[k] : n(g[k])); });
    Object.keys(p).forEach(k => { p[k] = Math.max(0, n(p[k]) == null ? d.persen[k] : n(p[k])); });
    h.tinggi = Math.min(100, Math.max(0, n(h.tinggi) == null ? 95 : n(h.tinggi))); h.rendah = Math.min(100, Math.max(0, n(h.rendah) == null ? 75 : n(h.rendah)));
    return { bobotGrup: g, harapan: h, persen: p, konversi: a.konversi !== false, jaga: a.jaga !== false, kelompok: Object.assign({}, a.kelompok || {}) };
  };

  /** Tebakan kelompok dari nama komponen (dipakai bila belum dipilih guru). */
  R.tebakKelompok = function (nama) {
    const s = String(nama || '').toLowerCase();
    if (/\basts\b|\buts\b|\bpts\b|tengah semester/.test(s)) return 'ASTS';
    if (/\basas\b|\buas\b|\bpas\b|akhir semester|\bpat\b|akhir tahun/.test(s)) return 'ASAS';
    if (/asesmen sumatif|sumatif akhir|\bsas\b|\bsa\b/.test(s) && !/harian/.test(s)) return 'ASM';
    return 'LM';
  };
  R.kelompokDari = (atur, k) => { const g = (atur && atur.kelompok && atur.kelompok[k.id]) || ''; return ['LM', 'ASM', 'ASTS', 'ASAS'].indexOf(g) >= 0 ? g : R.tebakKelompok(k.nama); };

  /** Nilai kehadiran — rumus kolom V Excel: rata-rata tiga skor (S, I, A); sel kosong dianggap 100. */
  R.kehadiran = function (s, i, a) {
    const S = num(s), I = num(i), A = num(a);
    const ns = S == null ? 100 : S < 5 ? 100 : S < 7 ? 95 : S < 10 ? 85 : 75;
    const ni = I == null ? 100 : I < 3 ? 100 : I < 7 ? 90 : I < 10 ? 80 : 70;
    const na = A == null ? 100 : A < 1 ? 95 : A < 3 ? 85 : A < 5 ? 75 : 65;
    return (ns + ni + na) / 3;
  };

  /** Konversi min–maks: ((tinggi − rendah) / (maks − min)) × (v − min) + rendah. */
  R.konversi = function (v, mn, mx, rendah, tinggi, jaga) {
    if (v == null) return null;
    let out = (mx > mn) ? ((tinggi - rendah) / (mx - mn)) * (v - mn) + rendah : v;
    if (jaga) out = Math.max(out, v);
    return Math.min(100, Math.max(0, out));
  };

  /**
   * ctx: { siswa[], komponen[] (tanpa AKHIR), atur, input: { siswaId: {s,i,a,sikap,aktif} }, H: hasil L.nilai.hitung(), kkm }
   * keluaran: { grup:{LM:[k..],...}, rows[], qMin, qMax, atur }
   */
  R.hitung = function (ctx) {
    const atur = R.atur(ctx.atur), grup = { LM: [], ASM: [], ASTS: [], ASAS: [] };
    ctx.komponen.forEach(k => { grup[R.kelompokDari(atur, k)].push(k); });
    const kkm = +ctx.kkm || 0, input = ctx.input || {};
    const rows = ctx.siswa.map((s, i) => {
      const hr = ctx.H.rows[i], v = k => (hr.c[k.id] && hr.c[k.id].kat != null) ? hr.c[k.id].kat : null, g = {};
      ['LM', 'ASM', 'ASTS', 'ASAS'].forEach(n => { g[n] = rata(grup[n].map(v)); });
      let sw = 0, sj = 0; ['LM', 'ASM', 'ASTS', 'ASAS'].forEach(n => { if (g[n] != null) { sw += atur.bobotGrup[n]; sj += atur.bobotGrup[n] * g[n]; } });
      const q = sw > 0 ? sj / sw : (g.LM != null || g.ASM != null || g.ASTS != null || g.ASAS != null ? rata([g.LM, g.ASM, g.ASTS, g.ASAS]) : null);
      const x = input[s.id] || {}, adaAbsen = ['s', 'i', 'a'].some(f => num(x[f]) != null);
      const sikap = R.SIKAP[String(x.sikap || '').toUpperCase()] || null, aktif = R.AKTIF[String(x.aktif || '')] || null;
      return { s, hr, g, q, absen: { s: num(x.s), i: num(x.i), a: num(x.a) }, hadir: R.kehadiran(x.s, x.i, x.a), adaAbsen, sikap: x.sikap || '', sikapV: sikap ? sikap.v : null, aktif: x.aktif || '', aktifV: aktif ? aktif.v : null, r: null, akhir: null, rank: null, tuntas: false };
    });
    const qs = rows.map(r => r.q).filter(q => q != null && q > 0), qMax = qs.length ? Math.max.apply(null, qs) : null, qMin = qs.length ? Math.min.apply(null, qs) : null;
    const P = atur.persen;
    rows.forEach(r => {
      r.r = r.q == null ? null : (atur.konversi && qMax != null ? R.konversi(r.q, qMin, qMax, atur.harapan.rendah, atur.harapan.tinggi, atur.jaga) : r.q);
      // Nilai akhir rapor: Σ(persen × komponen) ÷ Σ persen komponen yang terisi (komponen kosong tidak dihitung nol → tidak merugikan siswa)
      let sp = 0, sv = 0; [[P.rapor, r.r], [P.hadir, r.hadir], [P.sikap, r.sikapV], [P.aktif, r.aktifV]].forEach(p => { if (p[1] != null && p[0] > 0) { sp += p[0]; sv += p[0] * p[1]; } });
      // Siswa yang belum punya satu pun nilai akademik tidak diberi nilai akhir (kehadiran/sikap saja tidak cukup)
      r.akhir = r.r == null ? null : (sp > 0 ? sv / sp : r.r);
      r.tuntas = r.akhir != null && r2(r.akhir) >= kkm;
    });
    // Peringkat: nilai akhir tertinggi = 1; nilai sama → ASAS lebih tinggi didahulukan (seperti kolom Peringkat Excel), selain itu peringkat sama
    const bd = r => r2(r.akhir);
    rows.forEach(r => {
      if (r.akhir == null) return;
      r.rank = 1 + rows.filter(o => o.akhir != null && (bd(o) > bd(r) || (bd(o) === bd(r) && (o.g.ASAS || 0) > (r.g.ASAS || 0)))).length;
    });
    const aa = rows.filter(r => r.akhir != null);
    return { atur, grup, rows, qMin, qMax, rataKelas: aa.length ? r2(aa.reduce((t, r) => t + r.akhir, 0) / aa.length) : null, tuntas: aa.filter(r => r.tuntas).length, terisi: aa.length, totalPersen: P.rapor + P.hadir + P.sikap + P.aktif };
  };
})();
