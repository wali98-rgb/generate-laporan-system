<script>
  import { onMount } from 'svelte';
  import { get, set } from 'idb-keyval';

  const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli',
    'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const sekarang = new Date();

  let form = $state({
    namaFile: 'Laporan-BCC', nama: '', jabatan: '', judul: '',
    bulan: sekarang.getMonth() + 1, tahun: sekarang.getFullYear(),
    tugas: ['', '', '', ''],
    gambar: {}
  });
  let siap = $state(false);
  let proses = $state(false);
  let pesan = $state('');
  let mode = $state('utuh');

  onMount(async () => {
    const tersimpan = await get('laporan');
    if (tersimpan) form = tersimpan;
    else Object.assign(form, await (await fetch('/api/default')).json());
    siap = true;
  });

  // Simpan otomatis (JSON) ke IndexedDB browser
  $effect(() => {
    const salinan = $state.snapshot(form);
    if (siap) set('laporan', salinan);
  });

  // Kecilkan gambar agar tidak melewati batas upload Vercel (4,5 MB)
  async function kompres(file) {
    const img = await createImageBitmap(file);
    const c = document.createElement('canvas');
    c.width = 420;
    c.height = 266;
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, c.width, c.height);
    const pilih = mode === 'penuh' ? Math.max : Math.min;
    const s = pilih(c.width / img.width, c.height / img.height);
    const w = img.width * s, h = img.height * s;
    ctx.drawImage(img, (c.width - w) / 2, (c.height - h) / 2, w, h);
    return c.toDataURL('image/jpeg', 0.7);
  }

  async function pilihGambar(e, p, mulai) {
    const files = [...e.target.files].slice(0, 26 - mulai);
    for (const [n, f] of files.entries()) form.gambar[`img_${p}_${mulai + n}`] = await kompres(f);
    e.target.value = '';
  }

  async function generate(format) {
    proses = true;
    pesan = '';
    try {
      const { gambar, ...data } = $state.snapshot(form);
      const body = new FormData();
      body.append('data', JSON.stringify(data));
      let total = 0;
      for (const [key, url] of Object.entries(gambar)) {
        const blob = await (await fetch(url)).blob();
        total += blob.size;
        body.append(key, blob, `${key}.jpg`);
      }
      if (total > 4_000_000) throw new Error('Total gambar terlalu besar (maks. 4 MB).');

      const res = await fetch(`/api/generate?format=${format}`, { method: 'POST', body });
      if (!res.ok) throw new Error(`Server menolak permintaan (${res.status}).`);
      unduh(await res.blob(), `${form.namaFile || 'laporan'}.${format}`);
    } catch (e) {
      pesan = e.message;
    }
    proses = false;
  }

  function unduh(blob, nama) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = nama;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  const ekspor = () =>
    unduh(new Blob([JSON.stringify(form)], { type: 'application/json' }), `${form.namaFile}.json`);

  async function impor(e) {
    try {
      const isi = JSON.parse(await e.target.files[0].text());
      if (!Array.isArray(isi.tugas) || !isi.gambar) throw new Error();
      form = isi;
    } catch {
      pesan = 'File JSON tidak valid.';
    }
    e.target.value = '';
  }
</script>

<main>
  <h1>Generator Laporan Bulanan</h1>

  <div class="grid">
    <label>Nama file <input bind:value={form.namaFile} /></label>
    <label>Judul laporan <input bind:value={form.judul} /></label>
    <label>Nama karyawan <input bind:value={form.nama} /></label>
    <label>Jabatan <input bind:value={form.jabatan} /></label>
    <label>Bulan
      <select bind:value={form.bulan}>
        {#each BULAN as b, i}<option value={i + 1}>{b}</option>{/each}
      </select>
    </label>
    <label>Tahun <input type="number" bind:value={form.tahun} /></label>
    <label>Gambar yang baru diunggah
      <select bind:value={mode}>
        <option value="utuh">Tampilkan utuh</option>
        <option value="penuh">Penuhi kotak (dipotong)</option>
      </select>
    </label>
  </div>

  {#each ['1 s/d 7', '8 s/d 14', '15 s/d 21', '22 s/d akhir bulan'] as rentang, p}
    <fieldset>
      <legend>Halaman {p + 1}: tanggal {rentang}</legend>
      <label>Tugas (satu baris satu tugas, maksimal 15)
        <textarea rows="8" bind:value={form.tugas[p]}></textarea>
      </label>
      <label>Unggah banyak gambar sekaligus (maksimal 26)
        <input type="file" accept="image/*" multiple onchange={(e) => pilihGambar(e, p, 0)} />
      </label>
      <div class="foto">
        {#each Array(26) as _, i}
          {@const key = `img_${p}_${i}`}
          <div>
            <label class="slot">
              {#if form.gambar[key]}<img src={form.gambar[key]} alt="Gambar {p + 1}.{i + 1}" />
              {:else}<span>Gambar {p + 1}.{i + 1}</span>{/if}
              <input type="file" accept="image/*" hidden onchange={(e) => pilihGambar(e, p, i)} />
            </label>
            {#if form.gambar[key]}<button onclick={() => delete form.gambar[key]}>Hapus</button>{/if}
          </div>
        {/each}
      </div>
    </fieldset>
  {/each}

  <p class="galat">{pesan}</p>
  <button disabled={proses} onclick={() => generate('pdf')}>Unduh PDF</button>
  <button disabled={proses} onclick={() => generate('docx')}>Unduh Word</button>
  <button onclick={ekspor}>Ekspor JSON</button>
  <label>Impor JSON <input type="file" accept=".json" onchange={impor} /></label>
</main>

<style>
  main { max-width: 900px; margin: auto; padding: 16px; font-family: sans-serif; }
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 12px; }
  label { display: block; margin-bottom: 8px; }
  input:not([type='file']), select, textarea { width: 100%; box-sizing: border-box; padding: 8px; }
  fieldset { margin-top: 20px; }
  .foto { display: grid; grid-template-columns: repeat(auto-fill, minmax(100px, 1fr)); gap: 8px; }
  .slot { aspect-ratio: 266 / 168; background: #d9d9d9; display: grid; place-items: center; cursor: pointer; overflow: hidden; }
  .slot img { width: 100%; height: 100%; object-fit: cover; }
  button { padding: 8px 14px; margin: 4px 4px 4px 0; }
  .galat { color: #b00; }
</style>