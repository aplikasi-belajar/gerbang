/* Pembuat PDF surat keterlambatan per siswa per bulan (mengikuti draf surat final). */
(function () {
  var BULAN = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
  var HARI = ['Ahad','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'];

  function parse(t) { var p = t.split('-'); return { y: +p[0], m: +p[1], d: +p[2] }; }
  function tglPanjang(t) { var o = parse(t); return o.d + ' ' + BULAN[o.m - 1] + ' ' + o.y; }
  function hariTgl(t) {
    var o = parse(t);
    return HARI[new Date(Date.UTC(o.y, o.m - 1, o.d)).getUTCDay()] + ', ' + tglPanjang(t);
  }
  function tglDariDate(d) { return d.getDate() + ' ' + BULAN[d.getMonth()] + ' ' + d.getFullYear(); }

  /* Muat gambar logo sebagai data URL (sekali saja) */
  var logoCache = null;
  function muatLogo() {
    if (logoCache) return Promise.resolve(logoCache);
    return new Promise(function (ok, gagal) {
      var img = new Image();
      img.onload = function () {
        var c = document.createElement('canvas');
        c.width = img.naturalWidth; c.height = img.naturalHeight;
        c.getContext('2d').drawImage(img, 0, 0);
        logoCache = { data: c.toDataURL('image/png'), w: c.width, h: c.height };
        ok(logoCache);
      };
      img.onerror = function () { gagal(new Error('Logo gagal dimuat')); };
      img.src = 'assets/logo.png';
    });
  }

  /* opt: {siswa:{nama,kelas}, bulan:'2026-11', rows:[{tanggal,alasan,petugas}], kepala, tempat, sekarang:Date} */
  function buatSurat(opt) {
    return muatLogo().then(function (logo) {
      var jsPDF = window.jspdf.jsPDF;
      var doc = new jsPDF({ unit: 'mm', format: 'a4' });
      var L = 22, R = 188, CW = R - L, PAGE_H = 297, BAWAH = 285;
      var UKURAN = 10.2, LH = 4.5;
      var y;

      function font(style, size) { doc.setFont('times', style || 'normal'); doc.setFontSize(size || UKURAN); }
      function ensure(h) { if (y + h > BAWAH) { doc.addPage(); y = 20; } }

      /* ---- teks kaya: segmen [{t, b, i}] rata kiri-kanan ---- */
      function tokens(segs) {
        var out = [];
        var prevEnd = ' ';
        segs.forEach(function (s) {
          var awal = true;
          s.t.split(/\s+/).filter(Boolean).forEach(function (w) {
            var glue = awal && !/^\s/.test(s.t) && !/\s$/.test(prevEnd);
            out.push({ w: w, b: !!s.b, i: !!s.i, glue: glue }); awal = false;
          });
          prevEnd = s.t;
        });
        return out;
      }
      function styleOf(t) { return t.b ? (t.i ? 'bolditalic' : 'bold') : (t.i ? 'italic' : 'normal'); }
      function lebar(t) { font(styleOf(t)); return doc.getTextWidth(t.w); }
      function paragraf(segs, justify) {
        var toks = tokens(segs), lines = [], cur = [], curW = 0;
        font(toks.length ? styleOf(toks[0]) : 'normal'); var spasi = doc.getTextWidth(' ');
        toks.forEach(function (t) {
          var w = lebar(t), sp = (cur.length && !t.glue) ? spasi : 0;
          if (cur.length && !t.glue && curW + sp + w > CW) { lines.push(cur); cur = []; curW = 0; sp = 0; }
          curW += sp + w; cur.push(t);
        });
        if (cur.length) lines.push(cur);
        ensure(lines.length * LH + 1);
        lines.forEach(function (ln, idx) {
          var x = L, total = ln.reduce(function (a, t) { return a + lebar(t); }, 0);
          var celah = ln.filter(function (t, k) { return k > 0 && !t.glue; }).length;
          var gap = (justify && idx < lines.length - 1 && celah > 0) ? (CW - total) / celah : spasi;
          ln.forEach(function (t, k) { if (k > 0 && !t.glue) x += gap; font(styleOf(t)); doc.text(t.w, x, y); x += lebar(t); });
          y += LH;
        });
        y += 1.2;
      }
      function baris(teks, style, x, align) { font(style); doc.text(teks, x === undefined ? L : x, y, align ? { align: align } : undefined); }

      /* ---- KOP ---- */
      var lh = 21.5, lw = lh * logo.w / logo.h;
      doc.addImage(logo.data, 'PNG', L, 8, lw, lh);
      doc.setTextColor(0);
      font('bold', 12.5); doc.text('YAYASAN SAFINATUL HUDA JEPARA', 105, 14.5, { align: 'center' });
      font('bold', 17);   doc.text('MI SAFINATUL HUDA', 105, 21, { align: 'center' });
      font('bold', 11.5); doc.text('SOWAN KIDUL KEDUNG JEPARA', 105, 26.6, { align: 'center' });
      font('bolditalic', 8.3);
      var a1 = 'Alamat : ', a2 = 'Jl. MI. Safinatul Huda, Rt. 03 Rw. 03, Sowan Kidul, Kedung, Jepara. KP. 59463.';
      var wa1 = doc.getTextWidth(a1); font('italic', 8.3); var wa2 = doc.getTextWidth(a2);
      var xa = 105 - (wa1 + wa2) / 2;
      font('bolditalic', 8.3); doc.text(a1, xa, 30.6); font('italic', 8.3); doc.text(a2, xa + wa1, 30.6);
      var e1 = 'Email: ', e2 = 'misafinatulhuda59@gmail.com  ', e3 = 'Website : ', e4 = 'misafinatulhuda.sch.id';
      font('bolditalic', 8.3); var we1 = doc.getTextWidth(e1), we3 = doc.getTextWidth(e3);
      font('italic', 8.3); var we2 = doc.getTextWidth(e2), we4 = doc.getTextWidth(e4);
      var xe = 105 - (we1 + we2 + we3 + we4) / 2;
      font('bolditalic', 8.3); doc.text(e1, xe, 34.2);
      font('italic', 8.3); doc.text(e2, xe + we1, 34.2);
      font('bolditalic', 8.3); doc.text(e3, xe + we1 + we2, 34.2);
      font('italic', 8.3); doc.text(e4, xe + we1 + we2 + we3, 34.2);
      doc.setLineWidth(0.9); doc.line(L, 37.3, R, 37.3);
      doc.setLineWidth(0.2); doc.line(L, 38.9, R, 38.9);

      /* ---- Nomor, lampiran, perihal ---- */
      var sk = opt.sekarang, tahun = sk.getFullYear();
      y = 44.5;
      baris('Nomor'); baris(':', 'normal', L + 20); baris('........./MI-SH/......../' + tahun, 'normal', L + 23);
      baris(opt.tempat + ', ' + tglDariDate(sk), 'normal', R, 'right'); y += LH + 0.4;
      baris('Lampiran'); baris(':', 'normal', L + 20); baris('-', 'normal', L + 23); y += LH + 0.4;
      baris('Perihal'); baris(':', 'normal', L + 20);
      baris('Kerja Sama Perbaikan Kedisiplinan Kehadiran Ananda', 'bold', L + 23); y += LH + 3.4;

      baris('Yth. Bapak/Ibu Orang Tua/Wali dari'); y += LH + 0.3;
      baris('Nama'); baris(':', 'normal', L + 20); baris(opt.siswa.nama, 'bold', L + 23); y += LH + 0.3;
      baris('Kelas'); baris(':', 'normal', L + 20); baris(opt.siswa.kelas, 'bold', L + 23); y += LH + 0.3;
      baris('di tempat'); y += LH + 2.2;

      var bulanLabel = BULAN[parse(opt.bulan + '-01').m - 1] + ' ' + parse(opt.bulan + '-01').y;
      paragraf([{ t: "Assalamu'alaikum warahmatullahi wabarakatuh.", i: true }], false);
      paragraf([
        { t: 'Semoga Bapak/Ibu beserta keluarga senantiasa dalam lindungan dan kemudahan dari Allah SWT. Melalui surat ini, kami menyampaikan rekap keterlambatan ananda ' },
        { t: opt.siswa.nama, b: true }, { t: ' selama bulan ' }, { t: bulanLabel, b: true },
        { t: ', sebagai bahan kerja sama antara madrasah dan orang tua dalam membina kedisiplinan ananda.' }
      ], true);
      paragraf([{ t: 'Kehadiran tepat waktu sangat berpengaruh pada belajar ananda. Siswa yang terlambat berpotensi tertinggal kegiatan pembuka dan materi awal pelajaran, serta dapat mengganggu suasana belajar teman-temannya. Berikut rekap keterlambatan ananda:' }], true);

      /* ---- tabel rekap ---- */
      var body = opt.rows.map(function (r, i) { return [String(i + 1), hariTgl(r.tanggal), r.alasan, r.petugas]; });
      body.push([{ content: 'Jumlah keterlambatan bulan ini: ' + opt.rows.length + ' kali', colSpan: 4,
                   styles: { fontStyle: 'bold', halign: 'left' } }]);
      doc.autoTable({
        startY: y, margin: { left: L, right: 210 - R, top: 20 },
        head: [['No', 'Hari/Tanggal', 'Alasan', 'Petugas Piket']], body: body, theme: 'grid',
        styles: { font: 'times', fontSize: 9.8, textColor: 0, lineColor: 0, lineWidth: 0.18, cellPadding: { top: 0.85, bottom: 0.85, left: 1.8, right: 1.8 }, valign: 'middle' },
        headStyles: { fillColor: [221, 235, 221], textColor: 0, fontStyle: 'bold', halign: 'center' },
        columnStyles: { 0: { cellWidth: 9, halign: 'center' }, 1: { cellWidth: 44 }, 2: { cellWidth: 40 }, 3: { cellWidth: CW - 93 } }
      });
      y = doc.lastAutoTable.finalY + 6.4;

      paragraf([{ t: 'Kami memahami bahwa setiap keluarga memiliki kesibukan dan kendala masing-masing di pagi hari. Untuk itu kami mohon dukungan Bapak/Ibu agar membantu ananda mempersiapkan diri sejak malam hari, antara lain menyiapkan seragam dan perlengkapan sekolah, menyelesaikan PR, tidur lebih awal, serta membangunkan ananda dan berangkat lebih pagi. Dari pihak madrasah, kami juga akan terus membimbing ananda di sekolah.' }], true);
      paragraf([{ t: 'Dengan kerja sama yang baik, kami berharap pada bulan berikutnya ananda dapat hadir tepat waktu. Mohon Bapak/Ibu menuliskan tanggapan pada kolom di bawah ini, menandatangani surat ini, dan mengembalikannya kepada wali kelas melalui ananda. Atas perhatian dan kerja samanya, kami ucapkan terima kasih.' }], true);
      paragraf([{ t: "Wassalamu'alaikum warahmatullahi wabarakatuh.", i: true }], false);
      y += 1.2;

      /* ---- kotak tanggapan + tanda tangan (dijaga satu halaman) ---- */
      ensure(17 + 5 + 27);
      doc.setLineWidth(0.3); doc.rect(L, y, CW, 17);
      font('bold'); doc.text('Tanggapan Orang Tua/Wali:', L + 2, y + 4.6);
      y += 17 + 5;
      font('normal');
      doc.text('Orang Tua/Wali Siswa,', L + CW / 4, y, { align: 'center' });
      doc.text('Kepala MI Safinatul Huda,', L + CW * 3 / 4, y, { align: 'center' });
      var yn = y + 19;
      doc.setLineWidth(0.3); doc.line(L + CW / 4 - 28, yn, L + CW / 4 + 28, yn);        // garis nama wali (diisi tangan)
      font('bold'); doc.text(opt.kepala, L + CW * 3 / 4, yn, { align: 'center' });
      var wk = doc.getTextWidth(opt.kepala);
      doc.line(L + CW * 3 / 4 - wk / 2, yn + 0.8, L + CW * 3 / 4 + wk / 2, yn + 0.8);

      doc.setProperties({ title: 'Surat Keterlambatan - ' + opt.siswa.nama + ' - ' + bulanLabel, author: 'MI Safinatul Huda Sowan Kidul' });
      return { doc: doc, namaFile: ('Surat Keterlambatan - ' + opt.siswa.nama + ' - ' + bulanLabel + '.pdf').replace(/[\\/:*?"<>|]/g, '') };
    });
  }

  window.SuratPDF = { buat: buatSurat, hariTgl: hariTgl, tglPanjang: tglPanjang, BULAN: BULAN, HARI: HARI };
})();
