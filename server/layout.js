// Semua ukuran memakai koordinat template asli (2000 x 1414)
export const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli',
  'Agustus', 'September', 'Oktober', 'November', 'Desember'];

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
    gambar: Array.from({ length: 13 }, (_, i) => ({
      label: `Gambar ${p + 1}.${i + 1}`,
      buffer: gambar[`img_${p}_${i}`]
    }))
  }));
}
