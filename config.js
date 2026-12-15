// ====== PENGATURAN APLIKASI ======
// Isi API_URL dengan alamat "Web app" dari Google Apps Script (lihat Panduan Pemasangan).
// Selama API_URL masih kosong, aplikasi berjalan dalam MODE DEMO (data contoh, tersimpan di HP saja, PIN 4321).
window.APP_CONFIG = {
  API_URL: "https://script.google.com/macros/s/AKfycbwStXixBN9Bm11VBX09RMcs-FvyAXj7QOaQ5W1qxJ4-_GUOi4qPIP5HiZ5AaZ6-Uj6g-w/exec",
  NAMA_MADRASAH: "MI Safinatul Huda",
  // Daftar alasan pada dropdown (otomatis ditampilkan urut abjad). Pilihan "Lainnya" (ketik sendiri) selalu ada di paling bawah.
  ALASAN: [
    "Antre kamar mandi",
    "Bangun kesiangan",
    "Kendala kendaraan",
    "Mencari atribut ((hasduk/ ring hasduk/ ikat pinggang/ kaos kaki/ peci/ kerudung)",
    "Mencari buku pelajaran",
    "Menjaga adik",
    "Menunggu diantar",
    "Menunggu sarapan",
    "Menunggu seragam disetrika",
    "Menyelesaikan PR",
    "Terjebak hujan",
    "Terjebak macet"
  ]
};
