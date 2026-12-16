import PDFDocument from 'pdfkit';

const NORMAL = 'Times-Roman';
const TEBAL = 'Times-Bold';

export function buatPdf(data, halaman) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 0, autoFirstPage: false });
    const potongan = [];
    doc.on('data', (c) => potongan.push(c));
    doc.on('end', () => resolve(Buffer.concat(potongan)));
    doc.on('error', reject);

    for (const h of halaman) {
      doc.addPage();
      doc.scale(doc.page.width / 2000);
      // PDFKit mengabaikan skala saat mengecek batas halaman, jadi samakan ukurannya
      doc.page.width = 2000;
      doc.page.height = 1415;
      gambarHalaman(doc, data, h);
    }
    doc.end();
  });
}

function kotak(doc, x, y, w, h) {
  doc.lineWidth(2.5).rect(x, y, w, h).stroke('black');
}

function teks(doc, isi, x, y, w, h, align = 'center') {
  let ukuran = 25;
  doc.font(TEBAL).fontSize(ukuran);
  while (ukuran > 12 && doc.widthOfString(isi) > w - 56) doc.fontSize(--ukuran);
  doc.fillColor('black').text(isi, x + 28, y + (h - ukuran) / 2, { width: w - 56, align, lineBreak: false });
}

function gambarHalaman(doc, data, h) {
  const sel = (isi, x, y, w, t, align) => { kotak(doc, x, y, w, t); teks(doc, isi, x, y, w, t, align); };

  sel(data.judul, 47, 44, 1067, 76);
  sel(`Nama: ${data.nama}`, 1114, 44, 834, 76, 'right');
  sel(h.periode, 47, 120, 1067, 62, 'right');
  sel(`Jabatan: ${data.jabatan}`, 1114, 120, 834, 62, 'right');
  sel('Tanggal', 47, 182, 182, 62);
  sel('Uraian Pekerjaan', 229, 182, 885, 62);
  sel('Capture', 1114, 182, 834, 62);
  sel(h.tanggal, 47, 244, 182, 747);

  kotak(doc, 229, 244, 885, 747);
  daftarTugas(doc, h.tugas);

  kotak(doc, 1114, 244, 834, 374);
  kotak(doc, 1114, 618, 834, 373);
  kotak(doc, 47, 991, 1067, 381);
  kotak(doc, 1114, 991, 834, 381);

  const posisi = [
    ...[0, 1, 2].map((i) => [1132 + i * 266, 264]),
    ...[0, 1, 2].map((i) => [1132 + i * 266, 637]),
    ...[0, 1, 2, 3].map((i) => [72 + i * 254.5, 1014, 254]),
    ...[0, 1, 2].map((i) => [1132 + i * 266, 1012])
  ];

  h.gambar.forEach((g, i) => {
    const [x, y, w = 266] = posisi[i];
    if (g.buffer) {
      doc.image(g.buffer, x, y, { fit: [w, 336], align: 'center', valign: 'center' });
    } else {
      doc.rect(x, y, w, 336).fill('#d9d9d9');
      doc.fillColor('black').font(NORMAL).fontSize(25)
        .text(g.label, x, y + 156, { width: w, align: 'center' });
    }
  });
}

function daftarTugas(doc, tugas) {
  const lebar = 795;
  let ukuran = 25;
  const tinggi = () => {
    doc.font(NORMAL).fontSize(ukuran);
    return tugas.reduce((n, t) => n + doc.heightOfString(t, { width: lebar }) + ukuran * 0.65, 0);
  };
  while (ukuran > 12 && tinggi() > 710) ukuran--;
  doc.font(NORMAL).fontSize(ukuran).fillColor('black');

  let y = 266;
  for (const t of tugas) {
    doc.circle(269, y + ukuran * 0.45, ukuran * 0.16).fill('black');
    doc.text(t, 292, y, { width: lebar });
    y += doc.heightOfString(t, { width: lebar }) + ukuran * 0.65;
  }
}
