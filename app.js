/* Gudang Barang - versi statis. Port dari app.py + templates/index.html + dock.js */
(function () {
  "use strict";
  var KEY = "gudang-data-v1", KEY_VIEW = "gudang-view";
  var FIELD = ["kode", "nama", "stok", "harga"];
  var BATAS_MENIPIS = 10;
  var root = document.getElementById("root");
  var logEl = document.getElementById("log");
  var htmlEl = document.documentElement;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- DATA ----------
  var barang, antrean = new Queue(), riwayat = new Stack();
  var filt = { q: "", field: "kode", metode: "linear", urut: "", arah: "naik", algo: "insertion" };
  var navAktif = "kpi", tampilan = "denah", insKode = "", stokSekarang = 0;

  function dataAwal() {
    barang = [
      { kode: "G001", nama: "Kardus Besar", stok: 120, harga: 5000 },
      { kode: "G002", nama: "Lakban", stok: 60, harga: 12000 },
      { kode: "G003", nama: "Plastik Wrap", stok: 25, harga: 45000 },
      { kode: "G004", nama: "Pallet Kayu", stok: 10, harga: 150000 }
    ];
  }
  function muat() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY));
      if (s && Array.isArray(s.barang)) {
        barang = s.barang;
        s.antrean.forEach(function (x) { antrean.enqueue(x); });
        for (var i = s.riwayat.length - 1; i >= 0; i--) { riwayat.push(s.riwayat[i]); }
        return;
      }
    } catch (e) {}
    dataAwal();
  }
  function simpan() {
    try {
      localStorage.setItem(KEY, JSON.stringify({ barang: barang, antrean: antrean.tampil(), riwayat: riwayat.tampil() }));
    } catch (e) {}
  }
  try { tampilan = localStorage.getItem(KEY_VIEW) || "denah"; } catch (e) {}

  function rp(n) { return "Rp " + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, "."); }

  // ---------- OLAH DATA (cari & urut) ----------
  function olah() {
    var hasil = barang;
    if (filt.q) {
      hasil = filt.metode === "binary" ? binarySearch(hasil, filt.field, filt.q) : linearSearch(hasil, filt.field, filt.q);
    }
    if (FIELD.indexOf(filt.urut) !== -1) {
      var turun = filt.arah === "turun";
      hasil = filt.algo === "merge" ? mergeSort(hasil, filt.urut, turun) : insertionSort(hasil, filt.urut, turun);
    }
    return hasil;
  }
  function bacaFilter(form) {
    var fd = new FormData(form);
    var field = fd.get("field") || FIELD[0];
    filt = {
      q: String(fd.get("q") || "").trim(),
      field: FIELD.indexOf(field) !== -1 ? field : FIELD[0],
      metode: fd.get("metode") || "linear",
      urut: fd.get("urut") || "",
      arah: fd.get("arah") || "naik",
      algo: fd.get("algo") || "insertion"
    };
  }

  // ---------- NOTIFIKASI ----------
  function flash(isi, kat) {
    var r = document.createElement("div");
    var t = new Date();
    var jam = ("0" + t.getHours()).slice(-2) + ":" + ("0" + t.getMinutes()).slice(-2) + ":" + ("0" + t.getSeconds()).slice(-2);
    var lbl = kat === "ok" ? "OK" : (kat === "error" ? "ERR" : "INFO");
    r.className = "logrow " + kat;
    r.innerHTML = jam + " <b>[" + lbl + "]</b> " + esc(isi);
    logEl.appendChild(r);
    function pergi() { r.classList.add("pergi"); setTimeout(function () { r.remove(); }, 450); }
    r.addEventListener("click", pergi);
    setTimeout(pergi, 5500);
  }

  // ---------- AKSI (pengganti route Flask) ----------
  var aksi = {
    tambah: function (kode, fd) {
      kode = String(fd.get("kode") || "").trim().toUpperCase();
      if (!kode || cariItem(barang, kode)) { return flash("Kode kosong atau sudah dipakai.", "error"); }
      var stok = toInt(fd.get("stok")), harga = toInt(fd.get("harga"));
      if (stok === null || harga === null) { return flash("Stok dan harga harus angka.", "error"); }
      barang.push({ kode: kode, nama: String(fd.get("nama") || "").trim(), stok: stok, harga: harga });
      flash("Barang ditambahkan.", "ok");
    },
    hapus: function (kode) {
      var item = cariItem(barang, kode);
      if (item) { barang.splice(barang.indexOf(item), 1); flash("Barang dihapus.", "ok"); }
    },
    masuk: function (kode, fd) {
      var j = toInt(fd.get("jumlah"));
      if (j === null || j <= 0) { return flash("Jumlah harus angka positif.", "error"); }
      antrean.enqueue({ kode: kode, jumlah: j });
      flash("Barang masuk ke antrean penerimaan.", "info");
    },
    proses: function () {
      var depan = antrean.dequeue();
      if (depan === null) { return flash("Antrean penerimaan kosong.", "info"); }
      var item = cariItem(barang, depan.kode);
      if (item) { item.stok += depan.jumlah; flash(depan.jumlah + " unit " + item.nama + " diterima.", "ok"); }
      else { flash("Barang sudah tidak ada di data.", "error"); }
    },
    keluar: function (kode, fd) {
      var item = cariItem(barang, kode);
      var j = toInt(fd.get("jumlah"));
      if (j === null || j <= 0) { return flash("Jumlah harus angka positif.", "error"); }
      if (item === null) { flash("Barang tidak ditemukan.", "error"); }
      else if (item.stok < j) { flash("Stok tidak cukup.", "error"); }
      else {
        item.stok -= j;
        riwayat.push({ kode: kode, jumlah: j });
        flash(j + " unit " + item.nama + " dikeluarkan.", "ok");
      }
    },
    undo: function () {
      var a = riwayat.pop();
      if (a === null) { return flash("Tidak ada barang keluar untuk di-undo.", "info"); }
      var item = cariItem(barang, a.kode);
      if (item) { item.stok += a.jumlah; }
      flash("Barang keluar terakhir dibatalkan (LIFO).", "ok");
    }
  };

  // ---------- TAMPILAN ----------
  function sel(c) { return c ? " selected" : ""; }
  function chk(c) { return c ? " checked" : ""; }
  function ikon(path, extra) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + path + "</svg>";
  }
  function nav(nama, judul, svg, label) {
    return '<a href="#' + nama + '" data-nav="' + nama + '"' + (navAktif === nama ? ' class="aktif"' : "") + ' title="' + judul + '">' + svg + label + "</a>";
  }
  function binAttr(b) {
    return ' data-bin data-kode="' + esc(b.kode) + '" data-nama="' + esc(b.nama) + '" data-stok="' + b.stok + '" data-harga="' + rp(b.harga) + '"';
  }

  function render() {
    var data = olah();
    var totalUnit = 0, menipis = 0;
    barang.forEach(function (b) { totalUnit += b.stok; if (b.stok <= BATAS_MENIPIS) { menipis++; } });
    var ant = antrean.tampil(), riw = riwayat.tampil();
    var maks = 50;
    data.forEach(function (b) { if (b.stok > maks) { maks = b.stok; } });
    var f = filt, h = "";

    h += '<div class="app"><aside class="rail">';
    h += nav("kpi", "Ringkasan: ke atas dan hitung ulang angka", ikon('<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>'), "Ringkas");
    h += nav("denah", "Denah rak: tampilkan peta rak", ikon('<path d="M3 21V8l9-5 9 5v13"/><path d="M8 21v-7h8v7"/>'), "Denah");
    h += nav("dock", "Dock: antrean penerimaan dan tumpukan keluar", ikon('<path d="M1 6h14v11H1z"/><path d="M15 10h4l4 4v3h-8"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>'), "Dock");
    h += '<button type="button" data-buka="tambah" title="Registrasi barang baru">' + ikon('<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>') + "Baru</button>";
    h += '<div class="status"><i class="dot"></i>ONLINE</div></aside>';

    // command bar
    h += '<div class="utama"><header class="topbar"><form id="cmd" class="cmd" autocomplete="off"><span class="prompt">&rsaquo;_</span>';
    h += '<input name="q" value="' + esc(f.q) + '" placeholder="cari barang..." aria-label="Kata kunci">';
    h += '<label class="pil"><span>di</span><select name="field">' + FIELD.map(function (x) { return '<option value="' + x + '"' + sel(f.field === x) + ">" + x + "</option>"; }).join("") + "</select></label>";
    h += '<label class="pil"><span>metode</span><select name="metode"><option value="linear"' + sel(f.metode !== "binary") + '>linear</option><option value="binary"' + sel(f.metode === "binary") + ">binary</option></select></label>";
    h += '<label class="pil"><span>urut</span><select name="urut"><option value="">-</option>' + FIELD.map(function (x) { return '<option value="' + x + '"' + sel(f.urut === x) + ">" + x + "</option>"; }).join("") + "</select></label>";
    h += '<div class="arah" title="Arah pengurutan"><label><input type="radio" name="arah" value="naik"' + chk(f.arah !== "turun") + "><span>&#9650;</span></label>";
    h += '<label><input type="radio" name="arah" value="turun"' + chk(f.arah === "turun") + "><span>&#9660;</span></label></div>";
    h += '<label class="pil"><span>algo</span><select name="algo"><option value="insertion"' + sel(f.algo !== "merge") + '>insertion</option><option value="merge"' + sel(f.algo === "merge") + ">merge</option></select></label>";
    h += '<button class="btn kecil" type="submit">Jalankan</button></form></header>';

    h += '<div class="isi">';
    if (f.q || f.urut) {
      h += '<p class="eksekusi mono">$ ';
      if (f.q) { h += "cari &quot;" + esc(f.q) + "&quot; kolom=" + esc(f.field) + " metode=" + esc(f.metode); }
      if (f.q && f.urut) { h += " | "; }
      if (f.urut) { h += "urut " + esc(f.urut) + " " + esc(f.arah) + " algo=" + esc(f.algo); }
      h += ' <a href="#" data-reset>[reset]</a></p>';
    }

    h += '<section class="kpi" id="kpi">';
    h += '<div class="k"><small>Jenis barang</small><b data-hitung>' + barang.length + "</b></div>";
    h += '<div class="k cy"><small>Total unit di rak</small><b data-hitung>' + totalUnit + "</b></div>";
    h += '<div class="k warn"><small>Stok menipis</small><b data-hitung>' + menipis + "</b></div>";
    h += '<div class="k"><small>Antrean penerimaan</small><b data-hitung>' + ant.length + "</b></div></section>";

    h += '<div class="panes"><section id="denah"><div class="ph"><h2>Peta Rak <span class="tag mono">' + data.length + "/" + barang.length + "</span></h2>";
    h += '<div class="tabs" role="group" aria-label="Pilih tampilan"><button type="button" data-v="denah" class="on">Denah</button><button type="button" data-v="tabel">Tabel data</button></div></div>';

    if (data.length) {
      h += '<div class="v-denah denah">';
      data.forEach(function (b, i) {
        var cls = b.stok === 0 ? "kosong" : (b.stok <= 10 ? "low" : "");
        var isi = b.stok === 0 ? 0 : Math.max(Math.round(b.stok / maks * 100), 5);
        h += '<button type="button" class="bin ' + cls + '" style="--fill: ' + isi + "%; --i: " + i + '"' + binAttr(b) + ">";
        h += '<span class="tabung"><i></i></span><span class="info"><span class="lokasi mono">RAK-' + esc(b.kode) + "</span>";
        h += '<span class="nm">' + esc(b.nama) + '</span><span class="qty mono"><span data-hitung>' + b.stok + "</span><small>unit</small></span>";
        h += '<span class="hg mono">' + rp(b.harga) + "</span></span>";
        if (b.stok === 0) { h += '<em class="lencana">Kosong</em>'; } else if (b.stok <= 10) { h += '<em class="lencana">Menipis</em>'; }
        h += "</button>";
      });
      h += "</div>";

      h += '<div class="v-tabel panel"><div class="tabel-wrap"><table class="grid-tabel"><thead><tr><th>Kode</th><th>Nama</th><th>Stok</th><th>Harga</th></tr></thead><tbody>';
      data.forEach(function (b) {
        var cls = b.stok === 0 ? "kosong" : (b.stok <= 10 ? "low" : "");
        h += '<tr class="' + cls + '" tabindex="0"' + binAttr(b) + '><td class="kd">' + esc(b.kode) + "</td><td>" + esc(b.nama) + "</td>";
        h += "<td>" + b.stok + '<span class="mb"><i style="--fill: ' + Math.round(b.stok / maks * 100) + '%"></i></span></td><td>' + rp(b.harga) + "</td></tr>";
      });
      h += "</tbody></table></div></div>";
      h += '<p class="petunjuk">Klik rak atau baris untuk membuka inspektur di bagian bawah layar.</p>';
    } else {
      h += '<div class="kosong-besar mono">NO RESULT: tidak ada barang yang cocok.<br><a href="#" data-reset>[tampilkan semua]</a></div>';
    }
    h += "</section>";

    // dock
    h += '<aside class="dock" id="dock"><section class="panel"><div class="ph"><h2>Penerimaan <span class="tag mono">QUEUE / FIFO</span></h2><span class="mono kecil-teks">' + ant.length + " antre</span></div>";
    h += '<div class="belt"><div class="crates">';
    ant.forEach(function (a, i) {
      h += '<div class="crate' + (i === 0 ? " depan" : "") + '" style="--i: ' + i + '"><span>' + esc(a.kode) + "</span><small>&times;" + a.jumlah + "</small></div>";
    });
    h += "</div>" + (ant.length ? "" : '<p class="belt-kosong mono">BELT IDLE</p>');
    h += '<div class="belt-lantai"></div><div class="gerbang"><span>DOCK</span></div></div>';
    h += '<form data-act="proses"><button class="btn gn blok">Terima barang di dock</button></form></section>';

    h += '<section class="panel"><div class="ph"><h2>Pengeluaran <span class="tag mono">STACK / LIFO</span></h2><span class="mono kecil-teks">' + riw.length + " palet</span></div><div class=\"tiang\">";
    if (riw.length) {
      riw.forEach(function (r, i) {
        h += '<div class="peti' + (i === 0 ? " top" : "") + '" style="--i: ' + i + "; --g: " + [0, 7, 2, 9][i % 4] + 'px">';
        if (i === 0) { h += '<em class="atas">TOP</em>'; }
        h += "<span>" + esc(r.kode) + "</span><small>&times;" + r.jumlah + "</small></div>";
      });
    } else {
      h += '<p class="belt-kosong mono">PALET KOSONG</p>';
    }
    h += '</div><div class="lantai-pallet"></div><form data-act="undo"><button class="btn rd blok">Batalkan keluar terakhir (undo)</button></form></section>';
    h += "</aside></div></div></div></div>";

    // inspektur
    h += '<dialog id="inspektur" class="sheet"><form id="ins-form" class="sheet-isi"><div class="ins-info"><span class="lokasi mono" id="ins-kode"></span><h3 id="ins-nama"></h3>';
    h += '<p class="mono"><span id="ins-stok"></span> unit &middot; <span id="ins-harga"></span></p></div>';
    h += '<div class="ins-step"><label class="lbl">Jumlah unit</label><div class="step"><button type="button" data-step="-1" aria-label="Kurangi">&minus;</button>';
    h += '<input type="number" name="jumlah" id="ins-jumlah" min="1" value="1" required><button type="button" data-step="1" aria-label="Tambah">+</button></div>';
    h += '<div class="preset"><button type="button" data-set="1">1</button><button type="button" data-set="5">5</button><button type="button" data-set="10">10</button><button type="button" data-set="50">50</button></div>';
    h += '<p class="prediksi mono" id="ins-prediksi"></p></div>';
    h += '<div class="ins-aksi"><button class="btn gn" id="ins-masuk" data-act="masuk">Masuk ke antrean penerimaan</button><button class="btn" id="ins-keluar" data-act="keluar">Keluarkan dari rak</button>';
    h += '<button class="btn rd" id="ins-hapus" data-act="hapus" formnovalidate>Hapus barang</button><button type="button" class="btn gh" data-tutup>Tutup</button></div></form></dialog>';

    // dialog tambah
    h += '<dialog id="tambah" class="modal"><form data-act="tambah" class="modal-isi"><h3>Registrasi Barang Baru</h3>';
    h += '<label><span>Kode</span><input name="kode" placeholder="G005" required class="mono"></label><label><span>Nama barang</span><input name="nama" required></label>';
    h += '<div class="dua"><label><span>Stok awal</span><input name="stok" type="number" min="0" required class="mono"></label><label><span>Harga (Rp)</span><input name="harga" type="number" min="0" required class="mono"></label></div>';
    h += '<div class="modal-aksi"><button type="button" class="btn gh" data-tutup>Batal</button><button class="btn">Daftarkan</button></div></form></dialog>';

    root.innerHTML = h;
    setView(tampilan);
    root.querySelectorAll("[data-hitung]").forEach(function (el) { hitung(el, 250); });
  }

  // ---------- INTERAKSI ----------
  function setView(v) {
    tampilan = v;
    htmlEl.setAttribute("data-v", v);
    document.querySelectorAll(".tabs button").forEach(function (b) { b.classList.toggle("on", b.dataset.v === v); });
  }

  function hitung(el, tunda) {
    var target = parseInt(el.dataset.target || el.textContent, 10);
    if (isNaN(target)) { return; }
    el.dataset.target = target;
    if (reduce || target === 0) { el.textContent = target; return; }
    var mulai = null;
    el.textContent = "0";
    function langkah(t) {
      if (mulai === null) { mulai = t; }
      var p = Math.min((t - mulai) / 900, 1);
      el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) { requestAnimationFrame(langkah); }
    }
    setTimeout(function () { requestAnimationFrame(langkah); }, tunda || 0);
  }

  function hitungPrediksi() {
    var jumlah = document.getElementById("ins-jumlah"), prediksi = document.getElementById("ins-prediksi");
    if (!jumlah || !prediksi) { return; }
    var n = parseInt(jumlah.value, 10);
    if (isNaN(n) || n < 1) { prediksi.textContent = ""; prediksi.className = "prediksi mono"; return; }
    var sisa = stokSekarang - n;
    if (sisa < 0) {
      prediksi.textContent = "Stok tidak cukup untuk keluar " + n + " unit (kurang " + (-sisa) + ")";
      prediksi.className = "prediksi mono bahaya";
    } else {
      prediksi.textContent = "Jika dikeluarkan: sisa " + sisa + " unit. Jika diterima: jadi " + (stokSekarang + n) + " unit.";
      prediksi.className = "prediksi mono";
    }
  }

  function bukaInspektur(el) {
    var d = el.dataset, ins = document.getElementById("inspektur"), jumlah = document.getElementById("ins-jumlah");
    stokSekarang = parseInt(d.stok, 10) || 0;
    insKode = d.kode;
    document.getElementById("ins-form").dataset.kode = d.kode;
    document.getElementById("ins-kode").textContent = "RAK-" + d.kode;
    document.getElementById("ins-nama").textContent = d.nama;
    document.getElementById("ins-stok").textContent = d.stok;
    document.getElementById("ins-harga").textContent = d.harga;
    jumlah.value = 1;
    hitungPrediksi();
    ins.showModal();
    jumlah.focus(); jumlah.select();
  }

  function sorot(el) {
    el.classList.remove("sorot");
    void el.offsetWidth;
    el.classList.add("sorot");
    setTimeout(function () { el.classList.remove("sorot"); }, 1500);
  }

  document.addEventListener("click", function (e) {
    var t = e.target;
    var hapus = t.closest("#ins-hapus");
    if (hapus) {
      var nama = document.getElementById("ins-nama").textContent || "ini";
      if (!confirm("Hapus barang '" + nama + "' dari data?")) { e.preventDefault(); }
      return;
    }
    var rst = t.closest("[data-reset]");
    if (rst) {
      e.preventDefault();
      filt = { q: "", field: "kode", metode: "linear", urut: "", arah: "naik", algo: "insertion" };
      render();
      return;
    }
    var tab = t.closest(".tabs button");
    if (tab) {
      setView(tab.dataset.v);
      try { localStorage.setItem(KEY_VIEW, tab.dataset.v); } catch (err) {}
      return;
    }
    var n = t.closest(".rail [data-nav]");
    if (n) {
      e.preventDefault();
      var nama2 = n.dataset.nav, tujuan = document.getElementById(nama2);
      if (!tujuan) { return; }
      navAktif = nama2;
      document.querySelectorAll(".rail [data-nav]").forEach(function (a) { a.classList.toggle("aktif", a.dataset.nav === nama2); });
      var gerak = reduce ? "auto" : "smooth";
      if (nama2 === "kpi") {
        window.scrollTo({ top: 0, behavior: gerak });
        document.querySelectorAll("#kpi [data-hitung]").forEach(function (el) { hitung(el, 150); });
      } else {
        if (nama2 === "denah") {
          setView("denah");
          try { localStorage.setItem(KEY_VIEW, "denah"); } catch (err) {}
        }
        tujuan.scrollIntoView({ behavior: gerak, block: "start" });
      }
      sorot(tujuan);
      return;
    }

    var item = t.closest("[data-bin]");
    if (item) { bukaInspektur(item); return; }

    var st = t.closest("[data-step]");
    if (st) {
      var jumlah = document.getElementById("ins-jumlah");
      jumlah.value = Math.max(1, (parseInt(jumlah.value, 10) || 0) + parseInt(st.dataset.step, 10));
      hitungPrediksi();
      return;
    }
    var pre = t.closest("[data-set]");
    if (pre) { document.getElementById("ins-jumlah").value = pre.dataset.set; hitungPrediksi(); return; }

    var bk = t.closest("[data-buka]");
    if (bk) {
      var dlg = document.getElementById(bk.dataset.buka);
      if (dlg && dlg.showModal) { dlg.showModal(); var fi = dlg.querySelector("input"); if (fi) { fi.focus(); } }
      return;
    }
    var tt = t.closest("[data-tutup]");
    if (tt) { tt.closest("dialog").close(); return; }
    if (t.tagName === "DIALOG") { t.close(); }
  });

  document.addEventListener("keydown", function (e) {
    if ((e.key === "Enter" || e.key === " ") && e.target.matches("tr[data-bin]")) { e.preventDefault(); bukaInspektur(e.target); }
  });
  document.addEventListener("input", function (e) {
    if (e.target.id === "ins-jumlah") { hitungPrediksi(); }
  });
  document.addEventListener("change", function (e) {
    var cmd = document.getElementById("cmd");
    if (cmd && cmd.contains(e.target) && e.target.matches("select, input[type=radio]")) {
      bacaFilter(cmd);
      render();
    }
  });

  document.addEventListener("submit", function (e) {
    var form = e.target;
    e.preventDefault();
    if (form.id === "cmd") { bacaFilter(form); render(); return; }
    var act = (e.submitter && e.submitter.dataset.act) || form.dataset.act;
    var fn = aksi[act];
    if (fn) { fn(form.dataset.kode || insKode, new FormData(form)); }
    simpan();
    render();
  });

  muat();
  render();
})();
