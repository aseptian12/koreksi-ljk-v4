/* ===== leger.js — Leger Nilai per kelas (semua mapel), terintegrasi Pengolahan Nilai =====
   Nilai tiap mapel = nilai akhir dari Pengolahan Nilai (komponen LJK/manual + katrol). */
(function () {
  'use strict';
  const L = window.L, $ = L.$, esc = L.esc, ic = L.ic, P = (L.page = L.page || {}), N = L.nilai, G = (L.leger = {});
  const r2 = x => Math.round(x * 100) / 100;
  const fx = x => (x == null || !isFinite(x)) ? '–' : String(r2(x));
  const urutNama = a => a.slice().sort((x, y) => String(x.nama).localeCompare(String(y.nama)));

  /* ---------- Perhitungan murni ---------- */
  /** ctx: { siswa[], mapel[], komponen[], manual[], hasil[], ljk[], kkm, semua } */
  G.hitung = function (ctx) {
    const kkm = +ctx.kkm || 0, S = ctx.siswa, cols = [];
    ctx.mapel.forEach(m => {
      const ks = ctx.komponen.filter(k => k.mapelId === m.id && k.sumber !== 'AKHIR');
      if (!ks.length && !ctx.semua) return;
      const akhir = ctx.komponen.find(k => k.mapelId === m.id && k.sumber === 'AKHIR') || null;
      const H = ks.length ? N.hitung({ siswa: S, komponen: ks, akhir, hasil: ctx.hasil, ljk: ctx.ljk, manual: ctx.manual, kkm }) : null;
      // Bila Lembar Rapor mapel ini sudah diatur, nilai mapel di leger = Nilai Akhir (Rapor) dari Lembar Rapor (konversi, kehadiran, sikap, keaktifan)
      const aturR = ctx.rapor && ctx.rapor.atur && ctx.rapor.atur[m.id];
      if (H && aturR && L.rapor) {
        const inp = {}; ((ctx.rapor.siswa || {})[m.id] || []).forEach(x => { inp[x.siswaId] = x; });
        const RP = L.rapor.hitung({ siswa: S, komponen: ks, atur: aturR, input: inp, H, kkm });
        H.rows.forEach((r, i) => { const a = RP.rows[i].akhir; r.akhir = a == null ? null : r2(a); r.tuntas = r.akhir != null && r.akhir >= kkm; });
        H.dariRapor = true;
      }
      cols.push({ m, nKomp: ks.length, H });
    });
    const rows = S.map((s, i) => {
      const v = cols.map(c => c.H ? c.H.rows[i].akhir : null), ada = v.filter(x => x != null), jml = ada.reduce((t, x) => t + x, 0);
      return { s, v, jml: r2(jml), rata: ada.length ? r2(jml / ada.length) : null, tdk: ada.filter(x => x < kkm).length, lengkap: cols.length > 0 && ada.length === cols.length, rank: null };
    });
    // Peringkat berdasarkan rata-rata (mapel yang belum terisi tidak dihitung nol → tidak merugikan siswa); nilai sama = peringkat sama
    const urut = rows.filter(r => r.rata != null).sort((a, b) => b.rata - a.rata);
    urut.forEach((r, i) => { r.rank = i > 0 && r.rata === urut[i - 1].rata ? urut[i - 1].rank : i + 1; });
    const stat = cols.map((c, j) => {
      const a = rows.map(r => r.v[j]).filter(x => x != null);
      return { n: a.length, rata: a.length ? r2(a.reduce((t, x) => t + x, 0) / a.length) : null, max: a.length ? Math.max.apply(null, a) : null, min: a.length ? Math.min.apply(null, a) : null, tuntas: a.filter(x => x >= kkm).length };
    });
    const rr = rows.filter(r => r.rata != null);
    return { cols, rows, stat, kkm, rataKelas: rr.length ? r2(rr.reduce((t, r) => t + r.rata, 0) / rr.length) : null, tuntasSemua: rr.filter(r => r.tdk === 0).length, nTerisi: rr.length };
  };

  /* ---------- Penyimpanan data TTD (per peramban) ---------- */
  const KEY = 'ljk_leger_ttd';
  const bacaTtd = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } };
  const simpanTtd = o => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { /* abaikan */ } };

  function kelasBoleh() {
    const u = (L.S && L.S.user) || {}, semua = L.S.d.kelas || [];
    return u.peran === 'admin' ? semua : semua.filter(k => (u.kelasDiampu || []).indexOf(k.id) >= 0);
  }

  /* ---------- Halaman ---------- */
  P.leger = {
    view(a) {
      const bol = kelasBoleh(); let kid = a[0];
      if (!bol.some(k => k.id === kid)) kid = (bol.find(k => (L.S.d.ujian || []).some(u => u.kelasId === k.id)) || bol[0] || {}).id;
      this.kid = kid;
      const head = L.pageHead('Rekap semua mata pelajaran · rapor', 'Leger Nilai', 'Rekap nilai akhir seluruh mapel per kelas, langsung dari Pengolahan Nilai (nilai LJK, input/impor manual, dan katrol ikut terhitung).',
        '<button class="btn" data-a="xls">' + ic('xls') + ' Unduh Excel</button><button class="btn pri" data-a="pdf">' + ic('dl') + ' Cetak PDF</button>');
      if (!bol.length) return head + L.kosong('users', 'Belum ada kelas', 'Anda belum diberi akses ke kelas mana pun. Hubungi Administrator.');
      const t = bacaTtd();
      return head + '<div class="card flat mb"><div class="fbar"><select class="in" id="lk" aria-label="Kelas" style="width:auto;min-width:170px">' + L.opt(bol, 'id', 'nama', kid) + '</select><label class="small row" style="gap:6px"><input type="checkbox" id="lsemua"> Tampilkan mapel tanpa nilai</label><span class="grow"></span><button class="btn" data-a="refresh">' + ic('refresh') + ' Muat ulang</button></div>' +
        '<details class="mt"><summary class="small"><b>Data tanda tangan pada cetakan</b> (disimpan di peramban ini)</summary><div class="g2 mt" style="display:grid;gap:10px"><div><label class="f">Kota / tempat</label><input class="in" id="t_kota" value="' + esc(t.kota || '') + '" placeholder="mis. Jombang"></div><div><label class="f">Tanggal cetak</label><input class="in" type="date" id="t_tgl" value="' + esc(t.tgl || new Date().toISOString().slice(0, 10)) + '"></div><div><label class="f">Kepala sekolah</label><input class="in" id="t_kep" value="' + esc(t.kep || '') + '"></div><div><label class="f">NIP kepala sekolah</label><input class="in" id="t_nkep" value="' + esc(t.nkep || '') + '"></div><div><label class="f">Wali kelas</label><input class="in" id="t_wali" value="' + esc(t.wali || '') + '" placeholder="(otomatis dari data kelas bila kosong)"></div><div><label class="f">NIP wali kelas</label><input class="in" id="t_nwali" value="' + esc(t.nwali || '') + '"></div></div></details></div><div id="lbox"><div class="empty"><span class="spin"></span><b>Memuat leger…</b></div></div>';
    },
    async mount() {
      const kid = this.kid; if (!kid) return;
      $('#lk').onchange = () => { location.hash = '#/leger/' + encodeURIComponent($('#lk').value); };
      let D = null, M = null;
      const siswa = () => urutNama(L.d.siswaKelas(kid)), kkm = () => +L.d.set().kkm || 0;
      const hitung = () => { M = G.hitung({ siswa: siswa(), mapel: L.S.d.mapel || [], komponen: D.komponen, manual: D.manual, hasil: D.hasil, ljk: D.ljk, rapor: D.rapor, kkm: kkm(), semua: !!($('#lsemua') && $('#lsemua').checked) }); return M; };
      this.model = () => ({ M, D, kid });
      const muat = async () => { try { D = await L.api('nilai.leger', { kelasId: kid }); return true; } catch (e) { if ($('#lbox')) $('#lbox').innerHTML = '<div class="note err">' + ic('warn') + '<div>' + esc(e.message) + '</div></div>'; return false; } };
      const ttd = () => { const o = { kota: $('#t_kota').value.trim(), tgl: $('#t_tgl').value, kep: $('#t_kep').value.trim(), nkep: $('#t_nkep').value.trim(), wali: $('#t_wali').value.trim(), nwali: $('#t_nwali').value.trim() }; simpanTtd(o); return o; };
      const gambar = () => {
        const box = $('#lbox'); if (!box) return; const m = hitung(), S = siswa(), K = kkm();
        const kp = (c, ik, lb, v, s) => '<div class="kpi ' + c + '"><div><div class="lb">' + lb + '</div><div class="v">' + v + '</div><div class="s">' + s + '</div></div><div class="ico">' + ic(ik, 22) + '</div></div>';
        if (!S.length) { box.innerHTML = L.kosong('users', 'Kelas belum memiliki siswa', 'Tambahkan siswa di Master Data.'); return; }
        if (!m.cols.length) { box.innerHTML = L.kosong('file', 'Belum ada nilai di kelas ini', 'Buat komponen nilai per mata pelajaran di menu Pengolahan Nilai, lalu leger akan terisi otomatis.', '<a class="btn pri" href="#/nilai/' + encodeURIComponent(kid) + '">' + ic('edit') + ' Buka Pengolahan Nilai</a>'); return; }
        const nMapelAll = (L.S.d.mapel || []).length;
        let h = '<div class="g4 mb" style="display:grid;gap:12px">' + kp('pri', 'users', 'Siswa', S.length, 'kelas ' + esc(L.d.namaKelas(kid))) + kp('sky', 'book', 'Mata pelajaran', m.cols.length, 'dari ' + nMapelAll + ' mapel terdaftar') + kp('ok', 'trend', 'Rata-rata kelas', fx(m.rataKelas), 'rata-rata nilai akhir semua mapel') + kp('warn', 'checkc', 'Tuntas semua mapel', m.tuntasSemua + ' / ' + m.nTerisi, 'KKM ' + K) + '</div>';
        h += '<div class="card pad0"><div class="tw"><table class="t" id="tleg"><thead><tr><th>No</th><th>Nama siswa</th>' + m.cols.map(c => '<th class="right"><a href="#/nilai/' + encodeURIComponent(kid) + '/' + encodeURIComponent(c.m.id) + '" title="Buka Pengolahan Nilai ' + esc(c.m.nama) + '" style="color:inherit;text-decoration:none">' + esc(c.m.kode || c.m.nama) + '</a><div class="tiny" style="text-transform:none;letter-spacing:0;font-weight:500">' + (c.nKomp ? c.nKomp + ' komponen' : 'belum ada') + '</div></th>').join('') + '<th class="right">Jumlah</th><th class="right">Rata-rata</th><th class="right">Rank</th></tr></thead><tbody>' +
          m.rows.map((r, i) => '<tr><td>' + (i + 1) + '</td><td><b>' + esc(r.s.nama) + '</b><div class="tiny muted mono">' + esc(r.s.nis) + '</div></td>' + r.v.map(v => '<td class="right">' + (v == null ? '<span class="muted">—</span>' : '<b' + (v < K ? ' style="color:var(--err,#b91c1c)"' : '') + '>' + fx(v) + '</b>') + '</td>').join('') + '<td class="right">' + fx(r.jml) + '</td><td class="right"><b>' + fx(r.rata) + '</b>' + (r.rata != null && !r.lengkap ? '<div class="tiny muted">belum lengkap</div>' : '') + '</td><td class="right">' + (r.rank == null ? '<span class="muted">—</span>' : '<span class="badge ' + (r.rank <= 3 ? 'ok' : '') + '">' + r.rank + '</span>') + '</td></tr>').join('') +
          ['Rata-rata', 'Tertinggi', 'Terendah'].map((lb, q) => '<tr style="background:var(--bg-soft,#f1f5f9);font-weight:700"><td></td><td>' + lb + '</td>' + m.stat.map(x => '<td class="right">' + fx(q === 0 ? x.rata : q === 1 ? x.max : x.min) + '</td>').join('') + '<td></td><td></td><td></td></tr>').join('') + '</tbody></table></div></div>' +
          '<p class="tiny muted mt">Nilai tiap mapel = nilai akhir dari Pengolahan Nilai (sudah termasuk katrol). Rata-rata dihitung dari mapel yang sudah terisi — mapel kosong <b>tidak dihitung 0</b> — dan peringkat memakai rata-rata. Nilai merah = di bawah KKM (' + K + '). Klik kode mapel untuk membuka Pengolahan Nilai mapel tersebut.</p>';
        box.innerHTML = h;
      };

      /* ---------- Ekspor ---------- */
      const infoKelas = () => { const k = (L.S.d.kelas || []).find(x => x.id === kid) || {}, set = L.d.set(), t = ttd(); return { k, set, t, wali: t.wali || k.waliKelas || '' }; };
      const excel = () => {
        const m = M, I = infoKelas(), n = m.cols.length;
        const rows = [[I.set.namaSekolah || ''], ['LEGER NILAI'], [], ['Kelas', I.k.nama || ''], ['Semester', I.set.semester || ''], ['Tahun Ajaran', I.set.tahunAjaran || ''], ['KKM', m.kkm], ['Jumlah Siswa', m.rows.length], [],
          ['No', 'NIPD', 'Nama Siswa'].concat(m.cols.map(c => c.m.nama), ['Jumlah', 'Rata-rata', 'Peringkat', 'Mapel < KKM', 'Keterangan'])];
        m.rows.forEach((r, i) => rows.push([i + 1, r.s.nis, r.s.nama].concat(r.v.map(v => v == null ? '' : v), [r.jml, r.rata == null ? '' : r.rata, r.rank == null ? '' : r.rank, r.tdk, r.rata == null ? 'Belum ada nilai' : r.lengkap ? '' : 'Belum lengkap'])));
        [['Rata-rata', 'rata'], ['Tertinggi', 'max'], ['Terendah', 'min']].forEach(q => rows.push(['', '', q[0]].concat(m.stat.map(x => x[q[1]] == null ? '' : x[q[1]]), ['', '', '', '', ''])));
        const kmp = [['Mata Pelajaran', 'Komponen', 'Sumber', 'Bobot (%)']]; m.cols.forEach(c => D.komponen.filter(k => k.mapelId === c.m.id && k.sumber !== 'AKHIR').forEach(k => kmp.push([c.m.nama, k.nama, k.sumber === 'LJK' ? 'LJK' : 'Manual', +k.bobot || 0])));
        L.exportBuku('Leger-' + String(I.k.nama || 'kelas').replace(/\s+/g, ''), [{ nama: 'Leger', rows }, { nama: 'Komponen', rows: kmp }]);
        void n;
      };
      const cetak = () => {
        const m = M, I = infoKelas(), R = L.laporan, n = m.cols.length, set = I.set;
        if (!n || !m.rows.length) { L.toast('Belum ada nilai untuk dicetak.', 'warn'); return; }
        const fixed = 3.5 + 8 + 20 + 6 + 6.5 + 4.5 + 5, w = [3.5, 8, 20].concat(m.cols.map(() => (100 - fixed) / n), [6, 6.5, 4.5, 5]);
        const head = '<tr>' + R.k.th('No') + R.k.th('NIPD') + R.k.th('Nama Siswa') + m.cols.map(c => R.k.th(esc(c.m.nama))).join('') + R.k.th('Jumlah') + R.k.th('Rata-rata') + R.k.th('Rank') + R.k.th('&lt; KKM') + '</tr>';
        const rows = m.rows.map((r, i) => '<tr>' + R.k.td(i + 1, 'c') + R.k.td(esc(r.s.nis), 'c') + R.k.td(esc(r.s.nama)) + r.v.map(v => R.k.td(v == null ? '-' : fx(v), 'c' + (v != null && v < m.kkm ? ' mrh b' : ''))).join('') + R.k.td(fx(r.jml), 'c') + R.k.td(r.rata == null ? '-' : fx(r.rata), 'c b') + R.k.td(r.rank == null ? '-' : r.rank, 'c') + R.k.td(r.tdk, 'c') + '</tr>');
        [['Rata-rata', 'rata'], ['Tertinggi', 'max'], ['Terendah', 'min']].forEach(q => rows.push('<tr class="st">' + R.k.td('', 'c') + R.k.td('', 'c') + R.k.td(q[0]) + m.stat.map(x => R.k.td(fx(x[q[1]]), 'c')).join('') + R.k.td('', 'c') + R.k.td('', 'c') + R.k.td('', 'c') + R.k.td('', 'c') + '</tr>'));
        const kop = '<div class="lt-kop"><div class="s">' + esc(String(set.namaSekolah || '').toUpperCase()) + '</div><div class="t">LEGER NILAI</div></div><div class="lt-meta2"><span><b>Kelas</b> : ' + esc(I.k.nama || '') + '</span><span><b>Semester</b> : ' + esc(set.semester || '') + '</span><span><b>Tahun Ajaran</b> : ' + esc(set.tahunAjaran || '') + '</span><span><b>KKM</b> : ' + m.kkm + '</span><span><b>Jumlah Siswa</b> : ' + m.rows.length + '</span></div>';
        const tgl = I.t.tgl ? L.tgl(I.t.tgl) : '', tempat = (I.t.kota ? I.t.kota + ', ' : '') + tgl;
        const ttd = '<table class="lt-ttd"><tr><td>Mengetahui,<br>Kepala Sekolah</td><td></td><td>' + esc(tempat) + '<br>Wali Kelas</td></tr><tr><td class="sp"></td><td></td><td class="sp"></td></tr><tr><td><span class="nm">' + esc(I.t.kep || '................................') + '</span><br>' + (I.t.nkep ? 'NIP. ' + esc(I.t.nkep) : '&nbsp;') + '</td><td></td><td><span class="nm">' + esc(I.wali || '................................') + '</span><br>' + (I.t.nwali ? 'NIP. ' + esc(I.t.nwali) : '&nbsp;') + '</td></tr></table>';
        R.cetak([{ h: kop }, { judul: '', cls: 'leg', w, head, rows }, { h: ttd }], (set.namaSekolah || 'Sekolah') + ' — Leger Nilai Kelas ' + (I.k.nama || ''), { lanskap: true });
      };

      $('#pg').onclick = async e => {
        const t = e.target.closest('button'); if (!t) return;
        if (t.dataset.a === 'refresh') { if (await muat()) gambar(); return; }
        if (t.dataset.a === 'xls') { if (M) excel(); return; }
        if (t.dataset.a === 'pdf') { if (M) { L.toast('Pilih "Simpan sebagai PDF" (kertas A4 lanskap) pada dialog cetak.', 'info', 6000); cetak(); } }
      };
      $('#lsemua').onchange = () => { if (D) gambar(); };
      ['t_kota', 't_tgl', 't_kep', 't_nkep', 't_wali', 't_nwali'].forEach(i => { const el = $('#' + i); if (el) el.onchange = ttd; });
      if (await muat() && $('#lbox')) gambar();
    }
  };
})();
