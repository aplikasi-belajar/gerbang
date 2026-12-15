/* MODE DEMO: dipakai hanya jika API_URL di config.js masih kosong. Data contoh (fiktif), tersimpan di HP/browser ini saja. */
window.Demo = (function () {
  var HARI = ['Ahad', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  var PIKET = { Sabtu: 'Indah Cahya Rizki, S.Pd.,Gr.', Ahad: 'Noor Hasyim, S.Pd.,Gr', Senin: 'Ardiansyah Firman Effendi, S.Pd.,Gr',
                Selasa: 'Mohammad Ikhromul Muslimin, S.Pd.,Gr', Rabu: 'Masyuri, S.Pd.SD.', Kamis: 'M. Amin, S.Ag.' };
  var KELAS = {
    '5A': ['RICO ADITYA PRATAMA', 'SALSABILA NUR AINI', 'MUHAMMAD FAIZ ARKAN', 'NAYLA PUTRI RAMADHANI', 'DAFFA ALVARO PRASETYO', 'KHOIRUNNISA AZ ZAHRA', 'ALFIN RIZKY MAULANA', 'ZAKIYA FARAH NABILA'],
    '5B': ['AHMAD SYAFIQ HAKIM', 'LAILATUL MAGHFIROH', 'BAGUS SETIAWAN', 'NADIA SAFITRI', 'FATHIR AL GHIFARI'],
    '6A': ['MUHAMMAD IRFAN HIDAYAT', 'ANINDYA KIRANA PUTRI', 'RAFI ADITYA NUGROHO', 'SYIFA AULIA RAHMA', 'DAVA PRAMUDYA', 'HILYA NAZIFA'],
    '6B': ['AZKA MAULANA YUSUF', 'QONITA ZAHIRA', 'FARHAN ABDUL AZIZ', 'NABILA ZAHRATUL JANNAH']
  };
  var ALASAN = ['Mencari atribut seragam', 'Menjaga adik', 'Menunggu seragam disetrika', 'Menunggu diantar', 'Bangun kesiangan',
                'Menunggu sarapan', 'Menyelesaikan PR', 'Antre kamar mandi', 'Terjebak hujan', 'Kendala kendaraan', 'Terjebak macet', 'Mencari buku pelajaran'];
  var SEED = [
    ['5A', 1, ['2026-11-03','2026-11-04','2026-11-10','2026-11-15','2026-11-16','2026-11-18','2026-11-19','2026-11-24','2026-11-25','2026-11-29','2026-12-01']],
    ['5A', 2, ['2026-11-04','2026-11-10','2026-11-17','2026-12-02']],
    ['5A', 3, ['2026-11-05','2026-11-19','2026-12-06']],
    ['5A', 4, ['2026-11-08','2026-11-22','2026-12-07']],
    ['5A', 5, ['2026-11-09','2026-12-03']], ['5A', 6, ['2026-11-14']], ['5A', 7, ['2026-11-23']],
    ['5B', 1, ['2026-11-02','2026-11-16','2026-12-05']], ['5B', 2, ['2026-11-24']],
    ['6A', 1, ['2026-11-03','2026-11-12','2026-11-26','2026-12-08','2026-12-09']], ['6A', 2, ['2026-11-18','2026-12-13']]
  ];
  var KEY = 'demoCatatan_v3';

  function pad(n) { return ('0' + n).slice(-2); }
  function sekarang() {
    var d = new Date(), y = d.getFullYear(), m = d.getMonth() + 1, gasal = m >= 7;
    return { tanggal: y + '-' + pad(m) + '-' + pad(d.getDate()), jam: pad(d.getHours()) + ':' + pad(d.getMinutes()),
             hari: HARI[d.getDay()], semester: gasal ? 'Gasal' : 'Genap', tahunAjaran: gasal ? y + '/' + (y + 1) : (y - 1) + '/' + y };
  }
  function hariDari(t) { var p = t.split('-'); return HARI[new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])).getUTCDay()]; }
  function muat() {
    try { var s = localStorage.getItem(KEY); if (s) return JSON.parse(s); } catch (e) {}
    var data = [], n = 0;
    SEED.forEach(function (b) {
      b[2].forEach(function (t, i) {
        data.push({ id: 'seed' + (n++), kelas: b[0], no: b[1], tanggal: t, jam: '07:' + pad(10 + i), tahunAjaran: '2026/2027', semester: 'Gasal',
                    alasan: ALASAN[(n + i) % ALASAN.length], petugas: PIKET[hariDari(t)] });
      });
    });
    simpanLokal(data); return data;
  }
  function simpanLokal(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {} }
  function histori(data, kelas, no) {
    return data.filter(function (r) { return r.kelas === kelas && r.no === Number(no); })
      .sort(function (a, b) { return (a.tanggal + a.jam) < (b.tanggal + b.jam) ? -1 : 1; })
      .map(function (r) { return { id: r.id, tanggal: r.tanggal, jam: r.jam, tahunAjaran: r.tahunAjaran, semester: r.semester, alasan: r.alasan, petugas: r.petugas }; });
  }
  function libur(n) { return n.hari === 'Jumat' ? { libur: true, alasan: 'Hari Jumat libur sekolah' } : { libur: false, alasan: '' }; }
  function urai(id) { var m = /^(\w+)-(\d+)$/.exec(String(id || '')); return m ? { kelas: m[1], no: Number(m[2]) } : { kelas: '', no: 0 }; }
  function namaSiswa(k, no) { return (KELAS[k] || [])[no - 1]; }

  function peringkat(data, d) {            // total = jumlah pada BULAN terpilih (d.bulan = 'yyyy-mm')
    var out = {};
    Object.keys(KELAS).forEach(function (k) {
      var per = {};
      data.forEach(function (r) {
        if (r.kelas !== k || r.tanggal.indexOf(d.bulan) !== 0) return;
        var s = per[r.no] = per[r.no] || { id: k + '-' + r.no, no: r.no, nama: namaSiswa(k, r.no), total: 0, terakhir: '' };
        s.total++; if ((r.tanggal + r.jam) > s.terakhir) s.terakhir = r.tanggal + r.jam;
      });
      var th = Number(d.bulan.slice(0, 4)), bl = Number(d.bulan.slice(5, 7)), gasal = bl >= 7;
      var ta = gasal ? th + '/' + (th + 1) : (th - 1) + '/' + th, sm = gasal ? 'Gasal' : 'Genap';
      Object.keys(per).forEach(function (no) {
        per[no].semTotal = data.filter(function (r) { return r.kelas === k && r.no === Number(no) && r.tahunAjaran === ta && r.semester === sm; }).length;
      });
      out[k] = Object.keys(per).map(function (x) { return per[x]; }).sort(function (a, b) {
        return b.total - a.total || (a.terakhir < b.terakhir ? 1 : a.terakhir > b.terakhir ? -1 : 0) || a.no - b.no;
      }).slice(0, 5);
    });
    return out;
  }

  function jalan(aksi, pin, d) {
    if (pin !== '1234') throw new Error('PIN salah');
    var n = sekarang(), data = muat();
    if (aksi === 'init') {
      var kelas = {}; Object.keys(KELAS).forEach(function (k) { kelas[k] = KELAS[k].map(function (nm, i) { return { id: k + '-' + (i + 1), no: i + 1, nama: nm }; }); });
      var daftar = []; Object.keys(PIKET).forEach(function (h) { daftar.push(PIKET[h]); });
      return { now: n, libur: libur(n), kelas: kelas, piket: PIKET, petugasHariIni: PIKET[n.hari] || '', daftarPetugas: daftar,
               pengaturan: { kepala: 'Zainal Abidin, M.Pd.', tempat: 'Sowan Kidul' } };
    }
    if (aksi === 'histori') { var u = urai(d.idSiswa); return histori(data, u.kelas, u.no); }
    if (aksi === 'peringkat') return { kelas: peringkat(data, d) };
    if (aksi === 'simpan') {
      var u2 = urai(d.idSiswa); d.kelas = u2.kelas; d.no = u2.no;
      var l = libur(n); if (l.libur) throw new Error('Tidak bisa mencatat. ' + l.alasan);
      var nm = namaSiswa(d.kelas, Number(d.no)); if (!nm) throw new Error('Siswa tidak ditemukan');
      var alasan = String(d.alasan || '').replace(/\s+/g, ' ').trim(); if (!alasan) throw new Error('Alasan keterlambatan belum diisi');
      if (data.some(function (r) { return r.kelas === d.kelas && r.no === Number(d.no) && r.tanggal === n.tanggal; })) throw new Error(nm + ' sudah tercatat terlambat hari ini');
      data.push({ id: 'd' + Date.now(), kelas: d.kelas, no: Number(d.no), tanggal: n.tanggal, jam: n.jam, tahunAjaran: n.tahunAjaran, semester: n.semester, alasan: alasan, petugas: d.petugas || PIKET[n.hari] });
      simpanLokal(data); return histori(data, d.kelas, d.no);
    }
    if (aksi === 'hapus') {
      var r = data.filter(function (x) { return x.id === d.id; })[0]; if (!r) throw new Error('Catatan tidak ditemukan');
      if (r.tanggal !== n.tanggal) throw new Error('Hanya catatan hari ini yang bisa dihapus.');
      simpanLokal(data.filter(function (x) { return x.id !== d.id; })); return histori(muat(), r.kelas, r.no);
    }
    throw new Error('Aksi tidak dikenal');
  }
  return { panggil: function (a, p, d) { return new Promise(function (ok, no) { try { ok(jalan(a, p, d)); } catch (e) { no(e); } }); } };
})();
