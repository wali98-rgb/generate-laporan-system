import {
  AlignmentType, BorderStyle, Document, ImageRun, Packer, PageOrientation, Paragraph,
  ShadingType, Table, TableCell, TableLayoutType, TableRow, TextRun, VerticalAlign, WidthType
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

// Deretan gambar dibuat sebagai tabel kecil. Slot kosong = kotak abu-abu + label.
function selGambar(daftar, lebar, opsi) {
  const w = daftar.length === 4 ? 140 : 147; // piksel
  const tanpaGaris = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
  const sisi = { top: tanpaGaris, bottom: tanpaGaris, left: tanpaGaris, right: tanpaGaris };
  const kolom = daftar.map(() => w * 15);
  const dalam = new Table({
    alignment: AlignmentType.CENTER,
    layout: TableLayoutType.FIXED,
    width: { size: w * 15 * daftar.length, type: WidthType.DXA },
    columnWidths: kolom,
    margins: { left: 0, right: 0, top: 0, bottom: 0 },
    borders: { ...sisi, insideHorizontal: tanpaGaris, insideVertical: tanpaGaris },
    rows: [new TableRow({
      height: { value: 186 * 15, rule: 'exact' },
      children: daftar.map((g) => new TableCell({
        width: { size: w * 15, type: WidthType.DXA },
        borders: sisi,
        verticalAlign: VerticalAlign.CENTER,
        shading: g.buffer ? undefined : { fill: 'D9D9D9', type: ShadingType.CLEAR, color: 'auto' },
        children: [g.buffer
          ? new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [new ImageRun({ type: 'jpg', data: g.buffer, transformation: { width: w, height: 186 } })]
            })
          : p(g.label, { bold: false, size: 18 })]
      }))
    })]
  });
  // Word mewajibkan paragraf setelah tabel di dalam sel
  return sel([dalam, new Paragraph({ spacing: { line: 20, lineRule: 'exact' } })], lebar, opsi);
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
    borders: { top: garis, bottom: garis, left: garis, right: garis,
      insideHorizontal: garis, insideVertical: garis },
    rows: [
      baris(76, [sel(data.judul, 1067, { columnSpan: 2 }), kanan(`Nama: ${data.nama}`, 834)]),
      baris(62, [kanan(h.periode, 1067, { columnSpan: 2 }), kanan(`Jabatan: ${data.jabatan}`, 834)]),
      baris(62, [sel('Tanggal', 182), sel('Uraian Pekerjaan', 885), sel('Capture', 834)]),
      baris(374, [
        sel(h.tanggal, 182, { rowSpan: 2 }),
        sel(tugas.length ? tugas : [p('')], 885, { rowSpan: 2, verticalAlign: VerticalAlign.TOP, margins: { left: 120, right: 120, top: 120 } }),
        selGambar(g.slice(0, 3), 834)
      ]),
      baris(373, [selGambar(g.slice(3, 6), 834)]),
      baris(381, [selGambar(g.slice(6, 10), 1067, { columnSpan: 2 }), selGambar(g.slice(10, 13), 834)])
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
