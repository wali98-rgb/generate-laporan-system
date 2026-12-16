import express from 'express';
import multer from 'multer';
import { readFileSync } from 'node:fs';
import { buatPdf } from './pdf.js';
import { buatWord } from './word.js';
import { susunHalaman } from './layout.js';

const app = express();
const defaults = JSON.parse(readFileSync(new URL('../data/default.json', import.meta.url), 'utf8'));
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 500 * 1024, files: 52, fieldSize: 200 * 1024 }
});

app.get('/api/default', (req, res) => res.json(defaults));

app.post('/api/generate', upload.any(), async (req, res) => {
  try {
    const data = JSON.parse(req.body.data);
    const gambar = {};
    for (const f of req.files) {
      if (f.mimetype === 'image/jpeg') gambar[f.fieldname] = f.buffer;
    }
    const halaman = susunHalaman(data, gambar);
    const word = req.query.format === 'docx';
    const buffer = word ? await buatWord(data, halaman) : await buatPdf(data, halaman);
    const nama = String(data.namaFile || 'laporan').replace(/[^\w \-]/g, '').trim() || 'laporan';

    res.attachment(`${nama}.${word ? 'docx' : 'pdf'}`);
    res.send(buffer);
  } catch (e) {
    console.error(e);
    res.status(400).json({ error: 'Gagal membuat file. Periksa isian Anda.' });
  }
});

app.use((err, req, res, next) => res.status(413).json({ error: err.message }));

export default app;
