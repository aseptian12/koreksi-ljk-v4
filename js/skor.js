/* ===== skor.js — Skor Manual Isian Singkat & Uraian =====
   Aturan sistem: hanya Pilihan Ganda yang diperiksa otomatis (OMR).
   Isian singkat & uraian dinilai guru di halaman ini: lihat potongan gambar jawaban siswa, lalu ketik skor. */
(function () {
  'use strict';
  const L = window.L, $ = L.$, $$ = L.$$, esc = L.esc, ic = L.ic, P = (L.page = L.page || {});
  const MANUAL = ['ISIAN', 'URAIAN'];
  const adaStat = x => L.d.stat(x.id) || {};
  const f2 = n => L.num(n, 2);
  const spin = '<div class="skp" role="status" aria-label="Memuat data"><i class="sk" style="height:90px"></i><i class="sk mt" style="height:90px"></i><i class="sk mt" style="height:90px"></i></div>';
  const PER = 8;                       // kartu per halaman (gambar dimuat per halaman)
  const cropCache = {};

  /** Potong area kotak jawaban dari foto LJK (bbox 0-1000). Tanpa bbox → seluruh foto. */
  function crop(url, bbox) {
    return new Promise(res => {
      if (!Array.isArray(bbox) || bbox.length < 4 || !(bbox[2] > bbox[0]) || !(bbox[3] > bbox[1])) return res(url);
      L.img.load(url).then(im => {
        const W = im.naturalWidth, H = im.naturalHeight, px = (bbox[2] - bbox[0]) * .06, py = (bbox[3] - bbox[1]) * .1;
        const x1 = Math.max(0, bbox[0] - px) / 1000 * W, y1 = Math.max(0, bbox[1] - py) / 1000 * H, x2 = Math.min(1000, bbox[2] + px) / 1000 * W, y2 = Math.min(1000, bbox[3] + py) / 1000 * H;
        const c = document.createElement('canvas'); c.width = Math.max(10, x2 - x1); c.height = Math.max(10, y2 - y1);
        c.getContext('2d').drawImage(im, x1, y1, x2 - x1, y2 - y1, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', 0.9));
      }).catch(() => res(url));
    });
  }

  P.skor = {
    view(a) {
      const d = L.S.d, id = (a && a[0]) ? decodeURIComponent(a[0]) : '';
      const punyaManual = x => { const j = L.jumlahSoal(x.id); return (j.ISIAN + j.URAIAN) > 0 && adaStat(x).ljk > 0; };
      const daftar = d.ujian.filter(punyaManual);
      let pil = id && daftar.some(x => x.id === id) ? id : ((daftar.filter(x => adaStat(x).manual > 0)[0] || daftar[0] || {}).id || '');
      this.id = pil;
      const head = x => L.pageHead('Ujian / Skor manual', 'Skor Manual Isian Singkat &amp; Uraian', 'Pilihan ganda dinilai otomatis. Isian singkat dan uraian dinilai guru dalam tabel seperti Excel: siswa ke bawah, nomor soal ke samping. Klik sel untuk melihat gambar jawaban, lalu ketik skornya.', x || '');
      if (!pil) return head() + L.kosong('edit', 'Belum ada LJK untuk dinilai manual', 'Skor manual muncul setelah LJK ujian yang memiliki soal isian singkat atau uraian diunggah.', '<a class="btn pri" href="#/unggah">Unggah LJK</a>');
      const sel = '<select class="in" id="uj" aria-label="Pilih ujian" style="width:auto;min-width:220px;max-width:calc(100vw - 40px)">' + L.opt(daftar, 'id', x => x.nama + ' (' + L.d.namaKelas(x.kelasId) + ')' + (adaStat(x).manual ? ' • ' + adaStat(x).manual + ' menunggu' : ''), pil) + '</select>';
      return head(sel) + '<div id="sbox">' + spin + '</div>';
    },

    async mount(root) {
      if (!this.id) return;
      const id = this.id;
      let jenisF = 'semua', hanyaBelum = false, fQ = '', JW = null, sibuk = false, fokus = null;
      const draft = {};                // jawabanId -> { skor, catatan } (belum disimpan)
      $('#uj').onchange = e => { location.hash = '#/skor/' + encodeURIComponent(e.target.value); };
      try { JW = await L.loadJawaban(id, true); } catch (e) { L.err(e); }
      if (!$('#sbox')) return;
      if (!JW) { $('#sbox').innerHTML = L.kosong('warn', 'Gagal memuat data', '', '<button class="btn" onclick="location.reload()">Muat ulang</button>'); return; }

      const semua = () => JW.jawaban.filter(j => MANUAL.indexOf(j.jenis) >= 0);
      const belum = j => j.status === 'Belum Dinilai';
      const byId = jid => JW.jawaban.find(x => x.id === jid);
      const siswaNama = sid => (L.d.siswa(sid) || {}).nama || '—';
      const ada = () => semua();
      /* kolom = nomor soal manual; baris = siswa. Peta sel: siswaId|nomor → jawaban */
      const peta = () => { const m = {}; ada().forEach(j => { m[j.siswaId + '|' + j.nomor] = j; }); return m; };
      const kolom = () => {
        const k = {}; ada().forEach(j => { if (!k[j.nomor]) k[j.nomor] = { nomor: j.nomor, jenis: j.jenis, maks: j.skorMaks, soalId: j.soalId, ids: [] }; k[j.nomor].ids.push(j.id); });
        return Object.keys(k).map(Number).sort((a, b) => a - b).map(n => k[n]).filter(c => jenisF === 'semua' || c.jenis === jenisF);
      };
      const nilaiTampil = j => draft[j.id] ? draft[j.id].skor : (belum(j) ? '' : j.skor);
      const kotor = () => Object.keys(draft).length;
      const num = v => { const n = Number(String(v).replace(',', '.')); return v === '' || v == null || isNaN(n) ? null : n; };
      const salah = (j, v) => { if (v === '' || v == null) return false; const n = num(v); return n === null || n < 0 || n > j.skorMaks + 1e-9; };
      const fmt = v => v === '' || v == null ? '' : String(Math.round(Number(v) * 100) / 100).replace('.', ',');

      function acuan(j) {
        const b = L.d.bank(j.soalId) || {};
        if (j.jenis === 'ISIAN') return b.kunci ? '<b>Acuan jawaban:</b> ' + esc(b.kunci) + ((b.variasi || []).length ? ' <span class="faint">(variasi: ' + b.variasi.map(esc).join(', ') + ')</span>' : '') : '';
        return b.jawabanIdeal ? '<b>Acuan jawaban:</b> ' + esc(L.potong(b.jawabanIdeal, 260)) : '';
      }
      function siswaBaris() {
        const m = peta(), K = kolom(), q = fQ.toLowerCase();
        const sid = [...new Set(ada().map(j => j.siswaId))];
        return sid.map(s => ({ s: L.d.siswa(s) || { id: s, nama: '—', nis: '' }, id: s })).filter(r => {
          if (q && (r.s.nama + ' ' + r.s.nis).toLowerCase().indexOf(q) < 0) return false;
          if (hanyaBelum && !K.some(c => { const j = m[r.id + '|' + c.nomor]; return j && belum(j) && !draft[j.id]; })) return false;
          return true;
        }).sort((a, b) => String(a.s.nama).localeCompare(String(b.s.nama)));
      }
      const cls = j => draft[j.id] ? (salah(j, draft[j.id].skor) ? 'xs-err' : 'xs-draft') : (belum(j) ? 'xs-belum' : 'xs-ok');
      function sel(j) {
        if (!j) return '<td class="xs-na">—</td>';
        return '<td class="xs-c ' + cls(j) + '"><input class="xs-in" type="text" inputmode="decimal" autocomplete="off" data-skor="' + esc(j.id) + '" value="' + esc(fmt(nilaiTampil(j))) + '" aria-label="Skor nomor ' + j.nomor + ' ' + esc(siswaNama(j.siswaId)) + '"></td>';
      }
      function jumlahBaris(sid, m, K) {
        let t = 0, n = 0;
        K.forEach(c => { const j = m[sid + '|' + c.nomor]; if (!j) return; const v = num(nilaiTampil(j)); if (v !== null) { t += v; n++; } });
        return n ? f2(t) : '';
      }
      function tabel() {
        const K = kolom(), R = siswaBaris(), m = peta();
        if (!K.length) return L.kosong('edit', 'Tidak ada soal untuk jenis ini', 'Pilih jenis soal lain.', '');
        if (!R.length) return L.kosong('checkc', hanyaBelum ? 'Semua jawaban sudah dinilai 🎉' : 'Tidak ada siswa', hanyaBelum ? 'Tidak ada skor yang masih kosong.' : 'Ubah pencarian untuk melihat siswa lain.', hanyaBelum ? '<a class="btn pri" href="#/hasil/' + encodeURIComponent(id) + '">Lihat hasil ujian</a>' : '');
        const th = K.map(c => '<th class="xs-h"><div class="xs-no">No. ' + c.nomor + '</div><div class="tiny">' + (c.jenis === 'ISIAN' ? 'Isian' : 'Uraian') + ' · maks ' + f2(c.maks) + '</div><div class="xs-fill"><button class="xs-mini" data-fill="' + c.nomor + '|1" title="Isi semua sel kosong dengan skor penuh">✓ kosong</button><button class="xs-mini" data-fill="' + c.nomor + '|0" title="Isi semua sel kosong dengan 0">0 kosong</button></div></th>').join('');
        const tr = R.map((r, i) => '<tr data-s="' + esc(r.id) + '"><td class="xs-n">' + (i + 1) + '</td><td class="xs-nm"><b>' + esc(r.s.nama) + '</b><div class="tiny muted mono">' + esc(r.s.nis || '') + '</div></td>' + K.map(c => sel(m[r.id + '|' + c.nomor])).join('') + '<td class="xs-tot mono" data-tot="' + esc(r.id) + '">' + jumlahBaris(r.id, m, K) + '</td></tr>').join('');
        return '<div class="xs-wrap"><table class="xs"><thead><tr><th class="xs-n">No</th><th class="xs-nm">Nama siswa</th>' + th + '<th class="xs-tot">Jumlah</th></tr></thead><tbody>' + tr + '</tbody></table></div>';
      }
      function ringkas() {
        const all = semua(), n = all.length, done = all.filter(j => !belum(j)).length, pct = n ? Math.round(done / n * 100) : 100;
        const sis = new Set(all.filter(belum).map(j => j.siswaId)).size;
        $('#sring').innerHTML = '<div class="row between wrap" style="gap:12px"><div><b>' + done + ' dari ' + n + '</b> jawaban isian/uraian sudah dinilai <span class="badge ' + (pct === 100 ? 'ok' : 'pri') + '" style="margin-left:6px">' + pct + '%</span></div><div class="small muted">' + (sis ? sis + ' siswa masih menunggu skor' : 'Semua siswa sudah dinilai') + '</div></div><div class="wbar mt"><i style="width:' + pct + '%;background:var(--ok)"></i></div>';
      }
      function bar() {
        const k = kotor();
        $('#sbar').innerHTML = '<span class="small muted grow">' + (k ? '<b>' + k + '</b> skor belum disimpan' : 'Semua perubahan sudah tersimpan') + ' · <span class="faint">Enter ↓ · Tab → · panah · tempel dari Excel · Ctrl+S simpan</span></span><button class="btn pri" data-a="simpan"' + (k ? '' : ' disabled') + '>' + ic('save', 15) + ' Simpan ' + (k ? k + ' skor' : 'skor') + '</button>';
      }
      function gridHtml() { $('#sgrid').innerHTML = tabel(); fokus = null; panel(null); }

      /* ---------- panel pratinjau jawaban (sel yang sedang aktif) ---------- */
      async function panel(j) {
        const p = $('#spanel'); if (!p) return;
        if (!j) { p.innerHTML = '<div class="muted small" style="padding:6px">Klik sebuah sel skor untuk melihat potongan gambar jawaban siswa dan kunci acuannya di sini.</div>'; return; }
        const d0 = draft[j.id], cat = d0 ? d0.catatan : (j.catatanGuru || '');
        p.innerHTML = '<div class="row between wrap"><div><b>' + esc(siswaNama(j.siswaId)) + '</b></div><span class="badge ' + (j.jenis === 'ISIAN' ? 'sky' : 'warn') + '">No. ' + j.nomor + ' · ' + (j.jenis === 'ISIAN' ? 'Isian' : 'Uraian') + '</span></div>' +
          '<div class="mt" style="background:#fff;border:1px solid var(--line);border-radius:10px;padding:8px;overflow:auto;max-height:240px"><div id="pcrop" style="min-height:48px;display:flex;align-items:center;justify-content:center;color:#666"><span class="spin" style="width:16px;height:16px;border-width:2px"></span></div></div>' +
          (acuan(j) ? '<div class="small mt muted">' + acuan(j) + '</div>' : '') +
          '<div class="row gap-s mt"><span class="small muted">Skor maks ' + f2(j.skorMaks) + '</span><button class="btn sm" data-q="0">0</button><button class="btn sm" data-q="0.5">½</button><button class="btn sm" data-q="1">Penuh</button></div>' +
          '<label class="f mt">Catatan (opsional)</label><input class="in" id="pcat" maxlength="200" value="' + esc(cat) + '" placeholder="mis. benar sebagian">';
        const kunci = j.id + '|' + JSON.stringify(j.bbox);
        try {
          if (!cropCache[kunci]) { const url = await L.gambar(j.ljkId); cropCache[kunci] = await crop(url, j.bbox); }
          const el = $('#pcrop'); if (el && fokus === j.id) el.innerHTML = '<img alt="Jawaban siswa nomor ' + j.nomor + '" src="' + cropCache[kunci] + '" style="max-width:100%;height:auto;display:block">';
          prefetchTetangga(j);
        } catch (e) { const el = $('#pcrop'); if (el) el.innerHTML = '<span class="tiny" style="text-align:center;padding:6px">Gambar LJK tidak tersedia (pada mode demo gambar hanya ada untuk LJK yang diunggah di sesi ini).</span>'; }
      }

      /** Muat di latar belakang foto 3 siswa berikutnya (urutan baris tabel) agar pindah sel terasa instan. */
      function prefetchTetangga(j) {
        try {
          const urut = [...new Set([...document.querySelectorAll('#sgrid [data-skor]')].map(e => { const x = byId(e.dataset.skor); return x && x.ljkId; }).filter(Boolean))];
          const i = urut.indexOf(j.ljkId); if (i >= 0) L.gambarPrefetch(urut.slice(i + 1, i + 4));
        } catch (e) { /* abaikan */ }
      }
      function kerangka() {
        const all = semua();
        $('#sbox').innerHTML = '<div class="card flat mb" id="sring"></div>' +
          '<div class="card flat mb"><div class="fbar wrap" style="gap:10px"><div class="seg"><button data-jf="semua" class="' + (jenisF === 'semua' ? 'on' : '') + '">Semua soal</button><button data-jf="ISIAN" class="' + (jenisF === 'ISIAN' ? 'on' : '') + '">Isian singkat</button><button data-jf="URAIAN" class="' + (jenisF === 'URAIAN' ? 'on' : '') + '">Uraian</button></div>' +
          '<label class="small row gap-s" style="cursor:pointer"><input type="checkbox" id="sbl"' + (hanyaBelum ? ' checked' : '') + '> Hanya yang belum dinilai (' + all.filter(belum).length + ')</label>' +
          '<div class="search grow" style="max-width:260px"><input class="in" id="sq" placeholder="Cari nama / NIS…" value="' + esc(fQ) + '"></div></div>' +
          '<div class="tiny muted mt"><span class="xs-key xs-belum"></span> belum dinilai <span class="xs-key xs-draft"></span> diubah, belum disimpan <span class="xs-key xs-ok"></span> sudah dinilai <span class="xs-key xs-err"></span> di luar rentang</div></div>' +
          '<div class="xs-layout"><div id="sgrid" class="card pad0"></div><aside class="card flat xs-panel" id="spanel"></aside></div><div class="stickybar" id="sbar"></div>';
        ringkas(); gridHtml(); bar();
        try { const awal = [...new Set([...document.querySelectorAll('#sgrid [data-skor]')].slice(0, 40).map(e => { const x = byId(e.dataset.skor); return x && x.ljkId; }).filter(Boolean))]; L.gambarPrefetch(awal.slice(0, 3)); } catch (e) { /* abaikan */ }
      }

      // Ringkasan dashboard disegarkan di latar belakang & digabung (debounce) — tidak membebani server tepat setelah simpan
      let tSegar = null;
      function segarkanRingkasan() { clearTimeout(tSegar); tSegar = setTimeout(() => { L.bootstrap().catch(() => { }); }, 2500); }
      async function simpan() {
        if (sibuk) return; const ids = Object.keys(draft); if (!ids.length) return;
        for (const k of ids) { const j = byId(k); if (j && salah(j, draft[k].skor)) { L.toast('Skor nomor ' + j.nomor + ' (' + siswaNama(j.siswaId) + ') harus 0 – ' + f2(j.skorMaks) + '.', 'err'); const el = $('[data-skor="' + k + '"]'); if (el) el.focus(); return; } }
        sibuk = true; const tb = $('#sbar [data-a="simpan"]'); if (tb) L.btnBusy(tb, true, 'Menyimpan…');
        try {
          let total = 0;
          for (let i = 0; i < ids.length; i += 300) {
            const r = await L.api('skor.simpan', { ujianId: id, rows: ids.slice(i, i + 300).map(k => ({ jawabanId: k, skor: String(draft[k].skor).replace(',', '.'), catatan: draft[k].catatan || '' })) });
            r.jawaban.forEach(a => { const ix = JW.jawaban.findIndex(x => x.id === a.id); if (ix >= 0) JW.jawaban[ix] = a; delete draft[a.id]; });
            r.ljk.forEach(l => { const li = JW.ljk.findIndex(x => x.id === l.id); if (li >= 0) JW.ljk[li] = l; const sl = (L.S.d.ljk || []).findIndex(x => x.id === l.id); if (sl >= 0) L.S.d.ljk[sl] = l; });
            r.hasil.forEach(h => { const hi = JW.hasil.findIndex(x => x.id === h.id); if (hi >= 0) JW.hasil[hi] = h; else JW.hasil.push(h); });
            total += r.disimpan;
          }
          L.toast(total + ' skor tersimpan.'); delete L.S.jw[id]; segarkanRingkasan();
        } catch (e) { L.err(e); } finally { sibuk = false; }
        kerangka();
      }

      /* ---------- util grid ---------- */
      const setDraft = (jid, skor, cat) => { const j = byId(jid); if (!j) return; const d0 = draft[jid] || { skor: belum(j) ? '' : j.skor, catatan: j.catatanGuru || '' }; if (skor !== undefined) d0.skor = skor; if (cat !== undefined) d0.catatan = cat; const sama = String(d0.skor) === String(belum(j) ? '' : j.skor) && (d0.catatan || '') === (j.catatanGuru || ''); if (sama) delete draft[jid]; else draft[jid] = d0; };
      const segarSel = jid => {
        const inp = $('[data-skor="' + jid + '"]'); if (!inp) return; const j = byId(jid), td = inp.parentElement;
        td.className = 'xs-c ' + cls(j);
        const tot = $('[data-tot="' + j.siswaId + '"]'); if (tot) tot.textContent = jumlahBaris(j.siswaId, peta(), kolom());
      };
      const ubahSel = (inp, v) => { inp.value = v; setDraft(inp.dataset.skor, v); segarSel(inp.dataset.skor); };
      const sel2 = () => $$('#sgrid .xs-in');
      const posisi = inp => { const tr = inp.closest('tr'), td = inp.closest('td'); return { r: [...tr.parentElement.children].indexOf(tr), c: [...tr.children].indexOf(td) }; };
      const di = (r, c) => { const tr = $('#sgrid tbody').children[r]; if (!tr) return null; const td = tr.children[c]; return td ? td.querySelector('.xs-in') : null; };
      const pindah = (inp, dr, dc) => {
        const rows = $('#sgrid tbody').children; let { r, c } = posisi(inp);
        for (let n = 0; n < 500; n++) {
          r += dr; c += dc;
          if (r < 0 || r >= rows.length || c < 0 || c >= rows[r].children.length) return false;
          const t = di(r, c); if (t) { t.focus(); t.select(); return true; }
        }
        return false;
      };

      /* ---------- interaksi ---------- */
      root.oninput = e => {
        const t = e.target;
        if (t.dataset.skor) { setDraft(t.dataset.skor, t.value); segarSel(t.dataset.skor); bar(); }
        else if (t.id === 'pcat' && fokus) { setDraft(fokus, undefined, t.value); segarSel(fokus); bar(); }
        else if (t.id === 'sq') { fQ = t.value; gridHtml(); }
      };
      root.onchange = e => { if (e.target.id === 'sbl') { hanyaBelum = e.target.checked; gridHtml(); } };
      root.addEventListener('focusin', e => { const t = e.target; if (t.dataset && t.dataset.skor) { fokus = t.dataset.skor; const j = byId(fokus); if (j) panel(j); t.dataset.sel = '1'; setTimeout(() => { try { t.select(); } catch (x) { } }, 0); } });
      root.addEventListener('mouseup', e => { const t = e.target; if (t.dataset && t.dataset.sel && t.dataset.skor) { e.preventDefault(); delete t.dataset.sel; } });
      root.onkeydown = e => {
        const t = e.target; if (!t.dataset || !t.dataset.skor) return;
        if (e.key === 'Enter') { e.preventDefault(); if (!pindah(t, e.shiftKey ? -1 : 1, 0)) t.blur(); }
        else if (e.key === 'ArrowDown') { e.preventDefault(); pindah(t, 1, 0); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); pindah(t, -1, 0); }
        else if (e.key === 'ArrowRight' && t.selectionStart === t.value.length && t.selectionEnd === t.value.length) { e.preventDefault(); pindah(t, 0, 1); }
        else if (e.key === 'ArrowLeft' && t.selectionStart === 0 && t.selectionEnd === 0) { e.preventDefault(); pindah(t, 0, -1); }
        else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); simpan(); }
      };
      /* tempel blok dari Excel/Sheets: isi sel mulai dari sel aktif ke kanan & bawah */
      root.onpaste = e => {
        const t = e.target; if (!t.dataset || !t.dataset.skor) return;
        const txt = (e.clipboardData || window.clipboardData).getData('text'); if (!/[\t\n]/.test(txt.replace(/\n$/, ''))) return;
        e.preventDefault();
        const baris = txt.replace(/\r/g, '').replace(/\n$/, '').split('\n').map(r => r.split('\t')), p0 = posisi(t); let n = 0, lewat = 0;
        baris.forEach((cols, i) => cols.forEach((v, k) => { const inp = di(p0.r + i, p0.c + k); if (!inp) { lewat++; return; } ubahSel(inp, v.trim()); n++; }));
        bar(); L.toast(n + ' sel ditempel' + (lewat ? ', ' + lewat + ' di luar tabel dilewati' : '') + '. Periksa lalu simpan.', 'ok');
      };
      root.onclick = e => {
        const t = e.target.closest('button'); if (!t) return;
        if (t.dataset.jf) { jenisF = t.dataset.jf; kerangka(); return; }
        if (t.dataset.fill) { const [no, p] = t.dataset.fill.split('|'); let n = 0; ada().filter(j => String(j.nomor) === no && belum(j) && !draft[j.id]).forEach(j => { if (!$('[data-skor="' + j.id + '"]')) return; const v = p === '1' ? j.skorMaks : 0; setDraft(j.id, v); const inp = $('[data-skor="' + j.id + '"]'); inp.value = fmt(v); segarSel(j.id); n++; }); bar(); L.toast(n ? n + ' sel kosong diisi. Periksa lalu simpan.' : 'Tidak ada sel kosong.', n ? 'ok' : 'warn'); return; }
        if (t.dataset.q != null && t.closest('#spanel') && fokus) { const j = byId(fokus); if (!j) return; const v = Math.round(j.skorMaks * Number(t.dataset.q) * 100) / 100; setDraft(j.id, v); const inp = $('[data-skor="' + j.id + '"]'); if (inp) { inp.value = fmt(v); segarSel(j.id); inp.focus(); } bar(); return; }
        if (t.dataset.a === 'simpan') simpan();
      };
      this._bf = e => { if (kotor()) { e.preventDefault(); e.returnValue = ''; } };
      window.addEventListener('beforeunload', this._bf);
      kerangka();
    },
    unmount() { if (this._bf) window.removeEventListener('beforeunload', this._bf); }
  };
})();
