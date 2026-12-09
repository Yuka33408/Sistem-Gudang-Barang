/*
 * Port dari struktur_data.py (versi JavaScript untuk website statis).
 * Berisi: Stack, Queue (linked list), Linear Search, Binary Search,
 * Insertion Sort, Merge Sort. Tidak memakai Array.sort() bawaan.
 */

function nilai(item, kunci) {
  var v = item[kunci];
  return typeof v === "string" ? v.toLowerCase() : v;
}

// ---------------- STACK (LIFO) ----------------
function Stack() { this.items = []; }
Stack.prototype.push = function (x) { this.items.push(x); };
Stack.prototype.pop = function () { return this.isEmpty() ? null : this.items.pop(); };
Stack.prototype.peek = function () { return this.isEmpty() ? null : this.items[this.items.length - 1]; };
Stack.prototype.isEmpty = function () { return this.items.length === 0; };
Stack.prototype.size = function () { return this.items.length; };
Stack.prototype.tampil = function () {
  var hasil = [];
  for (var i = this.items.length - 1; i >= 0; i--) { hasil.push(this.items[i]); }
  return hasil;
};

// ---------------- QUEUE (FIFO) - linked list ----------------
function Node(data) { this.data = data; this.next = null; }

function Queue() { this.front = null; this.rear = null; this.count = 0; }
Queue.prototype.enqueue = function (x) {
  var baru = new Node(x);
  if (this.rear === null) { this.front = baru; this.rear = baru; }
  else { this.rear.next = baru; this.rear = baru; }
  this.count++;
};
Queue.prototype.dequeue = function () {
  if (this.front === null) { return null; }
  var data = this.front.data;
  this.front = this.front.next;
  if (this.front === null) { this.rear = null; }
  this.count--;
  return data;
};
Queue.prototype.peek = function () { return this.front === null ? null : this.front.data; };
Queue.prototype.isEmpty = function () { return this.front === null; };
Queue.prototype.size = function () { return this.count; };
Queue.prototype.tampil = function () {
  var hasil = [], cur = this.front;
  while (cur !== null) { hasil.push(cur.data); cur = cur.next; }
  return hasil;
};

// ---------------- SORTING ----------------
function lebihBesar(a, b, kunci, menurun) {
  // true jika a harus berada SETELAH b
  return menurun ? nilai(a, kunci) < nilai(b, kunci) : nilai(a, kunci) > nilai(b, kunci);
}

function insertionSort(data, kunci, menurun) {
  var arr = data.slice();
  for (var i = 1; i < arr.length; i++) {
    var cur = arr[i], j = i - 1;
    while (j >= 0 && lebihBesar(arr[j], cur, kunci, menurun)) { arr[j + 1] = arr[j]; j--; }
    arr[j + 1] = cur;
  }
  return arr;
}

function gabung(kiri, kanan, kunci, menurun) {
  var hasil = [], i = 0, j = 0;
  while (i < kiri.length && j < kanan.length) {
    if (lebihBesar(kiri[i], kanan[j], kunci, menurun)) { hasil.push(kanan[j]); j++; }
    else { hasil.push(kiri[i]); i++; }
  }
  while (i < kiri.length) { hasil.push(kiri[i]); i++; }
  while (j < kanan.length) { hasil.push(kanan[j]); j++; }
  return hasil;
}

function mergeSort(data, kunci, menurun) {
  if (data.length <= 1) { return data.slice(); }
  var tengah = Math.floor(data.length / 2);
  return gabung(mergeSort(data.slice(0, tengah), kunci, menurun),
                mergeSort(data.slice(tengah), kunci, menurun), kunci, menurun);
}

// ---------------- SEARCHING ----------------
function linearSearch(data, kunci, kata) {
  kata = String(kata).toLowerCase();
  var hasil = [];
  for (var i = 0; i < data.length; i++) {
    if (String(data[i][kunci]).toLowerCase().indexOf(kata) !== -1) { hasil.push(data[i]); }
  }
  return hasil;
}

function binarySearch(data, kunci, target) {
  var arr = insertionSort(data, kunci, false);
  if (typeof target === "string") { target = target.toLowerCase(); }
  if (arr.length && typeof arr[0][kunci] === "number") {
    if (!/^\s*[+-]?\d+\s*$/.test(target)) { return []; }
    target = parseInt(target, 10);
  }
  var kiri = 0, kanan = arr.length - 1, ketemu = -1;
  while (kiri <= kanan) {
    var tengah = Math.floor((kiri + kanan) / 2), v = nilai(arr[tengah], kunci);
    if (v === target) { ketemu = tengah; break; }
    else if (v < target) { kiri = tengah + 1; }
    else { kanan = tengah - 1; }
  }
  if (ketemu === -1) { return []; }
  var awal = ketemu, akhir = ketemu;
  while (awal - 1 >= 0 && nilai(arr[awal - 1], kunci) === target) { awal--; }
  while (akhir + 1 < arr.length && nilai(arr[akhir + 1], kunci) === target) { akhir++; }
  return arr.slice(awal, akhir + 1);
}

// ---------------- HELPER UMUM ----------------
function esc(s) {
  return String(s).replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
  });
}
function toInt(s) {
  s = String(s === undefined || s === null ? "" : s);
  return /^\s*[+-]?\d+\s*$/.test(s) ? parseInt(s, 10) : null;
}
function cariItem(data, kode) {
  for (var i = 0; i < data.length; i++) { if (data[i].kode === kode) { return data[i]; } }
  return null;
}
