/* Aplikasi Pencatatan Siswa Terlambat - MI Safinatul Huda */
(function () {
  'use strict';
  var CFG = window.APP_CONFIG;
  var $ = function (id) { return document.getElementById(id); };
  var BULAN = SuratPDF.BULAN;
  var DEMO = !CFG.API_URL;

  var sesi = { pin: '' };
  var S = { init: null, kelas: '', no: 0, siswa: null, histori: [], semKey: '', sibuk: false };

  /* ---------- util tampilan ---------- */
  function el(tag, attrs, teks) {
    var e = document.createElement(tag);
    if (attrs) for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (teks !== undefined) e.textContent = teks;
    return e;
  }
  function isi(select, items, placeholder) {
    select.innerHTML = '';
    if (placeholder) { var o = el('option', { value: '' }, placeholder); select.appendChild(o); }
    items.forEach(function (it) { select.appendChild(el('option', { value: it.v }, it.t)); });
  }
  var toastTimer;
  function toast(pesan, galat) {
    var t = $('toast'); t.textContent = pesan; t.className = 'toast' + (galat ? ' err' : '');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.className = 'toast hidden'; }, galat ? 5000 : 2800);
  }
  function sibuk(ya) {
    S.sibuk = ya;
    ['btnSimpan', 'btnPdf', 'btnMasuk'].forEach(function (id) { $(id).disabled = ya || ($(id).dataset.nonaktif === '1'); });
  }

  /* ---------- lapisan API ---------- */
  function api(aksi, data) {
    if (DEMO) return Demo.panggil(aksi, sesi.pin, data || {});
    var badan = JSON.stringify(Object.assign({ action: aksi, pin: sesi.pin }, data || {}));
    return fetch(CFG.API_URL, { method: 'POST', body: badan, redirect: 'follow' })
      .catch(function () { throw new Error('Tidak ada koneksi internet. Coba lagi.'); })
      .then(function (r) { return r.json(); })
      .then(function (j) { if (!j.ok) throw new Error(j.error || 'Terjadi kesalahan'); return j.data; });
  }
  function tanganiGalat(e) {
    if (/PIN salah/.test(e.message) && $('app').classList.contains('hidden') === false) { keluar(true); }
    toast(e.message, true);
  }

  /* ---------- tanggal ---------- */
  function pecah(t) { var p = t.split('-'); return { y: +p[0], m: +p[1], d: +p[2] }; }
  function tglPendek(t) {
    var o = pecah(t), h = SuratPDF.HARI[new Date(Date.UTC(o.y, o.m - 1, o.d)).getUTCDay()];
    h = { Ahad: 'Ahd' }[h] || h.slice(0, 3);
    return h + ', ' + o.d + ' ' + BULAN[o.m - 1].slice(0, 3) + ' ' + o.y;
  }
  function semLabel(k) { var p = k.split('|'); return p[1] + ' ' + p[0]; }   // "2026/2027|Gasal"

  /* ---------- masuk / keluar ---------- */
  function simpanPin(pin, ingat) {
    try { ingat ? localStorage.setItem('pinPiket', pin) : localStorage.removeItem('pinPiket'); } catch (e) {}
  }
  function bacaPin() { try { return localStorage.getItem('pinPiket') || ''; } catch (e) { return ''; } }

  function masuk(pin, ingat, otomatis) {
    sesi.pin = pin; sibuk(true); $('loginError').textContent = '';
    return api('init').then(function (d) {
      S.init = d; simpanPin(pin, ingat);
      $('login').classList.add('hidden'); $('app').classList.remove('hidden');
      siapkanApp(); tampilkan('utama'); sejajarkanLogo();
    }).catch(function (e) {
      sesi.pin = '';
      if (!otomatis) $('loginError').textContent = e.message; else simpanPin('', false);
    }).then(function () { sibuk(false); });
  }
  function keluar(paksa) {
    sesi.pin = ''; if (!paksa) simpanPin('', false); else simpanPin('', false);
    $('app').classList.add('hidden'); $('login').classList.remove('hidden'); $('pin').value = '';
  }

  /* ---------- layar utama ---------- */
  function siapkanApp() {
    var d = S.init, n = d.now;
    var o = pecah(n.tanggal);
    $('chipHari').textContent = n.hari + ', ' + ('0' + o.d).slice(-2) + '/' + ('0' + o.m).slice(-2) + '/' + o.y;
    $('chipSemester').textContent = n.semester + ' ' + n.tahunAjaran;
    $('chipPetugas').textContent = (d.petugasHariIni || 'belum diatur');
    $('bannerDemo').classList.toggle('hidden', !DEMO);
    var bl = $('bannerLibur');
    bl.classList.toggle('hidden', !d.libur.libur); bl.textContent = d.libur.alasan + '. Pencatatan dinonaktifkan.';
    $('btnSimpan').dataset.nonaktif = d.libur.libur ? '1' : '0'; $('btnSimpan').disabled = d.libur.libur;

    var kelasList = Object.keys(d.kelas).sort(function (a, b) { return parseInt(a) - parseInt(b) || (a < b ? -1 : 1); });
    isi($('selKelas'), kelasList.map(function (k) { return { v: k, t: 'Kelas ' + k }; }), '- pilih -');
    isi($('selAbsen'), [], '- pilih kelas -'); $('selAbsen').disabled = true;
    var alasanUrut = CFG.ALASAN.slice().sort(function (a, b) { return a.localeCompare(b, 'id'); });
    isi($('selAlasan'), alasanUrut.map(function (a) { return { v: a, t: a }; }).concat([{ v: '__lain', t: 'Lainnya (ketik sendiri)' }]), '- pilih alasan -');
    isi($('selPetugas'), d.daftarPetugas.map(function (p) { return { v: p, t: p }; }));
    $('selPetugas').value = d.petugasHariIni || (d.daftarPetugas[0] || '');
    $('selPetugas').classList.add('hidden'); $('btnGantiPetugas').classList.remove('hidden'); perbaruiTeksPetugas();
    if (!d.petugasHariIni) tampilkanPilihPetugas();
    $('areaSiswa').classList.add('hidden');
    S.kelas = ''; S.no = 0; fokusKartu(false);
  }

  // Gulir sampai kartu siswa tampil utuh di bagian atas. Diulang beberapa kali karena di HP
  // tata letak bisa bergeser (dropdown menutup, bilah alamat browser berubah, riwayat dimuat).
  function gulirKeKartuSiswa(langsung) {
    function ke(perilaku) {
      var el = $('cardSiswa'); if (!el || $('areaSiswa').classList.contains('hidden')) return;
      var hd = document.querySelector('.top'), off = (hd ? hd.getBoundingClientRect().height : 0) + 10;
      var y = el.getBoundingClientRect().top + window.pageYOffset - off;
      if (Math.abs(el.getBoundingClientRect().top - off) > 2) window.scrollTo({ top: Math.max(0, y), behavior: perilaku });
    }
    if (langsung) { ke('auto'); return; }
    window.requestAnimationFrame(function () { ke('smooth'); });
    setTimeout(function () { ke('auto'); }, 450);
    setTimeout(function () { ke('auto'); }, 900);
  }

  function fokusKartu(kePencatatan) {
    $('cardPilih').classList.toggle('utama', !kePencatatan);
    $('cardCatat').classList.toggle('utama', !!kePencatatan);
  }

  function pilihKelas() {
    var k = $('selKelas').value; S.kelas = k; S.no = 0; $('areaSiswa').classList.add('hidden'); fokusKartu(false);
    if (!k) { isi($('selAbsen'), [], '- pilih kelas -'); $('selAbsen').disabled = true; return; }
    isi($('selAbsen'), S.init.kelas[k].map(function (s) { return { v: String(s.no), t: s.no + ' - ' + s.nama }; }), '- pilih nomor absen -');
    $('selAbsen').disabled = false; $('selAbsen').focus();
  }

  function pilihAbsen() {
    var no = Number($('selAbsen').value); S.no = no;
    if (!no) { $('areaSiswa').classList.add('hidden'); fokusKartu(false); return; }
    S.siswa = S.init.kelas[S.kelas].filter(function (s) { return s.no === no; })[0];
    $('areaSiswa').classList.remove('hidden'); fokusKartu(true);
    $('siswaNama').textContent = S.siswa.nama;
    $('siswaInfo').textContent = 'Kelas ' + S.kelas + ' - No. absen ' + S.siswa.no;
    gulirKeKartuSiswa();
    $('selAlasan').value = ''; $('alasanLain').value = ''; $('alasanLain').classList.add('hidden');
    S.histori = []; renderHistori(); sibuk(true);
    api('histori', { idSiswa: S.siswa.id }).then(function (h) {
      if (S.no !== no) return; S.histori = h; S.semKey = ''; renderHistori();
      gulirKeKartuSiswa(true);
    }).catch(tanganiGalat).then(function () { sibuk(false); });
  }

  function semesterAktifKey() { return S.init.now.tahunAjaran + '|' + S.init.now.semester; }

  function renderHistori() {
    var aktif = semesterAktifKey();
    var keys = [aktif];
    S.histori.forEach(function (r) { var k = r.tahunAjaran + '|' + r.semester; if (keys.indexOf(k) < 0) keys.push(k); });
    keys.sort().reverse();
    if (!S.semKey || keys.indexOf(S.semKey) < 0) S.semKey = aktif;
    isi($('selSemester'), keys.map(function (k) { return { v: k, t: semLabel(k) }; })); $('selSemester').value = S.semKey;

    var rows = S.histori.filter(function (r) { return r.tahunAjaran + '|' + r.semester === S.semKey; });
    var tb = $('tabelHistori').querySelector('tbody'); tb.innerHTML = '';
    rows.forEach(function (r, i) {
      var tr = el('tr');
      tr.appendChild(el('td', { 'class': 'c-no' }, String(i + 1)));
      tr.appendChild(el('td', { 'class': 'tgl' }, tglPendek(r.tanggal)));
      var td = el('td'); td.appendChild(document.createTextNode(r.alasan));
      if (r.tanggal === S.init.now.tanggal) {
        var b = el('button', { type: 'button', 'class': 'hapus', 'aria-label': 'Hapus catatan hari ini', title: 'Hapus (salah ketik)' }, '✕');
        b.addEventListener('click', function () { hapus(r); }); td.appendChild(b);
      }
      tr.appendChild(td); tb.appendChild(tr);
    });
    $('kosong').classList.toggle('hidden', rows.length > 0);
    $('tabelHistori').classList.toggle('hidden', rows.length === 0);
    $('totalSemester').textContent = rows.length;
    renderBulan(rows);
  }

  function bulanSemester(key) {      // ["2026-07", ... ]
    var p = key.split('|'), th = p[0].split('/').map(Number), out = [];
    if (p[1] === 'Gasal') for (var m = 7; m <= 12; m++) out.push(th[0] + '-' + ('0' + m).slice(-2));
    else for (var n = 1; n <= 6; n++) out.push(th[1] + '-' + ('0' + n).slice(-2));
    return out;
  }
  function renderBulan(rowsSem) {
    var list = bulanSemester(S.semKey), prev = $('selBulan').value;
    isi($('selBulan'), list.map(function (b) {
      var n = rowsSem.filter(function (r) { return r.tanggal.indexOf(b) === 0; }).length, p = b.split('-');
      return { v: b, t: BULAN[+p[1] - 1] + ' ' + p[0] + (n ? ' (' + n + 'x terlambat)' : ' (kosong)') };
    }));
    var skrg = S.init.now.tanggal.slice(0, 7);
    $('selBulan').value = list.indexOf(prev) >= 0 ? prev : (list.indexOf(skrg) >= 0 ? skrg : list[0]);
    infoBulan();
  }
  function rowsBulan() {
    var b = $('selBulan').value;
    return S.histori.filter(function (r) { return r.tanggal.indexOf(b) === 0; });
  }
  function infoBulan() {
    var n = rowsBulan().length;
    $('infoBulan').textContent = n ? n + ' catatan akan dimuat dalam surat.' : 'Tidak ada keterlambatan pada bulan ini, surat tidak perlu dibuat.';
    $('btnPdf').dataset.nonaktif = n ? '0' : '1'; $('btnPdf').disabled = !n || S.sibuk;
  }

  /* ---------- aksi ---------- */
  function simpan() {
    var alasan = $('selAlasan').value;
    if (alasan === '__lain') alasan = $('alasanLain').value.trim();
    if (!alasan) { toast('Pilih atau ketik alasan keterlambatan dulu', true); return; }
    sibuk(true);
    api('simpan', { idSiswa: S.siswa.id, alasan: alasan, petugas: $('selPetugas').value }).then(function (h) {
      S.histori = h; S.semKey = semesterAktifKey(); renderHistori();
      $('selAlasan').value = ''; $('alasanLain').value = ''; $('alasanLain').classList.add('hidden');
      toast('Tersimpan: ' + S.siswa.nama);
    }).catch(tanganiGalat).then(function () { sibuk(false); });
  }
  function hapus(r) {
    if (!window.confirm('Hapus catatan hari ini?\n' + S.siswa.nama + ' - ' + r.alasan)) return;
    sibuk(true);
    api('hapus', { id: r.id }).then(function (h) { S.histori = h; renderHistori(); toast('Catatan dihapus'); })
      .catch(tanganiGalat).then(function () { sibuk(false); });
  }
  function unduhPdf() {
    var rows = rowsBulan(); if (!rows.length) return;
    sibuk(true);
    SuratPDF.buat({
      siswa: { nama: S.siswa.nama, kelas: S.kelas }, bulan: $('selBulan').value,
      rows: rows, kepala: S.init.pengaturan.kepala || 'Kepala Madrasah',
      tempat: S.init.pengaturan.tempat || 'Sowan Kidul', sekarang: new Date()
    }).then(function (h) { h.doc.save(h.namaFile); toast('PDF dibuat'); })
      .catch(function (e) { toast('Gagal membuat PDF: ' + e.message, true); })
      .then(function () { sibuk(false); });
  }

  /* ---------- sejajarkan logo header: atas logo = atas huruf GERBANG, bawah logo = ujung bawah huruf g pada baris slogan ke-2 ---------- */
  function sejajarkanLogo() {
    var logo = $('logoTop'), m = $('merek'), s2 = $('slogan2');
    if (!logo || !m || !s2 || $('app').classList.contains('hidden')) return;
    var ctx = document.createElement('canvas').getContext('2d');
    function garisDasar(e, teks) {            // {dasar, atasTinta}
      var cs = getComputedStyle(e), r = e.getBoundingClientRect();
      ctx.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
      var t = ctx.measureText(teks), fa = t.fontBoundingBoxAscent, fd = t.fontBoundingBoxDescent;
      var lh = parseFloat(cs.lineHeight) || r.height;
      var dasar = r.top + (lh - (fa + fd)) / 2 + fa;
      return { dasar: dasar, atasTinta: dasar - t.actualBoundingBoxAscent, bawahTinta: dasar + t.actualBoundingBoxDescent };
    }
    var g1 = garisDasar(m, 'GERBANG'), g2 = garisDasar(s2, s2.textContent);
    var induk = logo.parentElement.getBoundingClientRect();
    var INK_BAWAH = 0.9489;                       // gambar logo punya tepi transparan ~5% di bawah
    var tinggi = (g2.bawahTinta - g1.atasTinta) / INK_BAWAH;
    logo.style.height = tinggi + 'px'; logo.style.width = 'auto';
    logo.style.marginTop = (g1.atasTinta - induk.top - parseFloat(getComputedStyle(logo.parentElement).paddingTop)) + 'px';
  }
  window.addEventListener('resize', sejajarkanLogo);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(sejajarkanLogo);

  function perbaruiTeksPetugas() { $('teksPetugas').textContent = $('selPetugas').value || 'belum diatur'; }
  function tampilkanPilihPetugas() { $('selPetugas').classList.remove('hidden'); $('btnGantiPetugas').classList.add('hidden'); }
  $('btnGantiPetugas').addEventListener('click', tampilkanPilihPetugas);
  $('selPetugas').addEventListener('change', perbaruiTeksPetugas);

  /* ---------- layar peringkat: 5 terbanyak per kelas ---------- */
  var P = { semKey: '', data: null };
  function tampilkan(layar) {
    $('wrapUtama').classList.toggle('hidden', layar !== 'utama');
    $('wrapPeringkat').classList.toggle('hidden', layar !== 'peringkat');
    window.scrollTo(0, 0);
  }
  function semesterTersedia() {          // semester aktif + 3 semester sebelumnya
    var n = S.init.now, y0 = Number(n.tahunAjaran.split('/')[0]), g = n.semester === 'Gasal', out = [semesterAktifKey()];
    for (var i = 0; i < 3; i++) { if (g) { y0 -= 1; g = false; } else { g = true; } out.push(y0 + '/' + (y0 + 1) + '|' + (g ? 'Gasal' : 'Genap')); }
    return out;
  }
  function bukaPeringkat() {
    P.semKey = semesterAktifKey();
    isi($('pSemester'), semesterTersedia().map(function (k) { return { v: k, t: semLabel(k) }; })); $('pSemester').value = P.semKey;
    isiBulanPeringkat(); tampilkan('peringkat'); muatPeringkat();
  }
  function isiBulanPeringkat() {
    var list = bulanSemester(P.semKey), skrg = S.init.now.tanggal.slice(0, 7);
    isi($('pBulan'), list.map(function (b) { var p = b.split('-'); return { v: b, t: BULAN[+p[1] - 1] + ' ' + p[0] }; }));
    $('pBulan').value = list.indexOf(skrg) >= 0 ? skrg : list[list.length - 1];
  }
  function muatPeringkat() {
    sibuk(true);
    api('peringkat', { bulan: $('pBulan').value }).then(function (d) { P.data = d.kelas; renderPeringkat(); })
      .catch(tanganiGalat).then(function () { sibuk(false); });
  }
  function renderPeringkat() {
    var box = $('daftarPeringkat'), bulan = $('pBulan').value; box.innerHTML = '';
    Object.keys(P.data || {}).sort(function (a, b) { return parseInt(a) - parseInt(b) || (a < b ? -1 : 1); }).forEach(function (k) {
      var rows = (P.data && P.data[k]) || [], det = el('details', { 'class': 'kelas' });
      if (rows.length) det.setAttribute('open', '');
      var sum = el('summary'); sum.appendChild(el('span', null, 'Kelas ' + k));
      sum.appendChild(el('span', { 'class': 'jml' }, rows.length ? rows.length + ' siswa' : 'belum ada keterlambatan'));
      det.appendChild(sum);
      var isiEl = el('div', { 'class': 'isi' });
      if (!rows.length) { isiEl.appendChild(el('div', { 'class': 'kosong-kelas' }, 'Tidak ada keterlambatan pada bulan ini.')); }
      else {
        var t = el('table', { 'class': 'rank' }), th = el('thead'), trh = el('tr');
        [['No', 'c'], ['Absen', 'c'], ['Nama siswa', ''], ['Total', 'c'], ['Surat', 'c']].forEach(function (x) { trh.appendChild(el('th', x[1] ? { 'class': x[1] } : null, x[0])); });
        th.appendChild(trh); t.appendChild(th);
        var tb = el('tbody');
        rows.forEach(function (r, i) {
          var tr = el('tr'); tr.appendChild(el('td', { 'class': 'c' }, String(i + 1))); tr.appendChild(el('td', { 'class': 'c' }, String(r.no)));
          tr.appendChild(el('td', null, r.nama)); var tt = el('td', { 'class': 'tot' }); tt.appendChild(el('div', null, r.total + 'x'));
          tt.appendChild(el('div', { 'class': 'smt' }, 'smt ' + r.semTotal + 'x')); tr.appendChild(tt);
          var td = el('td', { 'class': 'c' }), b = el('button', { type: 'button', 'class': 'btn-pdf', title: 'Surat bulan terpilih' }, 'PDF');
          b.addEventListener('click', function () { unduhDariPeringkat(k, r); });
          td.appendChild(b); tr.appendChild(td); tb.appendChild(tr);
        });
        t.appendChild(tb); isiEl.appendChild(t);
      }
      det.appendChild(isiEl); box.appendChild(det);
    });
  }
  function unduhDariPeringkat(k, r) {
    var bulan = $('pBulan').value; sibuk(true);
    api('histori', { idSiswa: r.id }).then(function (h) {
      var rows = h.filter(function (x) { return x.tanggal.indexOf(bulan) === 0; });
      if (!rows.length) throw new Error('Tidak ada keterlambatan pada bulan ini');
      return SuratPDF.buat({ siswa: { nama: r.nama, kelas: k }, bulan: bulan, rows: rows, kepala: S.init.pengaturan.kepala || 'Kepala Madrasah',
                             tempat: S.init.pengaturan.tempat || 'Sowan Kidul', sekarang: new Date() });
    }).then(function (h) { h.doc.save(h.namaFile); toast('PDF dibuat'); }).catch(tanganiGalat).then(function () { sibuk(false); });
  }
  $('btnPeringkat').addEventListener('click', bukaPeringkat);
  $('btnKembali').addEventListener('click', function () { tampilkan('utama'); });
  $('pSemester').addEventListener('change', function () { P.semKey = $('pSemester').value; isiBulanPeringkat(); muatPeringkat(); });
  $('pBulan').addEventListener('change', muatPeringkat);
  $('btnBukaSemua').addEventListener('click', function () { document.querySelectorAll('#daftarPeringkat details').forEach(function (d) { d.open = true; }); });
  $('btnTutupSemua').addEventListener('click', function () { document.querySelectorAll('#daftarPeringkat details').forEach(function (d) { d.open = false; }); });

  /* ---------- pasang ---------- */
  $('formLogin').addEventListener('submit', function (e) { e.preventDefault(); masuk($('pin').value.trim(), $('ingat').checked, false); });
  $('btnKeluar').addEventListener('click', function () { keluar(false); });
  $('selKelas').addEventListener('change', pilihKelas);
  $('selAbsen').addEventListener('change', pilihAbsen);
  $('selAlasan').addEventListener('change', function () {
    var lain = $('selAlasan').value === '__lain'; $('alasanLain').classList.toggle('hidden', !lain); if (lain) $('alasanLain').focus();
  });
  $('selSemester').addEventListener('change', function () { S.semKey = $('selSemester').value; renderHistori(); });
  $('selBulan').addEventListener('change', infoBulan);
  $('btnSimpan').addEventListener('click', simpan);
  $('btnPdf').addEventListener('click', unduhPdf);

  $('demoNote').classList.toggle('hidden', !DEMO);
  var pinTersimpan = bacaPin();
  if (pinTersimpan) masuk(pinTersimpan, true, true);
})();
