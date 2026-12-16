// Semua ukuran memakai koordinat template asli (2000 x 1414)
export const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli',
  'Agustus', 'September', 'Oktober', 'November', 'Desember'];

// Sebar gambar yang diisi ke 4 kotak secara merata, urutannya tetap
function bagiKeKotak(daftar) {
  const kapasitas = [6, 6, 8, 6]; // total 26
  const jumlah = [0, 0, 0, 0];
  let sisa = daftar.length;
  while (sisa > 0) {
    kapasitas.forEach((maks, k) => {
      if (sisa > 0 && jumlah[k] < maks) { jumlah[k]++; sisa--; }
    });
  }
  let mulai = 0;
  return jumlah.map((n, k) => {
    const isi = daftar.slice(mulai, (mulai += n));
    if (n === 0) return [];
    // Satu baris jika cukup, kalau tidak dibagi dua baris
    if (n <= kapasitas[k] / 2) return [isi];
    const atas = Math.ceil(n / 2);
    return [isi.slice(0, atas), isi.slice(atas)];
  });
}

export function susunHalaman(data, gambar) {
  const bulan = Number(data.bulan);
  const tahun = Number(data.tahun);
  if (!BULAN[bulan - 1] || !(tahun > 2000 && tahun < 2100)) throw new Error('Periode tidak valid');

  const akhir = new Date(tahun, bulan, 0).getDate();
  const rentang = ['1 s/d 7', '8 s/d 14', '15 s/d 21', `22 s/d ${akhir}`];

  return rentang.map((tanggal, p) => ({
    tanggal,
    periode: `${BULAN[bulan - 1]} ${tahun}`,
    tugas: String(data.tugas?.[p] ?? '').split('\n').map((t) => t.trim()).filter(Boolean).slice(0, 15),
    gambar: bagiKeKotak(Array.from({ length: 26 }, (_, i) => gambar[`img_${p}_${i}`]).filter(Boolean))
  }));
}