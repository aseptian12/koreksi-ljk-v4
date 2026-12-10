/* ===== pages-d.js — halaman Pengolahan Nilai ===== */
(function () {
  'use strict';
  const L = window.L, $ = L.$, esc = L.esc, ic = L.ic, P = (L.page = L.page || {}), N = L.nilai, R = L.rapor;
  const fx = x => (x == null || !isFinite(x)) ? '–' : String(Math.round(x * 100) / 100);
  const urutNama = a => a.slice().sort((x, y) => String(x.nama).localeCompare(String(y.nama)));

  function kelasBoleh() {
    const u = (L.S && L.S.user) || {}, semua = L.S.d.kelas || [];
    return u.peran === 'admin' ? semua : semua.filter(k => (u.kelasDiampu || []).indexOf(k.id) >= 0);
  }
  const metodeTxt = k => {
    const m = N.METODE[k.katrolMetode] || N.METODE.none; if (!k.katrolMetode || k.katrolMetode === 'none') return 'Tanpa katrol';
    const p = []; if (m.a && +k.katrolA) p.push(m.a.replace(/ \(.*\)/, '') + ' ' + k.katrolA); if (m.b && +k.katrolB) p.push(m.b.replace(/ \(.*\)/, '') + ' ' + k.katrolB);
    return m.t + (p.length ? ' · ' + p.join(', ') : '');
  };

  P.nilai = {
    tab: 'rapor',
    view(a) {
      const bol = kelasBoleh(); let kid = a[0], mid = a[1];
      if (!bol.some(k => k.id === kid)) kid = (bol.find(k => (L.S.d.ujian || []).some(u => u.kelasId === k.id)) || bol[0] || {}).id;
      if (!mid || !L.d.mapel(mid)) { const u = (L.S.d.ujian || []).find(x => x.kelasId === kid); mid = (u && u.mapelId) || ((L.S.d.mapel || [])[0] || {}).id; }
      this.kid = kid; this.mid = mid;
      const head = L.pageHead('Modul pengolahan nilai · rapor', 'Pengolahan Nilai', 'Nilai ujian hasil scan LJK masuk otomatis; siswa tanpa LJK dapat diisi manual atau diimpor. Katrol tidak pernah menurunkan nilai siswa.',
        '<button class="btn" data-a="xls">' + ic('xls') + ' Unduh Excel</button><button class="btn pri" data-a="pdf">' + ic('dl') + ' Cetak PDF</button>');
      if (!bol.length) return head + L.kosong('users', 'Belum ada kelas', 'Anda belum diberi akses ke kelas mana pun. Hubungi Administrator.');
      return head + '<div class="card flat mb"><div class="fbar"><select class="in" id="nk" aria-label="Kelas" style="width:auto;min-width:160px">' + L.opt(bol, 'id', 'nama', kid) + '</select><select class="in" id="nm" aria-label="Mata pelajaran" style="width:auto;min-width:200px">' + L.opt(L.S.d.mapel, 'id', 'nama', mid) + '</select><span class="grow"></span><button class="btn" data-a="impor">' + ic('upload') + ' Impor nilai</button><button class="btn" data-a="edit">' + ic('edit') + ' Edit nilai</button><button class="btn pri" data-a="tambah">' + ic('plus') + ' Tambah komponen nilai</button></div></div><div id="nbox"><div class="empty"><span class="spin"></span><b>Memuat nilai…</b></div></div>';
    },
    async mount() {
      const self = this, kid = this.kid, mid = this.mid; if (!kid) return;
      const go = () => { location.hash = '#/nilai/' + encodeURIComponent($('#nk').value) + '/' + encodeURIComponent($('#nm').value); };
      $('#nk').onchange = go; $('#nm').onchange = go;
      let D = null;
      const muat = async () => {
        try { D = await L.api('nilai.muat', { kelasId: kid, mapelId: mid }); } catch (e) { if ($('#nbox')) $('#nbox').innerHTML = '<div class="note err">' + ic('warn') + '<div>' + esc(e.message) + '</div></div>'; return false; }
        return true;
      };
      const siswa = () => urutNama(L.d.siswaKelas(kid)), kkm = () => +L.d.set().kkm || 0;
      const komps = () => D.komponen.filter(k => k.sumber !== 'AKHIR'), akhirRec = () => D.komponen.find(k => k.sumber === 'AKHIR') || null;
      const hitung = () => N.hitung({ siswa: siswa(), komponen: komps(), akhir: akhirRec(), hasil: D.hasil, ljk: D.ljk, manual: D.manual, kkm: kkm() });
      this.ambil = () => ({ D, kid, mid, siswa: siswa(), komps: komps(), akhir: akhirRec(), H: hitung(), kkm: kkm() });

      const sumberBadge = c => c.src === 'LJK' ? '<span class="badge sky" title="Dari scan LJK">LJK</span>' : c.src === 'MANUAL' ? (c.timpa ? '<span class="badge warn" title="Nilai manual menimpa nilai LJK (LJK asli: ' + fx(c.ljkV) + ')">Manual · timpa LJK</span>' : '<span class="badge" title="Input/impor manual">Manual</span>') : c.src === 'PROSES' ? '<span class="badge warn" title="LJK sedang diproses / menunggu verifikasi">' + esc(c.st || 'proses') + '</span>' : '';
      const sel = c => c.raw == null ? '<span class="muted">—</span>' : '<b>' + fx(c.kat) + '</b>' + (c.kat > c.raw + 0.005 ? ' <span class="tiny muted">(' + fx(c.raw) + ')</span>' : '') + '<div style="margin-top:2px">' + sumberBadge(c) + '</div>';

      const gambar = () => {
        const box = $('#nbox'); if (!box) return;
        const K = komps(), S = siswa(), H = hitung(), set = L.d.set(), R = H.ringkas, AK = akhirRec();
        const kp = (c, ik, lb, v, s) => '<div class="kpi ' + c + '"><div><div class="lb">' + lb + '</div><div class="v">' + v + '</div><div class="s">' + s + '</div></div><div class="ico">' + ic(ik, 22) + '</div></div>';
        const nLJK = K.filter(k => k.sumber === 'LJK').length;
        let h = '<div class="g4 mb" style="display:grid;gap:12px">' + kp('pri', 'users', 'Siswa', S.length, 'kelas ' + esc(L.d.namaKelas(kid))) + kp('sky', 'file', 'Komponen nilai', K.length, nLJK + ' dari LJK · ' + (K.length - nLJK) + ' manual') + kp('ok', 'trend', 'Rata-rata nilai akhir', R ? fx(R.meanK) : '–', R ? 'sebelum katrol ' + fx(R.meanR) : 'belum ada nilai') + kp('warn', 'checkc', 'Tuntas (KKM ' + kkm() + ')', R ? R.tuntasK + ' / ' + R.n : '–', R ? 'sebelum katrol ' + R.tuntasR : '') + '</div>';
        h += '<div class="seg mb" role="tablist"><button data-tab="rapor" class="' + (self.tab === 'rapor' ? 'on' : '') + '">Lembar rapor</button><button data-tab="rekap" class="' + (self.tab === 'rekap' ? 'on' : '') + '">Rekap nilai</button><button data-tab="komponen" class="' + (self.tab === 'komponen' ? 'on' : '') + '">Komponen &amp; katrol</button></div>';
        if (self.tab === 'rapor') { h += raporHtml(); }
        else if (self.tab === 'rekap') {
          if (!K.length) h += L.kosong('file', 'Belum ada komponen nilai', 'Tambahkan komponen (mis. Ulangan Harian, UTS, UAS). Komponen dapat ditautkan ke ujian LJK sehingga nilainya masuk otomatis setelah LJK dipindai.', '<button class="btn pri" data-a="tambah">' + ic('plus') + ' Tambah komponen nilai</button>');
          else if (!S.length) h += L.kosong('users', 'Kelas belum memiliki siswa', 'Tambahkan siswa di Master Data.');
          else {
            h += '<div class="card pad0"><div class="tw"><table class="t" id="trek"><thead><tr><th>No</th><th>Nama siswa</th>' + K.map(k => '<th class="right">' + esc(k.nama) + '<div class="tiny" style="text-transform:none;letter-spacing:0">' + (+k.bobot || 0) + '% · ' + (k.sumber === 'LJK' ? 'LJK' : 'Manual') + '</div></th>').join('') + '<th class="right">Nilai akhir</th><th>Status</th><th></th></tr></thead><tbody>' +
              H.rows.map((r, i) => '<tr><td>' + (i + 1) + '</td><td><b>' + esc(r.s.nama) + '</b><div class="tiny muted mono">' + esc(r.s.nis) + '</div></td>' + K.map(k => '<td class="right">' + sel(r.c[k.id]) + '</td>').join('') +
                '<td class="right">' + (r.akhir == null ? '<span class="muted">—</span>' : '<b style="font-size:1.05rem">' + fx(r.akhir) + '</b>' + (r.akhir > r.awal + 0.005 ? '<div class="tiny muted">asli ' + fx(r.awal) + '</div>' : '')) + '</td><td>' + (r.akhir == null ? '<span class="badge">Belum ada nilai</span>' : (r.tuntas ? '<span class="badge ok">Tuntas</span>' : '<span class="badge err">Remedial</span>') + (r.lengkap ? '' : ' <span class="badge warn" title="Ada komponen yang belum terisi — tidak dihitung 0">Belum lengkap</span>')) + '</td><td class="right"><button class="btn sm" data-es="' + r.s.id + '" title="Edit nilai ' + esc(r.s.nama) + '" aria-label="Edit nilai ' + esc(r.s.nama) + '">' + ic('edit', 14) + ' Edit</button></td></tr>').join('') + '</tbody></table></div></div>' +
              '<p class="tiny muted mt">Nilai akhir = Σ(bobot × nilai komponen terkatrol) ÷ Σ bobot komponen yang sudah terisi. Komponen yang belum terisi <b>tidak dihitung 0</b> sehingga tidak merugikan siswa. Angka dalam kurung = nilai asli sebelum katrol.</p>';
          }
        } else {
          h += '<div class="g2" style="display:grid;gap:12px">' + K.map(k => {
            const kol = H.kolRaw[k.id], terisi = kol.filter(x => x.v != null).length, dr = kol.filter(x => x.src === 'LJK').length, uj = k.sumber === 'LJK' ? L.d.ujian(k.ujianId) : null;
            return '<div class="card"><div class="row between"><div><b>' + esc(k.nama) + '</b><div class="tiny muted">' + (k.sumber === 'LJK' ? 'Tautan LJK: ' + (uj ? esc(uj.nama) : 'ujian tidak ditemukan') : 'Input / impor manual') + '</div></div><span class="badge pri">' + (+k.bobot || 0) + '%</span></div>' +
              '<div class="small mt">Terisi <b>' + terisi + '</b> dari ' + S.length + ' siswa' + (k.sumber === 'LJK' ? ' (' + dr + ' dari scan LJK)' : '') + '</div><div class="small muted">Katrol: ' + esc(metodeTxt(k)) + '</div>' +
              '<div class="row wrap mt"><button class="btn sm" data-ed="' + k.id + '">' + ic('edit', 14) + ' Ubah</button><button class="btn sm" data-in="' + k.id + '">' + ic('edit', 14) + ' Input nilai</button><button class="btn sm" data-im="' + k.id + '">' + ic('upload', 14) + ' Impor</button><button class="btn sm" data-kt="' + k.id + '">' + ic('trend', 14) + ' Katrol</button><button class="btn sm dng" data-del="' + k.id + '">' + ic('trash', 14) + '</button></div></div>';
          }).join('') +
            '<div class="card" style="border-style:dashed"><div class="row between"><div><b>Nilai akhir</b><div class="tiny muted">Katrol tambahan pada nilai akhir gabungan</div></div></div><div class="small muted mt">Katrol: ' + esc(AK ? metodeTxt(AK) : 'Tanpa katrol') + '</div><div class="row wrap mt"><button class="btn sm" data-kt="AKHIR">' + ic('trend', 14) + ' Atur katrol nilai akhir</button></div></div></div>' +
            (K.length ? '' : L.kosong('file', 'Belum ada komponen nilai', 'Klik “Tambah komponen nilai”.')) +
            '<div class="note warn mt">' + ic('info') + '<div><b>Jaminan rumus katrol.</b> Semua metode memakai pengaman: nilai terkatrol = <code>maks(nilai asli, hasil rumus)</code> dan tidak pernah melebihi 100. Karena itu tidak ada siswa yang nilainya turun, dan urutan peringkat antarsiswa tidak berubah.</div></div>';
        }
        box.innerHTML = h;
        if (self.tab === 'rapor') raporPasang();
      };

      /* ---------- Dialog: komponen ---------- */
      const formKomp = (rec, grupPra) => {
        const baru = !rec, dipakai = {}, grupAwal = rec ? R.kelompokDari(R.atur(D.rapor && D.rapor.atur), rec) : (grupPra || 'LM'); D.komponen.forEach(k => { if (k.sumber === 'LJK' && (!rec || k.id !== rec.id)) dipakai[k.ujianId] = 1; });
        const ujs = D.ujianTersedia.filter(x => !dipakai[x.id] || (rec && rec.ujianId === x.id));
        const m = L.modal({ title: ic('edit') + ' ' + (baru ? 'Tambah komponen nilai' : 'Ubah komponen nilai'), size: 'w-m',
          body: '<label class="f">Nama komponen <span class="req">*</span></label><input class="in" id="f_nama" value="' + esc(rec ? rec.nama : '') + '" placeholder="mis. Ulangan Harian 1, UTS, Tugas, UAS">' +
            '<label class="f">Sumber nilai</label><select class="in" id="f_src"' + (baru ? '' : ' disabled') + '><option value="LJK"' + (rec && rec.sumber === 'LJK' ? ' selected' : '') + '>Ujian LJK (otomatis dari hasil scan)</option><option value="MANUAL"' + (rec && rec.sumber === 'MANUAL' ? ' selected' : '') + '>Manual (input / impor)</option></select>' +
            '<div id="f_ujw"><label class="f">Tautkan ke ujian</label><select class="in" id="f_uj">' + (ujs.length ? L.opt(ujs, 'id', x => x.nama + (x.tanggal ? ' (' + L.tgl(x.tanggal, true) + ')' : ''), rec ? rec.ujianId : '') : '<option value="">(tidak ada ujian untuk kelas &amp; mapel ini)</option>') + '</select><div class="tiny muted">Siswa yang LJK-nya sudah dipindai terisi otomatis. Siswa tanpa LJK dapat diisi manual.</div></div>' +
            '<label class="f">Kolom pada Lembar Rapor</label><select class="in" id="f_grup">' + R.GRUP.map(g => '<option value="' + g.k + '"' + (g.k === grupAwal ? ' selected' : '') + '>' + esc(g.k === 'LM' ? 'Sumatif Harian (LM)' : g.k === 'ASM' ? 'Asesmen Sumatif' : g.k) + '</option>').join('') + '</select><div class="tiny muted">Menentukan kolom tampil nilai ini pada Lembar Rapor.</div>' +
            '<label class="f">Bobot (%)</label><input class="in" id="f_bobot" type="number" min="0" max="1000" step="1" value="' + (rec ? rec.bobot : 20) + '"><div class="tiny muted">Bobot dibandingkan antarkomponen (tidak harus berjumlah 100).</div><div id="ferr"></div>',
          footer: '<button class="btn" data-close>Batal</button><button class="btn pri" id="ok">Simpan</button>' });
        const tampil = () => { m.$('#f_ujw').style.display = m.$('#f_src').value === 'LJK' ? '' : 'none'; }; tampil(); m.$('#f_src').onchange = tampil;
        m.$('#ok').onclick = async () => {
          const src = m.$('#f_src').value;
          const r = { id: rec ? rec.id : '', kelasId: kid, mapelId: mid, nama: m.$('#f_nama').value.trim(), sumber: src, ujianId: src === 'LJK' ? m.$('#f_uj').value : '', bobot: +m.$('#f_bobot').value || 0, katrolMetode: rec ? rec.katrolMetode : 'none', katrolA: rec ? rec.katrolA : 0, katrolB: rec ? rec.katrolB : 0 };
          if (!r.nama) { m.$('#ferr').innerHTML = '<div class="note err">Nama komponen wajib diisi.</div>'; return; }
          if (src === 'LJK' && !r.ujianId) { m.$('#ferr').innerHTML = '<div class="note err">Pilih ujian yang akan ditautkan.</div>'; return; }
          L.btnBusy(m.$('#ok'), true);
          try { const rec2 = await L.api('nilai.komponen.simpan', r); const at = R.atur(D.rapor && D.rapor.atur); at.kelompok[rec2.id] = m.$('#f_grup').value; await L.api('rapor.atur.simpan', { kelasId: kid, mapelId: mid, atur: at }); m.close(); L.toast('Komponen disimpan.', 'ok'); if (await muat()) gambar(); } catch (e) { L.btnBusy(m.$('#ok'), false); m.$('#ferr').innerHTML = '<div class="note err">' + esc(e.message) + '</div>'; }
        };
      };

      /* ---------- Dialog: katrol (dengan pratinjau) ---------- */
      const formKatrol = id => {
        const akhir = id === 'AKHIR', kom = akhir ? (akhirRec() || { sumber: 'AKHIR', katrolMetode: 'none', katrolA: 0, katrolB: 0, kelasId: kid, mapelId: mid }) : D.komponen.find(k => k.id === id);
        const H = hitung(), S = siswa();
        const rawKol = () => akhir ? H.rows.map(r => r.antara) : H.kolRaw[id].map(x => x.v);
        const awalKol = akhir ? H.rows.map(r => r.awal) : rawKol();
        const opsi = Object.keys(N.METODE).map(k => '<option value="' + k + '"' + (kom.katrolMetode === k ? ' selected' : '') + '>' + N.METODE[k].t + '</option>').join('');
        const m = L.modal({ title: ic('trend') + ' Katrol — ' + esc(akhir ? 'Nilai akhir' : kom.nama), size: 'w-l',
          body: '<label class="f">Metode katrol</label><select class="in" id="k_m">' + opsi + '</select><div class="tiny muted" id="k_d"></div>' +
            '<div class="g2" style="display:grid;gap:10px"><div id="k_aw"><label class="f" id="k_al"></label><input class="in" type="number" min="0" max="100" step="0.5" id="k_a" value="' + (+kom.katrolA || 0) + '"></div><div id="k_bw"><label class="f" id="k_bl"></label><input class="in" type="number" min="0" max="100" step="0.5" id="k_b" value="' + (+kom.katrolB || 0) + '"></div></div>' +
            '<div class="note ok mt" id="k_ok">' + ic('checkc') + '<div>Tidak ada nilai yang turun.</div></div><div id="k_sum" class="small mt"></div><div class="tw mt" style="max-height:280px;overflow:auto"><table class="t"><thead><tr><th>Siswa</th><th class="right">Sebelum</th><th class="right">Sesudah</th><th class="right">Selisih</th></tr></thead><tbody id="k_tb"></tbody></table></div><div id="ferr"></div>',
          footer: '<button class="btn" data-close>Batal</button><button class="btn pri" id="ok">Simpan katrol</button>' });
        const pratinjau = () => {
          const mt = m.$('#k_m').value, def = N.METODE[mt];
          m.$('#k_d').textContent = def.d; m.$('#k_aw').style.display = def.a ? '' : 'none'; m.$('#k_bw').style.display = def.b ? '' : 'none'; m.$('#k_al').textContent = def.a || ''; m.$('#k_bl').textContent = def.b || '';
          const vals = rawKol(), kat = N.katrol(mt, +m.$('#k_a').value, +m.$('#k_b').value, vals, kkm()), rg = N.ringkas(vals, kat, kkm());
          m.$('#k_ok').style.display = rg && rg.turun ? 'none' : '';
          m.$('#k_sum').innerHTML = rg ? 'Rata-rata <b>' + fx(rg.meanR) + '</b> → <b>' + fx(rg.meanK) + '</b> · terendah ' + fx(rg.minR) + ' → ' + fx(rg.minK) + ' · tertinggi ' + fx(rg.maxR) + ' → ' + fx(rg.maxK) + ' · <b>' + rg.naik + '</b> siswa naik (maks +' + fx(rg.naikMaks) + ') · tuntas ' + rg.tuntasR + ' → <b>' + rg.tuntasK + '</b> dari ' + rg.n + (rg.n > 1 && rg.maxR !== rg.minR && rg.maxK === rg.minK ? '<div class="note warn mt">' + ic('warn') + '<div>Semua nilai menjadi sama. Naikkan <b>nilai tertinggi baru</b> (atau turunkan nilai terendah baru) agar perbedaan antarsiswa tetap terlihat.</div></div>' : '') : '<span class="muted">Belum ada nilai pada komponen ini untuk dipratinjau.</span>';
          m.$('#k_tb').innerHTML = S.map((s, i) => vals[i] == null ? '' : '<tr><td>' + esc(s.nama) + '</td><td class="right">' + fx(vals[i]) + '</td><td class="right"><b>' + fx(kat[i]) + '</b></td><td class="right ' + (kat[i] > vals[i] ? 'oktx' : 'muted') + '">' + (kat[i] > vals[i] + 0.005 ? '+' + fx(kat[i] - vals[i]) : '0') + '</td></tr>').join('');
        };
        m.el.addEventListener('input', pratinjau); m.el.addEventListener('change', pratinjau); pratinjau();
        m.$('#ok').onclick = async () => {
          const r = Object.assign({}, kom, { id: akhir ? (kom.id || '') : kom.id, kelasId: kid, mapelId: mid, katrolMetode: m.$('#k_m').value, katrolA: +m.$('#k_a').value || 0, katrolB: +m.$('#k_b').value || 0 });
          L.btnBusy(m.$('#ok'), true);
          try { await L.api('nilai.komponen.simpan', r); m.close(); L.toast('Katrol disimpan.', 'ok'); if (await muat()) gambar(); } catch (e) { L.btnBusy(m.$('#ok'), false); m.$('#ferr').innerHTML = '<div class="note err">' + esc(e.message) + '</div>'; }
        };
      };

      /* ---------- Navigasi ala Excel untuk kolom input nilai: panah, Enter ↓, tempel dari Excel ---------- */
      const excelNav = m => {
        const tb = () => m.el.querySelector('tbody');
        const posisi = inp => { const tr = inp.closest('tr'), td = inp.closest('td'); return { r: [...tr.parentElement.children].indexOf(tr), c: [...tr.children].indexOf(td) }; };
        const di = (r, c) => { const tr = tb().children[r]; const td = tr && tr.children[c]; return td ? td.querySelector('.nv:not(:disabled)') : null; };
        const pindah = (inp, dr, dc) => { const rows = tb().children; let { r, c } = posisi(inp); for (let n = 0; n < 500; n++) { r += dr; c += dc; if (r < 0 || r >= rows.length || c < 0 || c >= rows[r].children.length) return false; const t = di(r, c); if (t) { t.focus(); t.select(); return true; } } return false; };
        m.el.addEventListener('keydown', e => {
          const t = e.target; if (!t.classList || !t.classList.contains('nv')) return;
          if (e.key === 'Enter') { e.preventDefault(); if (!pindah(t, e.shiftKey ? -1 : 1, 0) && m.$('#ok')) m.$('#ok').focus(); }
          else if (e.key === 'ArrowDown') { e.preventDefault(); pindah(t, 1, 0); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); pindah(t, -1, 0); }
          else if (e.key === 'ArrowRight' && t.selectionStart === t.value.length) { if (pindah(t, 0, 1)) e.preventDefault(); }
          else if (e.key === 'ArrowLeft' && t.selectionEnd === 0) { if (pindah(t, 0, -1)) e.preventDefault(); }
        }, true);
        m.el.addEventListener('paste', e => {
          const t = e.target; if (!t.classList || !t.classList.contains('nv')) return;
          const txt = (e.clipboardData || window.clipboardData).getData('text'); if (!/[\t\n]/.test(txt.replace(/\n$/, ''))) return;
          e.preventDefault(); const p0 = posisi(t); let n = 0;
          txt.replace(/\r/g, '').replace(/\n$/, '').split('\n').forEach((row, i) => row.split('\t').forEach((v, k) => { const inp = di(p0.r + i, p0.c + k); if (inp) { inp.value = v.trim(); n++; } }));
          L.toast(n + ' sel ditempel. Periksa lalu simpan.', 'ok');
        });
      };

      /* ---------- Dialog: input nilai manual ---------- */
      const inputNilai = id => {
        const k = D.komponen.find(x => x.id === id), H = hitung(), S = siswa(), man = {}; D.manual.forEach(x => { if (x.komponenId === id) man[x.siswaId] = x; });
        const m = L.modal({ title: ic('edit') + ' Input nilai — ' + esc(k.nama), size: 'w-l',
          body: '<div class="tiny muted mb">' + (k.sumber === 'LJK' ? 'Siswa yang LJK-nya sudah dipindai terisi otomatis. Kosongkan kolom = memakai nilai LJK; isi kolom = menimpa nilai LJK (mis. koreksi guru) atau mengisi siswa tanpa LJK. ' : '') + 'Kosongkan kolom untuk menghapus nilai. Rentang 0–100; boleh koma/titik.</div><div class="tw" style="max-height:60vh;overflow:auto"><table class="t"><thead><tr><th>No</th><th>Nama siswa</th><th class="right">Dari LJK</th><th style="width:160px">Nilai manual</th></tr></thead><tbody>' +
            S.map((s, i) => { const x = H.kolRaw[id][i], lj = x.src === 'LJK' ? x.v : x.ljkV; return '<tr><td>' + (i + 1) + '</td><td>' + esc(s.nama) + '<div class="tiny muted mono">' + esc(s.nis) + '</div></td><td class="right">' + (lj != null ? '<b>' + fx(lj) + '</b> <span class="badge sky">LJK</span>' : (x.src === 'PROSES' ? sumberBadge(x) : '<span class="muted">—</span>')) + '</td><td><input class="in nv" inputmode="decimal" data-s="' + s.id + '" data-awal="' + (man[s.id] ? man[s.id].nilai : '') + '" value="' + (man[s.id] ? man[s.id].nilai : '') + '"' + (lj != null ? ' placeholder="LJK ' + fx(lj) + '"' : '') + ' aria-label="Nilai ' + esc(s.nama) + '"></td></tr>'; }).join('') + '</tbody></table></div><div id="ferr"></div>',
          footer: '<button class="btn" data-close>Batal</button><button class="btn pri" id="ok">Simpan nilai</button>' });
        excelNav(m);
        m.$('#ok').onclick = async () => {
          const rows = m.$$('.nv:not(:disabled)').filter(x => x.value.trim() !== x.dataset.awal).map(x => ({ siswaId: x.dataset.s, nilai: x.value.trim().replace(',', '.') }));
          const salah = rows.find(r => r.nilai !== '' && (isNaN(+r.nilai) || +r.nilai < 0 || +r.nilai > 100)); if (salah) { m.$('#ferr').innerHTML = '<div class="note err">Nilai harus angka 0–100.</div>'; return; }
          if (!rows.length) { m.close(); return; }
          L.btnBusy(m.$('#ok'), true);
          try { const r = await L.api('nilai.simpan', { komponenId: id, rows }); m.close(); L.toast(r.disimpan + ' nilai disimpan' + (r.dihapus ? ', ' + r.dihapus + ' dihapus' : '') + '.', 'ok'); if (await muat()) gambar(); } catch (e) { L.btnBusy(m.$('#ok'), false); m.$('#ferr').innerHTML = '<div class="note err">' + esc(e.message) + '</div>'; }
        };
      };

      /* ---------- Dialog: impor ---------- */
      const impor = id0 => {
        if (!komps().length) { L.toast('Tambahkan komponen nilai terlebih dahulu.', 'warn'); formKomp(null); return; }
        let k = komps().find(x => x.id === id0) || komps().find(x => x.sumber === 'MANUAL') || komps()[0]; const S = siswa(); let tabel = [], hasil = null; const id = () => k.id;
        const punyaLJK = sid => k.sumber === 'LJK' && (D.hasil || []).some(h => h.ujianId === k.ujianId && h.siswaId === sid);
        const m = L.modal({ title: ic('upload') + ' Impor nilai', size: 'w-l',
          body: '<label class="f">Impor ke komponen</label><select class="in" id="im_k">' + komps().map(x => '<option value="' + x.id + '"' + (x.id === k.id ? ' selected' : '') + '>' + esc(x.nama) + ' — ' + (x.sumber === 'LJK' ? 'LJK (siswa tanpa LJK / timpa)' : 'Manual') + '</option>').join('') + '</select><label class="small" id="im_tmw" style="display:' + (k.sumber === 'LJK' ? 'block' : 'none') + ';margin:6px 0"><input type="checkbox" id="im_tm"> Timpa juga nilai siswa yang sudah punya nilai dari scan LJK</label><div class="note warn mt">' + ic('info') + '<div>Berkas CSV / Excel (.xlsx) dengan kolom <b>NIS</b> (atau Nama) dan <b>Nilai</b>. <a href="#" id="tpl">Unduh templat berisi daftar siswa kelas ini</a>.</div></div><label class="f">Pilih berkas</label><input class="in" type="file" id="im_f" accept=".csv,.txt,.tsv,.xlsx,.xls"><label class="f">…atau tempel dari Excel / Sheets</label><textarea class="in" id="im_t" rows="4" placeholder="NIS&#9;Nama&#9;Nilai"></textarea><div id="im_map" class="mt"></div><div id="im_prev" class="mt"></div><div id="ferr"></div>',
          footer: '<button class="btn" data-close>Batal</button><button class="btn pri" id="ok" disabled>Terapkan nilai</button>' });
        m.$('#tpl').onclick = e => { e.preventDefault(); L.download(new Blob([L.csv([['NIS', 'Nama', 'Nilai']].concat(S.map(s => [s.nis, s.nama, ''])))], { type: 'text/csv;charset=utf-8' }), 'templat-nilai-' + k.nama.replace(/\s+/g, '-') + '.csv'); };
        const cekMap = () => {
          if (tabel.length < 1) { m.$('#im_map').innerHTML = ''; m.$('#im_prev').innerHTML = ''; m.$('#ok').disabled = true; return; }
          const head = tabel[0], g = N.tebakKolom(head, k.nama), adaHead = g.nis >= 0 || g.nama >= 0 || /nilai|skor/i.test(head.join(' '));
          const pilih = (idn, val, opsi0) => '<select class="in" id="' + idn + '" style="width:auto">' + (opsi0 ? '<option value="-1">(tidak ada)</option>' : '') + head.map((h, i) => '<option value="' + i + '"' + (i === val ? ' selected' : '') + '>' + esc(h || ('Kolom ' + (i + 1))) + '</option>').join('') + '</select>';
          if (!m.$('#im_nis')) m.$('#im_map').innerHTML = '<div class="row wrap"><label class="small">Kolom NIS ' + pilih('im_nis', g.nis, true) + '</label><label class="small">Kolom Nama ' + pilih('im_nm', g.nama, true) + '</label><label class="small">Kolom Nilai ' + pilih('im_nl', g.nilai, false) + '</label><label class="small"><input type="checkbox" id="im_h"' + (adaHead ? ' checked' : '') + '> Baris pertama adalah judul</label></div>';
          const body = tabel.slice(m.$('#im_h').checked ? 1 : 0);
          hasil = N.cocokkan(body, +m.$('#im_nis').value, +m.$('#im_nm').value, +m.$('#im_nl').value, S);
          const timpa = !!(m.$('#im_tm') && m.$('#im_tm').checked); if (!timpa) hasil.cocok = hasil.cocok.filter(x => { if (punyaLJK(x.siswaId)) { hasil.gagal.push({ baris: '-', nis: x.nis, nama: x.nama, alasan: 'Sudah punya nilai LJK (centang “Timpa” untuk mengganti)' }); return false; } return true; });
          const ljk = timpa ? hasil.cocok.filter(x => punyaLJK(x.siswaId)).length : 0;
          m.$('#im_prev').innerHTML = '<div class="row wrap"><span class="badge ok">' + hasil.cocok.length + ' cocok</span>' + (hasil.gagal.length ? '<span class="badge err">' + hasil.gagal.length + ' dilewati</span>' : '') + (ljk ? '<span class="badge warn">' + ljk + ' nilai LJK akan ditimpa</span>' : '') + '</div>' +
            '<div class="tw mt" style="max-height:220px;overflow:auto"><table class="t"><thead><tr><th>Siswa</th><th class="right">Nilai</th></tr></thead><tbody>' + hasil.cocok.slice(0, 80).map(x => '<tr><td>' + esc(x.nama) + ' <span class="tiny muted mono">' + esc(x.nis) + '</span></td><td class="right">' + (x.nilai === '' ? '<span class="muted">(kosong → hapus)</span>' : fx(x.nilai)) + '</td></tr>').join('') + '</tbody></table></div>' +
            (hasil.gagal.length ? '<details class="mt"><summary class="small">Baris yang dilewati (' + hasil.gagal.length + ')</summary><ul class="small">' + hasil.gagal.slice(0, 50).map(x => '<li>Baris ' + x.baris + ' — ' + esc(x.nama || x.nis || '?') + ': ' + esc(x.alasan) + '</li>').join('') + '</ul></details>' : '');
          m.$('#ok').disabled = !hasil.cocok.length;
        };
        m.el.addEventListener('change', e => { if (e.target.id === 'im_k') { k = D.komponen.find(x => x.id === e.target.value); m.$('#im_tmw').style.display = k.sumber === 'LJK' ? 'block' : 'none'; m.$('#im_map').innerHTML = ''; cekMap(); return; } if (/^im_(nis|nm|nl|h|tm)$/.test(e.target.id)) cekMap(); });
        m.$('#im_t').addEventListener('input', () => { tabel = N.parseCSV(m.$('#im_t').value); m.$('#im_map').innerHTML = ''; cekMap(); });
        m.$('#im_f').onchange = async e => {
          const f = e.target.files[0]; if (!f) return; m.$('#im_map').innerHTML = '';
          try {
            if (/\.xlsx?$/i.test(f.name)) { await L.libs.xlsx(); const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' }); tabel = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '', raw: false }).filter(r => r.some(c => String(c).trim() !== '')).map(r => r.map(c => String(c).trim())); }
            else tabel = N.parseCSV(await f.text());
            cekMap();
          } catch (err) { m.$('#ferr').innerHTML = '<div class="note err">Gagal membaca berkas: ' + esc(err.message) + '</div>'; }
        };
        m.$('#ok').onclick = async () => {
          if (!hasil || !hasil.cocok.length) return; L.btnBusy(m.$('#ok'), true, 'Menerapkan…');
          try { let simp = 0, hps = 0; for (let i = 0; i < hasil.cocok.length; i += 400) { const r = await L.api('nilai.simpan', { komponenId: k.id, rows: hasil.cocok.slice(i, i + 400).map(x => ({ siswaId: x.siswaId, nilai: x.nilai })) }); simp += r.disimpan; hps += r.dihapus; } m.close(); L.toast(simp + ' nilai diimpor' + (hps ? ', ' + hps + ' dihapus' : '') + '.', 'ok'); if (await muat()) gambar(); }
          catch (err) { L.btnBusy(m.$('#ok'), false); m.$('#ferr').innerHTML = '<div class="note err">' + esc(err.message) + '</div>'; }
        };
      };

      /* ---------- Dialog: edit nilai (matriks siswa × komponen) ---------- */
      const editMatriks = fokus => {
        const K = komps(), S = siswa();
        if (!K.length) { L.toast('Tambahkan komponen nilai terlebih dahulu.', 'warn'); formKomp(null); return; }
        const H = hitung(), man = {}; D.manual.forEach(x => { man[x.komponenId + '|' + x.siswaId] = x; });
        const m = L.modal({ title: ic('edit') + ' Edit nilai', size: 'w-l',
          body: '<div class="tiny muted mb">Ubah nilai langsung pada kolom komponen. Kosongkan kolom = menghapus nilai manual (komponen LJK kembali memakai nilai hasil scan). Mengisi kolom komponen LJK = menimpa nilai LJK. Rentang 0–100; boleh koma/titik. Tekan Enter/↓ pindah ke siswa berikutnya, Tab/→ ke komponen di sampingnya; blok sel dari Excel bisa ditempel (Ctrl+V).</div><div class="tw" style="max-height:62vh;overflow:auto"><table class="t"><thead><tr><th>No</th><th>Nama siswa</th>' + K.map(k => '<th class="right">' + esc(k.nama) + '<div class="tiny" style="text-transform:none;letter-spacing:0">' + (k.sumber === 'LJK' ? 'LJK / manual' : 'Manual') + '</div></th>').join('') + '</tr></thead><tbody>' +
            S.map((s, i) => '<tr data-r="' + s.id + '"' + (fokus === s.id ? ' style="background:rgba(37,99,235,.08)"' : '') + '><td>' + (i + 1) + '</td><td><b>' + esc(s.nama) + '</b><div class="tiny muted mono">' + esc(s.nis) + '</div></td>' + K.map(k => { const x = H.kolRaw[k.id][i], lj = x.src === 'LJK' ? x.v : x.ljkV, mv = man[k.id + '|' + s.id]; return '<td><input class="in nv" inputmode="decimal" data-k="' + k.id + '" data-s="' + s.id + '" data-awal="' + (mv ? mv.nilai : '') + '" value="' + (mv ? mv.nilai : '') + '" placeholder="' + (lj != null ? 'LJK ' + fx(lj) : '') + '" style="min-width:84px;text-align:right" aria-label="' + esc(k.nama + ' ' + s.nama) + '"></td>'; }).join('') + '</tr>').join('') + '</tbody></table></div><div id="ferr"></div>',
          footer: '<button class="btn" data-close>Batal</button><button class="btn pri" id="ok">Simpan perubahan</button>' });
        excelNav(m);
        if (fokus) setTimeout(() => { const r = m.$('[data-r="' + fokus + '"]'); if (r) { r.scrollIntoView({ block: 'center' }); const inp = r.querySelector('input'); if (inp) inp.focus(); } }, 120);
        m.$('#ok').onclick = async () => {
          const ubah = m.$$('.nv').filter(x => x.value.trim() !== x.dataset.awal), per = {};
          for (const x of ubah) { const v = x.value.trim().replace(',', '.'); if (v !== '' && (isNaN(+v) || +v < 0 || +v > 100)) { m.$('#ferr').innerHTML = '<div class="note err">Nilai harus angka 0–100.</div>'; x.focus(); return; } (per[x.dataset.k] = per[x.dataset.k] || []).push({ siswaId: x.dataset.s, nilai: v }); }
          if (!ubah.length) { m.close(); return; }
          L.btnBusy(m.$('#ok'), true);
          try { let simp = 0, hps = 0; for (const kid2 of Object.keys(per)) { const r = await L.api('nilai.simpan', { komponenId: kid2, rows: per[kid2] }); simp += r.disimpan; hps += r.dihapus; } m.close(); L.toast(simp + ' nilai disimpan' + (hps ? ', ' + hps + ' dihapus' : '') + '.', 'ok'); if (await muat()) gambar(); }
          catch (e) { L.btnBusy(m.$('#ok'), false); m.$('#ferr').innerHTML = '<div class="note err">' + esc(e.message) + '</div>'; if (await muat()) gambar(); }
        };
      };

      /* ================= LEMBAR RAPOR (format Excel "Aplikasi Nilai Rapor") ================= */
      const fnum = (x, d) => (x == null || !isFinite(x)) ? '' : String(Math.round(x * (d === 1 ? 10 : 100)) / (d === 1 ? 10 : 100)).replace('.', ',');
      const inpRapor = () => { const o = {}; ((D.rapor && D.rapor.siswa) || []).forEach(x => { o[x.siswaId] = x; }); return o; };
      const hitungRapor = (manual, input, atur) => {
        const Hh = N.hitung({ siswa: siswa(), komponen: komps(), akhir: null, hasil: D.hasil, ljk: D.ljk, manual, kkm: kkm() });
        return { H: Hh, RP: R.hitung({ siswa: siswa(), komponen: komps(), atur: atur || (D.rapor && D.rapor.atur), input, H: Hh, kkm: kkm() }) };
      };
      const grupJudul = g => g === 'LM' ? 'Nilai Asli Sumatif Harian (LM)' : g === 'ASM' ? 'Nilai Asli Asesmen Sumatif' : g;

      function raporHtml() {
        const S = siswa(); if (!S.length) return L.kosong('users', 'Kelas belum memiliki siswa', 'Tambahkan siswa di Master Data.');
        const { H: Hh, RP } = hitungRapor(D.manual, inpRapor()), A = RP.atur, inp = inpRapor(), K = komps();
        const gk = g => RP.grup[g];
        const thNilai = (g) => { const ks = gk(g); if (!ks.length) return '<th class="xr-add" rowspan="1"><button class="xs-mini" data-add="' + g + '" title="Tambah kolom nilai">+ ' + (g === 'LM' ? 'Nilai' : g) + '</button></th>'; return ks.map((k, i) => '<th class="xr-h" title="' + esc(k.nama) + ' — ' + (k.sumber === 'LJK' ? 'dari scan LJK' : 'manual') + '"><div class="xr-no">' + ((g === 'LM' || g === 'ASM') ? 'Nilai ' + (i + 1) : esc(g)) + '</div><div class="tiny xr-nm2">' + esc(k.nama) + '</div><div class="xr-act"><button class="xs-mini" data-ed="' + k.id + '" title="Ubah komponen / katrol">✎</button><button class="xs-mini" data-im="' + k.id + '" title="Impor nilai dari Excel/CSV">⇪</button></div></th>').join('') + ((g === 'LM' || g === 'ASM') ? '<th class="xr-add"><button class="xs-mini" data-add="' + g + '" title="Tambah kolom nilai">+</button></th>' : ''); };
        const span = g => Math.max(1, gk(g).length) + ((g === 'LM' || g === 'ASM') && gk(g).length ? 2 : (g === 'LM' || g === 'ASM') ? 0 : 0);
        const row1 = '<tr><th rowspan="2" class="xs-n">No</th><th rowspan="2" class="xs-nm">Nama Murid</th>' +
          '<th colspan="' + (Math.max(1, gk('LM').length) + (gk('LM').length ? 2 : 0)) + '" class="xr-g1">' + grupJudul('LM') + '</th>' +
          '<th colspan="' + (Math.max(1, gk('ASM').length) + (gk('ASM').length ? 2 : 0)) + '" class="xr-g2">' + grupJudul('ASM') + '</th>' +
          '<th colspan="' + Math.max(1, gk('ASTS').length) + '" class="xr-g3">ASTS</th><th colspan="' + Math.max(1, gk('ASAS').length) + '" class="xr-g3">ASAS</th>' +
          '<th rowspan="2" class="xr-c">Nilai Akhir (Rapor)</th><th rowspan="2" class="xr-c">Nilai Akhir Konversi (Rapor)</th><th colspan="3" class="xr-g4">Rekap Absen</th><th rowspan="2" class="xr-c">Nilai Kehadiran</th><th rowspan="2" class="xr-g4">Sikap</th><th rowspan="2" class="xr-c">Nilai Sikap</th><th rowspan="2" class="xr-g4">Keaktifan</th><th rowspan="2" class="xr-c">Nilai Keaktifan</th><th rowspan="2" class="xr-fin">Nilai Akhir (Rapor)</th><th rowspan="2" class="xr-fin">Peringkat</th></tr>';
        const row2 = '<tr>' + thNilai('LM') + (gk('LM').length ? '<th class="xr-c">Rata-rata Sumatif Harian</th>' : '') + thNilai('ASM') + (gk('ASM').length ? '<th class="xr-c">Rata-rata Asesmen Sumatif</th>' : '') + thNilai('ASTS') + thNilai('ASAS') + '<th class="xr-g4">S</th><th class="xr-g4">I</th><th class="xr-g4">A</th></tr>';
        // sel nilai bisa diedit (input) — warna menandakan sumber
        const selNilai = (k, r) => { const c = r.hr.c[k.id], v = c.raw; return '<td class="xs-c xr-in ' + (c.src === 'LJK' ? 'xr-ljk' : c.src === 'MANUAL' ? 'xr-man' : 'xr-kos') + '"><input class="xs-in xr" type="text" inputmode="decimal" autocomplete="off" data-k="' + k.id + '" data-s="' + r.s.id + '" data-aw="' + esc(fnum(v)) + '" value="' + esc(fnum(v)) + '" title="' + (c.src === 'LJK' ? 'Dari scan LJK — ketik untuk menimpa' : c.src === 'MANUAL' ? 'Nilai manual' : 'Belum ada nilai') + '" aria-label="' + esc(k.nama) + ' ' + esc(r.s.nama) + '"></td>'; };
        const grupSel = g => gk(g).length ? null : '<td class="xr-kos2">—</td>';
        const hitSel = (opsi, f, sid, val) => '<td class="xr-in"><select class="xr-sel xr" data-f="' + f + '" data-s="' + sid + '" data-aw="' + esc(val) + '"><option value=""></option>' + opsi.map(o => '<option value="' + o + '"' + (String(val) === String(o) ? ' selected' : '') + '>' + o + '</option>').join('') + '</select></td>';
        const body = RP.rows.map((r, i) => {
          const x = inp[r.s.id] || {};
          return '<tr data-s="' + r.s.id + '"><td class="xs-n">' + (i + 1) + '</td><td class="xs-nm"><b>' + esc(r.s.nama) + '</b></td>' +
            (gk('LM').length ? gk('LM').map(k => selNilai(k, r)).join('') + '<td class="xr-sp"></td><td class="xr-calc" data-c="rlm"></td>' : '<td class="xr-kos2">—</td>') +
            (gk('ASM').length ? gk('ASM').map(k => selNilai(k, r)).join('') + '<td class="xr-sp"></td><td class="xr-calc" data-c="rasm"></td>' : '<td class="xr-kos2">—</td>') +
            (gk('ASTS').length ? gk('ASTS').map(k => selNilai(k, r)).join('') : '<td class="xr-kos2">—</td>') + (gk('ASAS').length ? gk('ASAS').map(k => selNilai(k, r)).join('') : '<td class="xr-kos2">—</td>') +
            '<td class="xr-calc" data-c="q"></td><td class="xr-calc" data-c="r"></td>' +
            ['s', 'i', 'a'].map(f => '<td class="xr-in"><input class="xs-in xr xr-abs" type="text" inputmode="numeric" autocomplete="off" data-f="' + f + '" data-s="' + r.s.id + '" data-aw="' + esc(x[f] == null ? '' : x[f]) + '" value="' + esc(x[f] == null ? '' : x[f]) + '" aria-label="' + ({ s: 'Sakit', i: 'Izin', a: 'Alpa' })[f] + ' ' + esc(r.s.nama) + '"></td>').join('') +
            '<td class="xr-calc" data-c="hadir"></td>' + hitSel(['A', 'B', 'C', 'D', 'E'], 'sikap', r.s.id, x.sikap || '') + '<td class="xr-calc" data-c="sv"></td>' + hitSel([4, 3, 2, 1], 'aktif', r.s.id, x.aktif || '') + '<td class="xr-calc" data-c="av"></td>' +
            '<td class="xr-calc xr-fin2" data-c="akhir"></td><td class="xr-calc xr-fin2" data-c="rank"></td></tr>';
        }).join('');
        const P = A.persen, sumP = P.rapor + P.hadir + P.sikap + P.aktif, nl = n => '<input class="in xr-set" type="number" min="0" max="100" step="0.5" style="width:84px" id="' + n[0] + '" value="' + n[1] + '">';
        const panel = '<details class="card flat mb" id="xrset"' + (self.setBuka ? ' open' : '') + '><summary style="cursor:pointer;font-weight:700">⚙ INPUT DATA — nilai harapan, persentase, dan kelompok kolom</summary>' +
          '<div class="xr-setgrid">' +
          '<div><div class="xr-st">NILAI ASLI (OTOMATIS)</div><div class="small">Nilai Akhir (Rapor) tertinggi: <b id="xr_qmax">' + fnum(RP.qMax) + '</b></div><div class="small">Nilai Akhir (Rapor) terendah: <b id="xr_qmin">' + fnum(RP.qMin) + '</b></div></div>' +
          '<div><div class="xr-st">MASUKKAN HARAPAN AKHIR</div><label class="small row gap-s">Nilai tertinggi ' + nl(['xs_hi', A.harapan.tinggi]) + '</label><label class="small row gap-s mt">Nilai terendah ' + nl(['xs_lo', A.harapan.rendah]) + '</label>' +
          '<label class="small row gap-s mt" style="cursor:pointer"><input type="checkbox" id="xs_kv"' + (A.konversi ? ' checked' : '') + '> Konversi ke rentang harapan</label><label class="small row gap-s" style="cursor:pointer"><input type="checkbox" id="xs_jg"' + (A.jaga ? ' checked' : '') + '> Jaga agar nilai siswa tidak turun</label></div>' +
          '<div><div class="xr-st">MASUKKAN PERSENTASE NILAI (%)</div>' + [['xs_p_r', P.rapor, 'Nilai Akhir Konversi (Rapor)'], ['xs_p_h', P.hadir, 'Nilai Kehadiran'], ['xs_p_s', P.sikap, 'Nilai Sikap'], ['xs_p_a', P.aktif, 'Nilai Keaktifan']].map(q => '<label class="small row gap-s" style="margin-bottom:4px">' + nl([q[0], q[1]]) + ' ' + q[2] + '</label>').join('') + '<div class="small"><b>Total: <span id="xs_tot">' + sumP + '</span>%</b> <span class="tiny muted" id="xs_totw"></span></div></div>' +
          '<div><div class="xr-st">BOBOT KELOMPOK → NILAI AKHIR (RAPOR)</div>' + ['LM', 'ASM', 'ASTS', 'ASAS'].map(g => '<label class="small row gap-s" style="margin-bottom:4px">' + nl(['xs_g_' + g, A.bobotGrup[g]]) + ' ' + (g === 'LM' ? 'Sumatif Harian' : g === 'ASM' ? 'Asesmen Sumatif' : g) + '</label>').join('') + '<div class="tiny muted">Nilai Akhir (Rapor) = rata-rata berbobot kelompok yang terisi (bobot sama = rata-rata biasa).</div></div>' +
          '<div style="grid-column:1/-1"><div class="xr-st">KELOMPOK KOLOM TIAP KOMPONEN</div><div class="row wrap" style="gap:10px">' + (K.length ? K.map(k => '<label class="small row gap-s"><select class="in xr-set xr-kel" data-kid="' + k.id + '" style="width:auto">' + R.GRUP.map(g => '<option value="' + g.k + '"' + (R.kelompokDari(A, k) === g.k ? ' selected' : '') + '>' + g.k + '</option>').join('') + '</select> ' + esc(k.nama) + '</label>').join('') : '<span class="small muted">Belum ada komponen — gunakan tombol “+” pada judul kolom.</span>') + '</div></div>' +
          '<div style="grid-column:1/-1" class="row between wrap"><details class="small"><summary>Keterangan sikap &amp; keaktifan</summary><div class="tiny mt">' + Object.keys(R.SIKAP).map(k => '<b>' + k + '</b> = ' + R.SIKAP[k].t + ' (' + R.SIKAP[k].v + ')').join(' · ') + '<br>' + Object.keys(R.AKTIF).sort((a, b) => b - a).map(k => '<b>' + k + '</b> = ' + R.AKTIF[k].t + ' (' + R.AKTIF[k].v + ')').join(' · ') + '<br>Kehadiran: sakit &lt;5=100, &lt;7=95, &lt;10=85, selain itu 75 · izin &lt;3=100, &lt;7=90, &lt;10=80, selain itu 70 · alpa &lt;1=95, &lt;3=85, &lt;5=75, selain itu 65; nilai kehadiran = rata-rata ketiganya (kosong dianggap 100).</div></details><button class="btn pri" id="xs_simpan">' + ic('save', 15) + ' Simpan pengaturan</button></div></div></details>';
        return panel +
          '<div class="card pad0"><div class="xs-wrap" style="max-height:70vh"><table class="xs xr-t" id="xrt"><thead>' + row1 + row2 + '</thead><tbody>' + body + '</tbody></table></div></div>' +
          '<div class="stickybar" id="xrbar"></div>' +
          '<p class="tiny muted mt"><span class="xs-key xr-ljk"></span> dari scan LJK (ketik untuk menimpa) <span class="xs-key xr-man"></span> nilai manual <span class="xs-key xs-draft"></span> diubah, belum disimpan · Enter ↓ · Tab → · panah · tempel blok dari Excel (Ctrl+V) · Ctrl+S simpan. Kolom berwarna abu-abu dihitung otomatis seperti rumus Excel.</p>';
      }

      /* tempel nilai terhitung ke sel (tanpa merender ulang kolom input) */
      function raporSegar() {
        const tb = $('#xrt'); if (!tb) return;
        const dn = {}, di = {};
        $$('#xrt input.xr[data-k]').forEach(x => { if (x.value.trim() !== x.dataset.aw) dn[x.dataset.k + '|' + x.dataset.s] = x.value.trim().replace(',', '.'); });
        const inp = JSON.parse(JSON.stringify(inpRapor()));
        $$('#xrt .xr[data-f]').forEach(x => { const o = (inp[x.dataset.s] = inp[x.dataset.s] || {}); o[x.dataset.f] = x.value.trim().replace(',', '.'); });
        const man = D.manual.filter(m => !((m.komponenId + '|' + m.siswaId) in dn)).concat(Object.keys(dn).filter(k => dn[k] !== '' && !isNaN(+dn[k]) && +dn[k] >= 0 && +dn[k] <= 100).map(k => ({ komponenId: k.split('|')[0], siswaId: k.split('|')[1], nilai: +dn[k], catatan: '' })));
        const at = raporAturForm(); const { RP } = hitungRapor(man, inp, at);
        RP.rows.forEach(r => {
          const tr = tb.querySelector('tr[data-s="' + r.s.id + '"]'); if (!tr) return; const put = (c, v, cls) => { const e = tr.querySelector('[data-c="' + c + '"]'); if (e) { e.textContent = v; if (cls !== undefined) e.classList.toggle('xr-low', cls); } };
          put('rlm', fnum(r.g.LM)); put('rasm', fnum(r.g.ASM)); put('q', fnum(r.q)); put('r', fnum(r.r)); put('hadir', fnum(r.hadir)); put('sv', fnum(r.sikapV, 1)); put('av', fnum(r.aktifV, 1)); put('akhir', fnum(r.akhir), r.akhir != null && !r.tuntas); put('rank', r.rank == null ? '' : r.rank);
        });
        if ($('#xr_qmax')) { $('#xr_qmax').textContent = fnum(RP.qMax); $('#xr_qmin').textContent = fnum(RP.qMin); }
        const tot = at.persen.rapor + at.persen.hadir + at.persen.sikap + at.persen.aktif; if ($('#xs_tot')) { $('#xs_tot').textContent = Math.round(tot * 100) / 100; $('#xs_totw').textContent = Math.round(tot) === 100 ? '' : '(disarankan 100%; nilai dihitung proporsional)'; }
        return RP;
      }
      function raporAturForm() {
        const g = id => +($(id) ? $(id).value : 0) || 0, at = R.atur(D.rapor && D.rapor.atur);
        if (!$('#xs_hi')) return at;
        at.harapan = { tinggi: g('#xs_hi'), rendah: g('#xs_lo') }; at.konversi = $('#xs_kv').checked; at.jaga = $('#xs_jg').checked;
        at.persen = { rapor: g('#xs_p_r'), hadir: g('#xs_p_h'), sikap: g('#xs_p_s'), aktif: g('#xs_p_a') };
        at.bobotGrup = { LM: g('#xs_g_LM'), ASM: g('#xs_g_ASM'), ASTS: g('#xs_g_ASTS'), ASAS: g('#xs_g_ASAS') };
        const kel = {}; $$('#xrset .xr-kel').forEach(x => { kel[x.dataset.kid] = x.value; }); at.kelompok = kel; return at;
      }
      const raporKotor = () => $$('#xrt .xr').filter(x => x.value.trim() !== x.dataset.aw);
      function raporBar() {
        const bar = $('#xrbar'); if (!bar) return; const k = raporKotor().length;
        // Bangun sekali; selanjutnya hanya ubah teks/disabled agar tombol tidak terganti saat diklik (mousedown → blur → render ulang menghilangkan klik)
        if (!bar.querySelector('#xr_simpan')) bar.innerHTML = '<span class="small muted grow" id="xr_info"></span><button class="btn" data-a="impor">' + ic('upload', 15) + ' Impor nilai</button><button class="btn pri" id="xr_simpan">' + ic('save', 15) + ' Simpan perubahan</button>';
        $('#xr_info').innerHTML = k ? '<b>' + k + '</b> sel belum disimpan' : 'Semua perubahan sudah tersimpan';
        $('#xr_simpan').disabled = !k;
      }
      function raporMarkah() { $$('#xrt .xr').forEach(x => { x.parentElement.classList.toggle('xs-draft', x.value.trim() !== x.dataset.aw); }); }
      function raporPasang() {
        const tb = $('#xrt'); if (!tb) return; raporSegar(); raporBar(); raporMarkah();
        const g = ['rapor'];
        // navigasi ala Excel
        const rows = () => tb.tBodies[0].rows;
        const posisi = el => { const tr = el.closest('tr'), td = el.closest('td'); return { r: [...rows()].indexOf(tr), c: [...tr.children].indexOf(td) }; };
        const di = (r, c) => { const tr = rows()[r], td = tr && tr.children[c]; return td ? td.querySelector('input.xr') : null; };
        const pindah = (el, dr, dc) => { let { r, c } = posisi(el); for (let n = 0; n < 200; n++) { r += dr; c += dc; if (r < 0 || r >= rows().length || c < 0 || c >= rows()[r].children.length) return false; const t = di(r, c); if (t) { t.focus(); t.select(); return true; } } return false; };
        tb.onkeydown = e => {
          const t = e.target; if (!t.classList.contains('xr') || t.tagName !== 'INPUT') return;
          if (e.key === 'Enter') { e.preventDefault(); pindah(t, e.shiftKey ? -1 : 1, 0) || t.blur(); }
          else if (e.key === 'ArrowDown') { e.preventDefault(); pindah(t, 1, 0); } else if (e.key === 'ArrowUp') { e.preventDefault(); pindah(t, -1, 0); }
          else if (e.key === 'ArrowRight' && t.selectionStart === t.value.length) { if (pindah(t, 0, 1)) e.preventDefault(); } else if (e.key === 'ArrowLeft' && t.selectionEnd === 0) { if (pindah(t, 0, -1)) e.preventDefault(); }
          else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); raporSimpan(); }
        };
        tb.addEventListener('focusin', e => { const el = e.target; if (el.tagName === 'INPUT') { el.dataset.sel = '1'; setTimeout(() => { try { el.select(); } catch (x) { } }, 0); } });
        tb.onmouseup = e => { if (e.target.tagName === 'INPUT' && e.target.dataset.sel) { e.preventDefault(); delete e.target.dataset.sel; } };
        tb.onpaste = e => {
          const t = e.target; if (!t.classList.contains('xr') || t.tagName !== 'INPUT') return; const txt = (e.clipboardData || window.clipboardData).getData('text'); if (!/[\t\n]/.test(txt.replace(/\n$/, ''))) return; e.preventDefault();
          const p0 = posisi(t); let n = 0; txt.replace(/\r/g, '').replace(/\n$/, '').split('\n').forEach((row, i) => row.split('\t').forEach((v, k) => { const el = di(p0.r + i, p0.c + k); if (el) { el.value = v.trim(); n++; } }));
          raporSegar(); raporBar(); raporMarkah(); L.toast(n + ' sel ditempel. Periksa lalu simpan.', 'ok');
        };
        const ubahSel = e => { if (e.target.classList.contains('xr')) { raporSegar(); raporBar(); raporMarkah(); } };
        tb.oninput = ubahSel; tb.onchange = ubahSel;
        const st = $('#xrset'); if (st) { st.ontoggle = () => { self.setBuka = st.open; }; st.addEventListener('input', () => { raporSegar(); }); st.addEventListener('change', () => { raporSegar(); }); }
        if ($('#xs_simpan')) $('#xs_simpan').onclick = async () => {
          const at = raporAturForm(); L.btnBusy($('#xs_simpan'), true, 'Menyimpan…');
          try { await L.api('rapor.atur.simpan', { kelasId: kid, mapelId: mid, atur: at }); L.toast('Pengaturan Lembar Rapor disimpan.', 'ok'); self.setBuka = true; if (await muat()) gambar(); } catch (er) { L.btnBusy($('#xs_simpan'), false); L.err(er); }
        };
      }
      async function raporSimpan() {
        const kotor = raporKotor(); if (!kotor.length) return;
        const nil = kotor.filter(x => x.dataset.k), ft = kotor.filter(x => x.dataset.f), per = {};
        for (const x of nil) { const v = x.value.trim().replace(',', '.'); if (v !== '' && (isNaN(+v) || +v < 0 || +v > 100)) { L.toast('Nilai harus angka 0–100.', 'err'); x.focus(); return; } (per[x.dataset.k] = per[x.dataset.k] || []).push({ siswaId: x.dataset.s, nilai: v }); }
        const sis = {}; for (const x of ft) { const v = x.value.trim().replace(',', '.'); if (['s', 'i', 'a'].indexOf(x.dataset.f) >= 0 && v !== '' && (isNaN(+v) || +v < 0 || +v > 366)) { L.toast('Rekap absen harus angka ≥ 0.', 'err'); x.focus(); return; } sis[x.dataset.s] = 1; }
        const btn = $('#xr_simpan'); if (btn) L.btnBusy(btn, true, 'Menyimpan…');
        try {
          let n = 0; for (const k2 of Object.keys(per)) { const r = await L.api('nilai.simpan', { komponenId: k2, rows: per[k2] }); n += r.disimpan + r.dihapus; }
          const rows = Object.keys(sis).map(sid => { const o = { siswaId: sid }; ['s', 'i', 'a', 'sikap', 'aktif'].forEach(f => { const el = $('#xrt .xr[data-f="' + f + '"][data-s="' + sid + '"]'); o[f] = el ? el.value.trim().replace(',', '.') : ''; }); return o; });
          if (rows.length) { const r = await L.api('rapor.siswa.simpan', { kelasId: kid, mapelId: mid, rows }); n += r.disimpan; }
          L.toast('Perubahan tersimpan.', 'ok'); if (await muat()) gambar();
        } catch (er) { if (btn) L.btnBusy(btn, false); L.err(er); }
      }
      const $$ = s => [...document.querySelectorAll(s)];

      /* ---------- Ekspor ---------- */
      const modelLap = () => {
        const K = komps(), H = hitung(), set = L.d.set(), mp = L.d.namaMapel(mid), kl = L.d.namaKelas(kid);
        return { K, H, set, mp, kl, sekolah: set.namaSekolah || '', meta: [['Mata Pelajaran', mp], ['Kelas', kl], ['Semester', set.semester || ''], ['Tahun Ajaran', set.tahunAjaran || ''], ['KKM', set.kkm], ['Komponen', K.map(k => k.nama + ' (' + (+k.bobot || 0) + '%)').join(', ') || '-'], ['Jumlah Siswa', H.rows.length]] };
      };
      const excelRapor = () => {
        const { RP } = hitungRapor(D.manual, inpRapor()), g = RP.grup, A = RP.atur, mp = L.d.namaMapel(mid), kl = L.d.namaKelas(kid), set = L.d.set();
        const n = (a, d) => a == null || !isFinite(a) ? '' : Math.round(a * 100) / 100;
        const hLM = g.LM.map((k, i) => 'Nilai ' + (i + 1)), hASM = g.ASM.map((k, i) => 'Nilai ' + (i + 1));
        const r1 = ['No', 'Nama Murid'].concat(g.LM.length ? ['Nilai Asli Sumatif Harian (LM)'].concat(g.LM.slice(1).map(() => ''), ['Rata-rata Nilai Sumatif Harian']) : [], g.ASM.length ? ['Nilai Asli Asesmen Sumatif'].concat(g.ASM.slice(1).map(() => ''), ['Rata-rata Nilai Asesmen Sumatif']) : [], g.ASTS.map(() => 'ASTS'), g.ASAS.map(() => 'ASAS'), ['Nilai Akhir (Rapor)', 'Nilai Akhir Konversi (Rapor)', 'Rekap Absen', '', '', 'Nilai Kehadiran', 'Sikap', 'Nilai Sikap (Angka)', 'Keaktifan', 'Nilai Keaktifan (Angka)', 'Nilai Akhir (Rapor)', 'Peringkat']);
        const r2h = ['', ''].concat(g.LM.length ? hLM.concat(['']) : [], g.ASM.length ? hASM.concat(['']) : [], g.ASTS.map(k => k.nama), g.ASAS.map(k => k.nama), ['', '', 'S', 'I', 'A', '', '', '', '', '', '', '']);
        const rows = [['Mapel : ' + mp + ' · Kelas ' + kl + (set.tahunAjaran ? ' · TA ' + set.tahunAjaran : '')], [], r1, r2h];
        RP.rows.forEach((r, i) => { const v = k => { const c = r.hr.c[k.id]; return c && c.kat != null ? n(c.kat) : ''; };
          rows.push([i + 1, r.s.nama].concat(g.LM.length ? g.LM.map(v).concat([n(r.g.LM)]) : [], g.ASM.length ? g.ASM.map(v).concat([n(r.g.ASM)]) : [], g.ASTS.map(v), g.ASAS.map(v), [n(r.q), n(r.r), r.absen.s == null ? '' : r.absen.s, r.absen.i == null ? '' : r.absen.i, r.absen.a == null ? '' : r.absen.a, n(r.hadir), r.sikap, r.sikapV == null ? '' : r.sikapV, r.aktif, r.aktifV == null ? '' : r.aktifV, n(r.akhir), r.rank == null ? '' : r.rank])); });
        const inp = [['INPUT DATA'], [], ['NILAI ASLI (OTOMATIS)'], ['NILAI TERTINGGI', n(RP.qMax)], ['NILAI TERENDAH', n(RP.qMin)], [], ['MASUKKAN HARAPAN AKHIR', A.konversi ? 'AKTIF' : 'NONAKTIF'], ['NILAI TERTINGGI', A.harapan.tinggi], ['NILAI TERENDAH', A.harapan.rendah], ['Jaga nilai tidak turun', A.jaga ? 'Ya' : 'Tidak'], [], ['MASUKKAN PERSENTASE NILAI'], ['Nilai Akhir Konversi (Rapor)', A.persen.rapor], ['Nilai Kehadiran', A.persen.hadir], ['Nilai Sikap', A.persen.sikap], ['Nilai Keaktifan', A.persen.aktif], ['Total', RP.totalPersen], [], ['BOBOT KELOMPOK'], ['Sumatif Harian (LM)', A.bobotGrup.LM], ['Asesmen Sumatif', A.bobotGrup.ASM], ['ASTS', A.bobotGrup.ASTS], ['ASAS', A.bobotGrup.ASAS]];
        L.exportBuku('Lembar-Rapor-' + kl.replace(/\s+/g, '') + '-' + mp.replace(/\s+/g, ''), [{ nama: mp.slice(0, 28) || 'Rapor', rows }, { nama: 'INPUT DATA', rows: inp }]);
      };
      const cetakRapor = () => {
        const { RP } = hitungRapor(D.manual, inpRapor()), M = modelLap(), Rl = L.laporan; if (!RP.rows.length) { L.toast('Belum ada siswa untuk dicetak.', 'warn'); return; }
        const f = x => x == null ? '-' : fx(x), cols = [['No', 5], ['Nama Murid', 24], ['Rata Harian', 7], ['Rata Asesmen', 7], ['ASTS', 6], ['ASAS', 6], ['Nilai Akhir', 7], ['Konversi', 7], ['Hadir', 6], ['Sikap', 5], ['Aktif', 5], ['Nilai Rapor', 8], ['Rank', 5]];
        const head = '<tr>' + cols.map(c => Rl.k.th(c[0])).join('') + '</tr>';
        const rows = RP.rows.map((r, i) => '<tr>' + Rl.k.td(i + 1, 'c') + Rl.k.td(esc(r.s.nama)) + [r.g.LM, r.g.ASM, r.g.ASTS, r.g.ASAS, r.q, r.r, r.hadir].map(v => Rl.k.td(f(v), 'c')).join('') + Rl.k.td(esc(r.sikap || '-'), 'c') + Rl.k.td(esc(r.aktif || '-'), 'c') + Rl.k.td(f(r.akhir), 'c b') + Rl.k.td(r.rank == null ? '-' : r.rank, 'c') + '</tr>');
        const w = cols.map(c => c[1]); w[1] += 100 - w.reduce((t, x) => t + x, 0);
        const A = RP.atur, blok = [{ h: Rl.kop(M.sekolah, 'LEMBAR NILAI RAPOR', M.meta.filter(x => x[0] !== 'Komponen')) },
          { h: Rl.k.h('KETERANGAN') + '<ul class="lt-ul"><li>Rata-rata nilai rapor : ' + (RP.rataKelas == null ? '-' : fx(RP.rataKelas)) + ' · tuntas ' + RP.tuntas + ' dari ' + RP.terisi + ' siswa</li><li>Konversi harapan : ' + (A.konversi ? A.harapan.rendah + ' – ' + A.harapan.tinggi : 'tidak dipakai') + ' · bobot nilai rapor ' + A.persen.rapor + '% / kehadiran ' + A.persen.hadir + '% / sikap ' + A.persen.sikap + '% / keaktifan ' + A.persen.aktif + '%</li></ul>' },
          { judul: Rl.k.h('DAFTAR NILAI RAPOR'), cls: '', w, head, rows }];
        Rl.cetak(blok, (M.sekolah || 'Sekolah') + ' — Lembar Nilai Rapor');
      };
      const excel = () => {
        const M = modelLap(), K = M.K, H = M.H, a = akhirRec();
        const rek = [[M.sekolah], ['REKAP PENGOLAHAN NILAI'], []].concat(M.meta, [[], ['No', 'NIPD', 'Nama Siswa'].concat(K.map(k => k.nama + ' (asli)'), K.map(k => k.nama + ' (katrol)'), ['Nilai Asli', 'Nilai Akhir', 'Status'])]);
        H.rows.forEach((r, i) => rek.push([i + 1, r.s.nis, r.s.nama].concat(K.map(k => r.c[k.id].raw == null ? '' : r.c[k.id].raw), K.map(k => r.c[k.id].kat == null ? '' : r.c[k.id].kat), [r.awal == null ? '' : r.awal, r.akhir == null ? '' : r.akhir, r.akhir == null ? 'Belum ada nilai' : r.tuntas ? 'Tuntas' : 'Remedial'])));
        const kmp = [['Komponen', 'Sumber', 'Ujian LJK', 'Bobot (%)', 'Katrol']].concat(K.map(k => [k.nama, k.sumber === 'LJK' ? 'LJK' : 'Manual', k.sumber === 'LJK' ? ((L.d.ujian(k.ujianId) || {}).nama || '') : '', +k.bobot || 0, metodeTxt(k)]), [['Nilai Akhir', '', '', '', a ? metodeTxt(a) : 'Tanpa katrol']]);
        L.exportBuku('Pengolahan-Nilai-' + M.kl.replace(/\s+/g, '') + '-' + M.mp.replace(/\s+/g, ''), [{ nama: 'Rekap Nilai', rows: rek }, { nama: 'Komponen', rows: kmp }]);
      };
      const cetak = () => {
        const M = modelLap(), K = M.K, H = M.H, R = L.laporan, k = K.length;
        if (!k || !H.rows.length) { L.toast('Belum ada komponen/siswa untuk dicetak.', 'warn'); return; }
        const sisa = 100 - 5 - 29 - 9 - 12, w = [5, 29].concat(K.map(() => sisa / k), [9, 12]);
        const head = '<tr>' + R.k.th('No') + R.k.th('Nama Siswa') + K.map(x => R.k.th(esc(x.nama) + '<br><span style="font-weight:400">' + (+x.bobot || 0) + '%</span>')).join('') + R.k.th('Nilai Akhir') + R.k.th('Status') + '</tr>';
        const rows = H.rows.map((r, i) => '<tr>' + R.k.td(i + 1, 'c') + R.k.td(esc(r.s.nama)) + K.map(x => R.k.td(r.c[x.id].raw == null ? '-' : fx(r.c[x.id].kat), 'c')).join('') + R.k.td(r.akhir == null ? '-' : fx(r.akhir), 'c b') + R.k.td(r.akhir == null ? '-' : r.tuntas ? 'TUNTAS' : 'REMEDIAL', 'c b ' + (r.tuntas ? 'hjo' : 'mrh')) + '</tr>');
        const rg = H.ringkas, blok = [{ h: R.kop(M.sekolah, 'REKAP PENGOLAHAN NILAI', M.meta) }, { h: R.k.h('RINGKASAN') + '<ul class="lt-ul"><li>Rata-rata nilai akhir : ' + (rg ? fx(rg.meanK) : '-') + '</li><li>Ketuntasan : ' + (rg ? rg.tuntasK + ' dari ' + rg.n + ' siswa' : '-') + '</li><li>Katrol : tidak ada nilai siswa yang diturunkan</li></ul>' }, { judul: R.k.h('DAFTAR NILAI'), cls: '', w, head, rows }];
        R.cetak(blok, (M.sekolah || 'Sekolah') + ' — Rekap Pengolahan Nilai');
      };

      /* ---------- Event ---------- */
      const root = $('#pg') || document;
      this._klik = async e => {
        const t = e.target.closest('button'); if (!t) return;
        if (t.dataset.tab) { self.tab = t.dataset.tab; gambar(); return; }
        if (t.dataset.add) { if (D) formKomp(null, t.dataset.add); return; }
        if (t.id === 'xr_simpan') { raporSimpan(); return; }
        if (t.dataset.a === 'tambah') { if (D) formKomp(null); return; }
        if (t.dataset.a === 'impor') { if (D) impor(); return; }
        if (t.dataset.a === 'edit') { if (D) editMatriks(); return; }
        if (t.dataset.es) return editMatriks(t.dataset.es);
        if (t.dataset.a === 'xls') { if (D) (self.tab === 'rapor' ? excelRapor() : excel()); return; }
        if (t.dataset.a === 'pdf') { if (D) (self.tab === 'rapor' ? cetakRapor() : cetak()); return; }
        if (t.dataset.ed) return formKomp(D.komponen.find(k => k.id === t.dataset.ed));
        if (t.dataset.in) return inputNilai(t.dataset.in);
        if (t.dataset.im) return impor(t.dataset.im);
        if (t.dataset.kt) return formKatrol(t.dataset.kt);
        if (t.dataset.del) { const k = D.komponen.find(x => x.id === t.dataset.del); if (await L.confirm('Hapus komponen nilai?', 'Komponen <b>' + esc(k.nama) + '</b> beserta seluruh nilai manualnya akan dihapus. Nilai hasil scan LJK tidak terhapus.', 'Hapus', true)) { try { await L.api('nilai.komponen.hapus', { id: k.id }); L.toast('Komponen dihapus.', 'ok'); if (await muat()) gambar(); } catch (err) { L.toast(err.message, 'err'); } } }
      };
      root.onclick = this._klik;
      if (await muat() && $('#nbox')) gambar();
    }
  };
})();
