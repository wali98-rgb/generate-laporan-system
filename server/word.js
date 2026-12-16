import {
  AlignmentType, BorderStyle, Document, ImageRun, Packer, PageOrientation, Paragraph,
  Table, TableCell, TableLayoutType, TableRow, TextRun, VerticalAlign, WidthType
} from 'docx';

const tw = (px) => Math.round(px * 8.419); // koordinat template -> twips
const FONT = 'Times New Roman';

const p = (isi, { align = AlignmentType.CENTER, bold = true, size = 21, ...lain } = {}) =>
  new Paragraph({
    alignment: align,
    children: [new TextRun({ text: isi, bold, size, font: FONT })],
    ...lain
  });

const sel = (isi, lebar, opsi = {}) =>
  new TableCell({
    width: { size: tw(lebar), type: WidthType.DXA },
    verticalAlign: VerticalAlign.CENTER,
    children: Array.isArray(isi) ? isi : [p(isi)],
    ...opsi
  });

const kanan = (isi, lebar, opsi) =>
  sel([p(isi, { align: AlignmentType.RIGHT, indent: { right: 200 } })], lebar, opsi);

const baris = (tinggi, cells) =>
  new TableRow({ height: { value: tw(tinggi), rule: 'exact' }, cantSplit: true, children: cells });

// Satu paragraf per baris gambar, di tengah sel
function selGambar(barisGambar, lebar, opsi) {
  const [w, h] = lebar > 900 ? [140, 89] : [147, 93]; // piksel
  const foto = barisGambar.map((daftar) => new Paragraph({
    alignment: AlignmentType.CENTER,
    children: daftar.map((data) => new ImageRun({ type: 'jpg', data, transformation: { width: w, height: h } }))
  }));
  return sel(foto.length ? foto : [p('')], lebar, opsi);
}

function tabel(data, h) {
  const panjang = h.tugas.reduce((n, t) => n + Math.ceil(t.length / 70 || 1), 0);
  const size = panjang > 20 ? 14 : panjang > 15 ? 17 : 21;
  const tugas = h.tugas.map((t) => p(t, {
    align: AlignmentType.LEFT, bold: false, size, bullet: { level: 0 }, spacing: { after: 60 }
  }));
  const g = h.gambar;
  const garis = { style: BorderStyle.SINGLE, size: 12, color: '000000' };

  return new Table({
    layout: TableLayoutType.FIXED,
    width: { size: tw(1901), type: WidthType.DXA },
    columnWidths: [tw(182), tw(885), tw(834)],
    margins: { left: 0, right: 0, top: 0, bottom: 0 },
    borders: {
      top: garis, bottom: garis, left: garis, right: garis,
      insideHorizontal: garis, insideVertical: garis
    },
    rows: [
      baris(76, [sel(data.judul, 1067, { columnSpan: 2 }), kanan(`Nama: ${data.nama}`, 834)]),
      baris(62, [kanan(h.periode, 1067, { columnSpan: 2 }), kanan(`Jabatan: ${data.jabatan}`, 834)]),
      baris(62, [sel('Tanggal', 182), sel('Uraian Pekerjaan', 885), sel('Capture', 834)]),
      baris(374, [
        sel(h.tanggal, 182, { rowSpan: 2 }),
        sel(tugas.length ? tugas : [p('')], 885, { rowSpan: 2, verticalAlign: VerticalAlign.TOP, margins: { left: 120, right: 120, top: 120 } }),
        selGambar(g[0], 834)
      ]),
      baris(373, [selGambar(g[1], 834)]),
      baris(381, [selGambar(g[2], 1067, { columnSpan: 2 }), selGambar(g[3], 834)])
    ]
  });
}

export function buatWord(data, halaman) {
  const doc = new Document({
    sections: halaman.map((h) => ({
      properties: {
        page: {
          size: { width: 11906, height: 16838, orientation: PageOrientation.LANDSCAPE },
          margin: { top: tw(44), left: tw(47), right: tw(47), bottom: 0, header: 0, footer: 0 }
        }
      },
      children: [tabel(data, h), new Paragraph({ spacing: { line: 20, lineRule: 'exact' } })]
    }))
  });
  return Packer.toBuffer(doc);
}