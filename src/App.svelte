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
  let aktif = $state(0); // minggu yang sedang diisi
  let seret = $state(false);
  let memuat = $state(false);

  const akhirBulan = $derived(new Date(form.tahun || 2026, form.bulan, 0).getDate());
  const minggu = $derived(['1–7', '8–14', '15–21', `22–${akhirBulan}`]);
  const kunci = (p, i) => `img_${p}_${i}`;
  const isiGambar = (p) => Array.from({ length: 26 }, (_, i) => form.gambar[kunci(p, i)]).filter(Boolean);
  const daftarTugas = (p) => (form.tugas[p] ?? '').split('\n').map((t) => t.trim()).filter(Boolean);

  // Pratinjau: pembagian gambar sama dengan server/layout.js
  const kotak = $derived.by(() => {
    const kapasitas = [6, 6, 8, 6];
    const jumlah = [0, 0, 0, 0];
    const daftar = isiGambar(aktif);
    let sisa = daftar.length;
    while (sisa > 0) {
      kapasitas.forEach((maks, k) => {
        if (sisa > 0 && jumlah[k] < maks) { jumlah[k]++; sisa--; }
      });
    }
    let mulai = 0;
    return jumlah.map((n, k) => {
      const isi = daftar.slice(mulai, (mulai += n));
      if (!n) return [];
      if (n <= kapasitas[k] / 2) return [isi];
      const atas = Math.ceil(n / 2);
      return [isi.slice(0, atas), isi.slice(atas)];
    });
  });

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

  // Banyak gambar mengisi slot kosong; satu slot yang diklik akan diganti
  async function tambah(files, p, slot) {
    const gambar = [...files].filter((f) => f.type.startsWith('image/'));
    if (!gambar.length) return;
    pesan = '';
    memuat = true;
    const tujuan = slot !== undefined
      ? [slot]
      : Array.from({ length: 26 }, (_, i) => i).filter((i) => !form.gambar[kunci(p, i)]);
    try {
      for (const [n, f] of gambar.slice(0, tujuan.length).entries()) {
        form.gambar[kunci(p, tujuan[n])] = await kompres(f);
      }
      if (gambar.length > tujuan.length) {
        pesan = `${gambar.length - tujuan.length} gambar tidak ditambahkan karena sudah 26 per minggu.`;
      }
    } catch {
      pesan = 'Ada gambar yang tidak bisa dibaca. Gunakan file JPG atau PNG.';
    }
    memuat = false;
  }

  function pilih(e, p, slot) {
    tambah([...e.target.files], p, slot);
    e.target.value = '';
  }

  function jatuhkan(e) {
    e.preventDefault();
    seret = false;
    tambah(e.dataTransfer.files, aktif);
  }

  function kosongkan() {
    if (!confirm(`Hapus semua gambar minggu ${aktif + 1}?`)) return;
    for (let i = 0; i < 26; i++) delete form.gambar[kunci(aktif, i)];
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

<header>
  <div class="bungkus">
    <h1>Laporan Bulanan BCC</h1>
    <p>Isian tersimpan otomatis di browser ini</p>
  </div>
</header>   

<main class="bungkus">
  <div class="isian">
    <section class="panel">
      <h2>Data laporan</h2>
      <div class="grid">
        <label>Nama karyawan <input bind:value={form.nama} autocomplete="name" /></label>
        <label>Jabatan <input bind:value={form.jabatan} /></label>
        <label class="lebar">Judul laporan <input bind:value={form.judul} /></label>
        <label>Bulan
          <select bind:value={form.bulan}>
            {#each BULAN as b, i}<option value={i + 1}>{b}</option>{/each}
          </select>
        </label>
        <label>Tahun <input type="number" inputmode="numeric" bind:value={form.tahun} /></label>
      </div>
    </section>

    <section class="panel">
      <nav aria-label="Pilih minggu">
        {#each minggu as rentang, p}
          <button class="tab" aria-pressed={aktif === p} onclick={() => (aktif = p)}>
            <strong>Minggu {p + 1}</strong>
            <span>Tgl {rentang}</span>
            <small>{daftarTugas(p).length} tugas, {isiGambar(p).length} gambar</small>
          </button>
        {/each}
      </nav>

      <div class="judul">
        <h2>Uraian pekerjaan</h2>
        <span class:lewat={daftarTugas(aktif).length > 15}>{daftarTugas(aktif).length} dari 15</span>
      </div>
      <textarea rows="8" aria-label="Uraian pekerjaan minggu {aktif + 1}"
        placeholder="Tulis satu tugas per baris" bind:value={form.tugas[aktif]}></textarea>
      {#if daftarTugas(aktif).length > 15}
        <p class="galat">Hanya 15 baris pertama yang masuk ke laporan.</p>
      {/if}

      <div class="judul">
        <h2>Capture</h2>
        <span>{isiGambar(aktif).length} dari 26</span>
      </div>

      <label class="unggah" class:seret
        ondragover={(e) => { e.preventDefault(); seret = true; }}
        ondragleave={() => (seret = false)}
        ondrop={jatuhkan}>
        <strong>{memuat ? 'Memproses gambar…' : 'Pilih gambar'}</strong>
        <span>atau seret beberapa gambar ke sini</span>
        <input class="sembunyi" type="file" accept="image/*" multiple disabled={memuat}
          onchange={(e) => pilih(e, aktif)} />
      </label>

      <div class="alat">
        <label>Bentuk gambar baru
          <select bind:value={mode}>
            <option value="utuh">Tampilkan utuh</option>
            <option value="penuh">Penuhi kotak (dipotong)</option>
          </select>
        </label>
        {#if isiGambar(aktif).length}<button class="teks" onclick={kosongkan}>Hapus semua gambar</button>{/if}
      </div>

      <div class="foto">
        {#each Array(26) as _, i}
          {@const key = kunci(aktif, i)}
          <div class="slot" class:terisi={form.gambar[key]}>
            <label title="Pilih gambar {i + 1}">
              {#if form.gambar[key]}<img src={form.gambar[key]} alt="Gambar {aktif + 1}.{i + 1}" />
              {:else}<span>{aktif + 1}.{i + 1}</span>{/if}
              <input class="sembunyi" type="file" accept="image/*" onchange={(e) => pilih(e, aktif, i)} />
            </label>
            {#if form.gambar[key]}
              <button class="hapus" aria-label="Hapus gambar {i + 1}" onclick={() => delete form.gambar[key]}>×</button>
            {/if}
          </div>
        {/each}
      </div>
    </section>

    <section class="panel">
      <h2>Cadangan data</h2>
      <p class="ket">Simpan isian sebagai file JSON untuk dipindahkan ke perangkat lain.</p>
      <div class="cadangan">
        <button class="garis" onclick={ekspor}>Ekspor JSON</button>
        <label class="tombol garis">Impor JSON
          <input class="sembunyi" type="file" accept=".json" onchange={impor} />
        </label>
      </div>
    </section>
  </div>

  <aside>
    <h2>Pratinjau minggu {aktif + 1}</h2>
    <div class="kertas" aria-hidden="true">
      <div class="k kiri">{form.judul}</div>
      <div class="k kanan">Nama: {form.nama}</div>
      <div class="k kiri akhir">{BULAN[form.bulan - 1]} {form.tahun}</div>
      <div class="k kanan akhir">Jabatan: {form.jabatan}</div>
      <div class="k tgl-h">Tanggal</div>
      <div class="k urai-h">Uraian Pekerjaan</div>
      <div class="k kanan">Capture</div>
      <div class="k tgl">{minggu[aktif]}</div>
      <ul class="k urai">{#each daftarTugas(aktif).slice(0, 15) as t}<li>{t}</li>{/each}</ul>
      {#each kotak as baris, k}
        <div class="k cap cap{k}">
          {#each baris as isi}
            <div>{#each isi as src}<img {src} alt="" />{/each}</div>
          {/each}
        </div>
      {/each}
    </div>
    <p class="ket">Gambaran susunan. Ukuran huruf di file unduhan menyesuaikan.</p>
  </aside>
</main>

<footer>
  <div class="bungkus">
    {#if pesan}<p class="galat" role="alert">{pesan}</p>{/if}
    <label class="namafile"><span>Nama file</span> <input bind:value={form.namaFile} /></label>
    <button class="utama" disabled={proses || memuat} onclick={() => generate('pdf')}>Unduh PDF</button>
    <button class="utama kedua" disabled={proses || memuat} onclick={() => generate('docx')}>Unduh Word</button>
    {#if proses}<p class="ket" role="status">Membuat file…</p>{/if}
  </div>
</footer>

<style>
  @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;700;800&display=swap');

  :global(body) {
    --tinta: #14263f; --biru: #1d5fb8; --kabut: #eef2f7; --garis: #d3dce8; --redup: #56667d; --kuning: #f5b62b;
    margin: 0; background: var(--kabut); color: var(--tinta);
    font: 15px/1.5 'Plus Jakarta Sans', system-ui, sans-serif;
  }
  * { box-sizing: border-box; }
  .bungkus { max-width: 1240px; margin: 0 auto; padding: 0 24px; }
  header { background: var(--tinta); color: white; border-bottom: 4px solid var(--kuning); margin-bottom: 1rem; }
  header .bungkus { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 4px 16px; padding-block: 20px; }
  h1 { margin: 0; font-size: 24px; font-weight: 800; letter-spacing: -0.02em; }
  header p { margin: 0; color: #b9c8de; font-size: 13px; }
  h2 { margin: 0 0 12px; font-size: 16px; font-weight: 700; }

  main { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 24px; padding-block: 24px 32px; align-items: start; }
  .panel { background: white; border: 1px solid var(--garis); border-radius: 12px; padding: 20px; margin-bottom: 16px; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
  .lebar { grid-column: 1 / -1; }
  label { font-size: 13px; font-weight: 500; color: var(--redup); }
  input, select, textarea {
    display: block; width: 100%; margin-top: 4px; padding: 10px 12px; min-height: 44px;
    border: 1px solid var(--garis); border-radius: 8px; background: white; color: var(--tinta); font: inherit; font-size: 16px;
  }
  textarea { resize: vertical; margin: 0; }

  button, .tombol { font: inherit; font-weight: 700; cursor: pointer; border-radius: 8px; min-height: 44px; }
  button:disabled { opacity: 0.55; cursor: wait; }
  :is(button, input, select, textarea):focus-visible, label:focus-within > .sembunyi + *, .unggah:focus-within, .slot:focus-within, .tombol:focus-within {
    outline: 3px solid var(--kuning); outline-offset: 2px;
  }

  nav { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 20px; }
  .tab { display: flex; flex-direction: column; align-items: flex-start; padding: 10px; text-align: left; background: var(--kabut); border: 1px solid transparent; color: var(--tinta); }
  .tab span, .tab small { font-weight: 500; font-size: 12px; color: var(--redup); }
  .tab[aria-pressed='true'] { background: var(--tinta); color: white; box-shadow: inset 0 -4px var(--kuning); }
  .tab[aria-pressed='true'] :is(span, small) { color: #c5d3e8; }

  .judul { display: flex; justify-content: space-between; align-items: baseline; margin-top: 20px; }
  .judul span { color: var(--redup); font-size: 13px; font-variant-numeric: tabular-nums; }
  .judul .lewat, .galat { color: #b3261e; font-weight: 700; }

  .unggah { display: flex; flex-direction: column; align-items: center; text-align: center; padding: 20px; border: 2px dashed #9fb4d1; border-radius: 10px; background: #f6f9fd; cursor: pointer; }
  .unggah strong { color: var(--biru); font-size: 15px; }
  .unggah:hover, .unggah.seret { border-color: var(--biru); background: #e7f0fc; }
  .sembunyi { position: absolute; width: 1px; height: 1px; min-height: 0; opacity: 0; pointer-events: none; }

  .alat { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: end; gap: 8px; margin: 12px 0; }
  .teks { background: none; border: 0; color: #b3261e; padding: 0 4px; }

  .foto { display: grid; grid-template-columns: repeat(auto-fill, minmax(92px, 1fr)); gap: 8px; }
  .slot { position: relative; aspect-ratio: 266 / 168; border-radius: 6px; border: 1px dashed var(--garis); background: var(--kabut); }
  .slot.terisi { border-style: solid; background: white; }
  .slot label { display: grid; place-items: center; width: 100%; height: 100%; cursor: pointer; overflow: hidden; border-radius: 6px; }
  .slot img { width: 100%; height: 100%; object-fit: cover; }
  .hapus { position: absolute; top: -8px; right: -8px; width: 28px; height: 28px; min-height: 0; border-radius: 50%; border: 2px solid white; background: var(--tinta); color: white; line-height: 1; padding: 0; }

  .ket { color: var(--redup); font-size: 13px; margin: 8px 0 0; }
  .cadangan { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
  .garis { display: inline-flex; align-items: center; padding: 0 16px; background: white; border: 1px solid var(--garis); color: var(--tinta); font-size: 14px; }

  aside { position: sticky; top: 16px; }
  .kertas {
    container-type: inline-size; display: grid; aspect-ratio: 2000 / 1414; padding: 2.3%; background: white;
    box-shadow: 0 12px 32px rgb(20 38 63 / 0.16); color: black; font-family: 'Times New Roman', serif;
    grid-template-columns: 182fr 885fr 834fr; grid-template-rows: 76fr 62fr 62fr 374fr 373fr 381fr;
  }
  .k { border: 1px solid #222; margin: 0 -1px -1px 0; display: flex; align-items: center; justify-content: center; min-width: 0; min-height: 0; overflow: hidden; font-weight: 700; font-size: 1.3cqw; white-space: nowrap; }
  .kiri { grid-column: 1 / 3; }
  .kanan { grid-column: 3; justify-content: flex-end; padding-right: 2%; }
  .akhir { justify-content: flex-end; padding-right: 2%; }
  div.k.kanan:nth-child(7) { justify-content: center; }
  .tgl { grid-column: 1; grid-row: 4 / 6; }
  .urai { grid-column: 2; grid-row: 4 / 6; display: block; margin: 0 -1px -1px 0; padding: 1% 1% 0 6%; font-weight: 400; white-space: normal; line-height: 1.6; }
  .cap { flex-direction: column; }
  .cap > div { display: flex; justify-content: center; width: 100%; }
  .cap img { width: 31.9%; aspect-ratio: 266 / 168; object-fit: contain; }
  .cap0 { grid-column: 3; grid-row: 4; }
  .cap1 { grid-column: 3; grid-row: 5; }
  .cap2 { grid-column: 1 / 3; grid-row: 6; }
  .cap2 img { width: 23.8%; }
  .cap3 { grid-column: 3; grid-row: 6; }

  footer { position: sticky; bottom: 0; background: white; border-top: 1px solid var(--garis); z-index: 2; }
  footer .bungkus { display: flex; flex-wrap: wrap; align-items: end; justify-content: flex-end; gap: 8px; padding-block: 12px calc(12px + env(safe-area-inset-bottom)); }
  footer label { margin-right: auto; flex: 0 1 320px; }
  footer p { width: 100%; margin: 0; }
  .utama { padding: 0 24px; border: 2px solid var(--biru); background: var(--biru); color: white; }
  .utama.kedua { background: white; color: var(--biru); }

  @media (max-width: 960px) {
    main { grid-template-columns: minmax(0, 1fr); }
    aside { position: static; }
  }
  @media (max-width: 560px) {
    .bungkus { padding-inline: 14px; }
    .panel { padding: 14px; }
    .grid { grid-template-columns: 1fr; }
    nav { grid-template-columns: 1fr 1fr; }
    footer label { flex-basis: 100%; }
    .namafile { display: flex; align-items: center; gap: 8px; }
    .namafile span { white-space: nowrap; }
    .namafile input { margin: 0; }
    .utama { flex: 1; }
  }
</style>