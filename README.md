# Sentinel-Kit v3

**Simple Node.js Integrity Protection Library**  
Sentinel-Kit membantu mendeteksi perubahan file pada project Node.js menggunakan hash SHA-256 dan SHA-512 serta autentikasi manifest HMAC-SHA-512.

Sentinel-Kit cocok untuk memeriksa apakah source code yang dilindungi berubah, dihapus, atau ditambahkan setelah file integrity dibuat.

> **Requirements:** Node.js 18 atau lebih baru.

## Daftar Isi

- [Fitur](#fitur)
- [Instalasi](#instalasi)
- [1. Siapkan Secret Key](#1-siapkan-secret-key)
- [2. Generate Integrity File](#2-generate-integrity-file)
- [3. Verify Integrity](#3-verify-integrity)
- [4. Protector](#4-protector)
- [5. Watchdog Berkala](#5-watchdog-berkala)
- [Konfigurasi File](#konfigurasi-file)
- [Troubleshooting](#troubleshooting)
- [Testing](#testing)
- [Catatan Keamanan](#catatan-keamanan)
- [Butuh Bantuan? Tanya ChatGPT](#-butuh-bantuan-tanya-chatgpt)

## Branding Console

Saat `new Protector().init()` dijalankan, Sentinel-Kit menampilkan logo network-topology original dan watermark **Ditthtzyrine** di terminal. Banner dapat dimatikan dengan opsi `banner: false`.

```js
const { Protector } = require("sentinel-kit");
new Protector({ banner: true }).init();
```

## Fitur

- SHA-256 dan SHA-512 untuk setiap file yang dilindungi.
- HMAC-SHA-512 untuk autentikasi manifest `.integ`.
- Perbandingan digest dan MAC secara timing-safe.
- Deteksi file yang dimodifikasi, dihapus, atau ditambahkan dalam cakupan proteksi.
- Penolakan path traversal, symbolic link, file non-reguler, dan directory loop.
- Pemeriksaan perubahan file ketika proses pembacaan berlangsung.
- Batas ukuran file, total ukuran, jumlah file, dan ukuran manifest.
- Penulisan manifest secara atomic.
- Redaksi pola credential pada `console.log`, `info`, `warn`, `error`, `debug`, dan `trace`.
- Pemeriksaan integrity berkala melalui `Protector`.
- Error memiliki `code` dan `details` untuk mempermudah diagnosis.

## Instalasi

Tambahkan dependency berikut ke `package.json`:

```json
{
  "dependencies": {
    "sentinel-kit": "github:Ditthtzyriness/sentinel-kit"
  }
}
```

Install dependency:

```bash
npm install
```

Pastikan project memiliki script `start`:

```json
{
  "name": "my-node-project",
  "version": "1.0.0",
  "main": "index.js",
  "scripts": {
    "start": "node index.js"
  },
  "dependencies": {
    "sentinel-kit": "github:Ditthtzyriness/sentinel-kit"
  }
}
```

## 1. Siapkan Secret Key

Secret key wajib berupa string dengan panjang minimal **32 byte**. Buat key acak menggunakan Node.js:

```bash
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

Simpan hasilnya sebagai environment variable `SENTINEL_SECRET` di hosting atau terminal. Jangan upload secret ke GitHub dan jangan tampilkan secret di log.

Contoh Linux/macOS:

```bash
export SENTINEL_SECRET="PASTE_SECRET_KEY_DI_SINI"
```

Contoh Windows PowerShell:

```powershell
$env:SENTINEL_SECRET="PASTE_SECRET_KEY_DI_SINI"
```

Gunakan secret yang sama ketika generate dan verify `.integ`. Jika secret hilang atau berubah, manifest lama tidak bisa diverifikasi dan harus dibuat ulang dari source release yang tepercaya.

## 2. Generate Integrity File

Buat file `generateIntegFile.js` di root project:

```js
const sentinel = require('sentinel-kit');

const options = {
  listProtectedFileAndFolder: [
    './index.js',
    './config.js',
    './src',
    './lib',
    './plugins'
  ],
  excludeFileAndFolder: [
    './node_modules',
    './.git',
    './.env',
    './.integ',
    './package-lock.json',
    './sessions',
    './session',
    './database',
    './logs',
    './tmp',
    './temp',
    './cache',
    './uploads'
  ],
  secretKey: process.env.SENTINEL_SECRET
};

sentinel.generateIntegFile(options);
console.log('Sentinel-Kit: integrity file berhasil dibuat.');
```

Jalankan:

```bash
node generateIntegFile.js
```

Jika berhasil, file `.integ` akan dibuat di root project.

**Kapan harus generate ulang?** Generate ulang setelah perubahan source code yang memang sah, sebelum membuat release/deployment baru. Jangan generate ulang di server setelah mendeteksi perubahan yang tidak dikenal, karena itu akan menjadikan file yang berubah sebagai baseline baru.

## 3. Verify Integrity

Letakkan pemeriksaan ini di bagian paling atas `index.js`, sebelum aplikasi memuat modul utama lainnya:

```js
const sentinel = require('sentinel-kit');

sentinel.verifyIntegrity({
  listProtectedFileAndFolder: [
    './index.js',
    './config.js',
    './src',
    './lib',
    './plugins'
  ],
  excludeFileAndFolder: [
    './node_modules',
    './.git',
    './.env',
    './.integ',
    './package-lock.json',
    './sessions',
    './session',
    './database',
    './logs',
    './tmp',
    './temp',
    './cache',
    './uploads'
  ],
  secretKey: process.env.SENTINEL_SECRET
});

// Integrity valid. Aplikasi utama baru dimuat setelah titik ini.
require('./src/app');
```

Jalankan aplikasi melalui:

```bash
npm start
```

`verifyIntegrity()` akan melempar error jika manifest tidak ada, secret tidak cocok, atau file dalam cakupan proteksi berubah, hilang, maupun bertambah. Karena pemeriksaan ditempatkan sebelum `require('./src/app')`, aplikasi utama tidak dimuat ketika verifikasi gagal.

## 4. Protector

`Protector` menyediakan pemeriksaan cara menjalankan aplikasi dan redaksi output console.

```js
const { Protector } = require('sentinel-kit');

const protector = new Protector({
  requireNpmStart: true,
  redactConsole: true
});

protector.init();
```

Dengan `requireNpmStart: true`, aplikasi diwajibkan dijalankan melalui lifecycle `npm start`.

Untuk development mode:

```js
const { Protector } = require('sentinel-kit');

new Protector().init(true);
```

`init(true)` melewati pemeriksaan `npm start`. Gunakan hanya saat development.

Protector menyaring pola credential umum dan nilai object yang memiliki nama key sensitif pada metode console berikut:

- `console.log()`
- `console.info()`
- `console.warn()`
- `console.error()`
- `console.debug()`
- `console.trace()`

Redaksi console adalah lapisan pencegahan kebocoran yang bersifat best-effort, bukan pengganti pengelolaan secret yang benar.

## 5. Watchdog Berkala

Jika ingin integrity diperiksa lagi selama aplikasi berjalan, aktifkan opsi `verify` pada `Protector`:

```js
const { Protector } = require('sentinel-kit');

const protector = new Protector({
  requireNpmStart: true,
  redactConsole: true,
  verify: {
    listProtectedFileAndFolder: [
      './index.js',
      './config.js',
      './src',
      './lib',
      './plugins'
    ],
    excludeFileAndFolder: [
      './node_modules',
      './.git',
      './.env',
      './.integ',
      './package-lock.json',
      './sessions',
      './database',
      './logs',
      './tmp',
      './cache',
      './uploads'
    ],
    secretKey: process.env.SENTINEL_SECRET
  },
  intervalMs: 30000,
  exitOnFailure: true,
  onIntegrityFailure(error) {
    process.stderr.write(`Sentinel-Kit integrity failure: ${error.code}\n`);
  }
});

protector.init();
```

Opsi watchdog:

| Opsi | Keterangan |
|---|---|
| `verify` | Konfigurasi integrity yang diperiksa saat startup dan berkala. |
| `intervalMs` | Jeda pemeriksaan dalam milidetik. Default 30.000 ms dan minimum 1.000 ms. |
| `exitOnFailure` | Jika `true`, proses keluar dengan status `1` ketika pemeriksaan berkala gagal. |
| `onIntegrityFailure` | Callback untuk menerima error integrity. |
| `redactConsole` | Mengaktifkan atau menonaktifkan redaksi console. |
| `requireNpmStart` | Mewajibkan aplikasi dijalankan melalui `npm start`. |

Untuk menghentikan watchdog dan mengembalikan metode console seperti semula:

```js
protector.stop();
```

## Konfigurasi File

Lindungi hanya file dan folder source code yang relatif tetap. Contoh:

```js
listProtectedFileAndFolder: [
  './index.js',
  './config.js',
  './src',
  './lib',
  './plugins'
]
```

Hindari memasukkan folder yang berubah otomatis saat aplikasi berjalan. Contoh pengecualian:

```js
excludeFileAndFolder: [
  './node_modules',
  './.git',
  './.env',
  './.integ',
  './sessions',
  './database',
  './logs',
  './tmp',
  './cache',
  './uploads'
]
```

**Penting:** daftar protected path dan exclude harus sama ketika generate dan verify. Jika konfigurasi berbeda, hasil integrity dapat gagal.

## Troubleshooting

**`ERR_SENTINEL_SECRET`**  
Secret belum diatur, bukan string, atau panjangnya kurang dari 32 byte. Pastikan `SENTINEL_SECRET` tersedia pada proses generate dan proses aplikasi.

**`ERR_SENTINEL_MISSING`**  
Salah satu target proteksi atau file yang tercatat dalam manifest tidak ditemukan. Periksa file deployment dan konfigurasi path.

**Integrity gagal setelah update source code**  
Generate ulang `.integ` dari source release yang sudah diperiksa, lalu deploy source dan manifest yang berasal dari release yang sama.

**Integrity gagal setelah deploy**  
Pastikan `.integ` ikut ter-deploy, secret sama, working directory benar, serta daftar protected dan excluded path tidak berubah.

**Aplikasi menolak dijalankan langsung dengan `node index.js`**  
Jika `requireNpmStart` aktif, jalankan dengan `npm start`. Untuk development, gunakan `init(true)`.

## Testing

Clone repository, lalu jalankan:

```bash
npm test
```

## API

| API | Fungsi |
|---|---|
| `generateIntegFile(options)` | Membuat file manifest `.integ`. |
| `verifyIntegrity(options)` | Memverifikasi autentikasi manifest dan integrity file; melempar error jika gagal. |
| `checkIntegrity(options)` | Mengembalikan hasil pemeriksaan terstruktur; dapat dikonfigurasi dengan `throwOnError`. |
| `new Protector(options).init(devMode?)` | Mengaktifkan proteksi runtime, redaksi console, dan watchdog opsional. |
| `protector.stop()` | Menghentikan watchdog dan memulihkan metode console. |

Batas default:

| Opsi | Default |
|---|---:|
| `maxFileSize` | 64 MiB |
| `maxFiles` | 10.000 file |
| `maxTotalSize` | 512 MiB |
| `maxManifestSize` | 8 MiB |

## Catatan Keamanan

Sentinel-Kit membantu mendeteksi perubahan file, tetapi bukan jaminan bahwa source code tidak mungkin dimodifikasi. Jika pihak lain memiliki kendali penuh atas server, mereka mungkin dapat membaca environment variable, mengganti library, atau mengubah proses yang sedang berjalan. Jaga akses server dan secret key, serta buat manifest dari source release yang tepercaya.

Untuk model distribusi dengan batas kepercayaan lebih kuat, pertimbangkan tanda tangan asimetris: private signing key disimpan di CI/release pipeline dan hanya public key verifikasi yang didistribusikan bersama aplikasi.

## 🤖 Butuh Bantuan? Tanya ChatGPT!

Kesulitan memasang atau menggunakan Sentinel-Kit? Klik tombol di bawah untuk meminta panduan langsung dari ChatGPT.

[![Tanya ChatGPT](https://img.shields.io/badge/TANYA%20CHATGPT-Dapatkan%20Bantuan-10A37F?style=for-the-badge&logo=openai&logoColor=white)](https://chatgpt.com/?q=Bertindaklah%20sebagai%20asisten%20teknis%20Sentinel-Kit.%20Repository%20resmi%3A%20https%3A%2F%2Fgithub.com%2FDitthtzyriness%2Fsentinel-kit.%20Bimbing%20saya%20menggunakan%20bahasa%20Indonesia%20yang%20mudah%20dipahami.%20Pelajari%20README%20dan%20source%20code%20repository%20resmi%20sebelum%20memberi%20instruksi.%20Jelaskan%20langkah%20demi%20langkah%20cara%20memasang%20Sentinel-Kit%2C%20menyiapkan%20SENTINEL_SECRET%2C%20membuat%20dan%20memverifikasi%20manifest%20.integ%2C%20menggunakan%20Protector%20dan%20Watchdog%2C%20serta%20memasangnya%20di%20panel%20Pterodactyl.%20Sesuaikan%20panduan%20dengan%20lingkungan%20saya%20dan%20jangan%20mengarang%20API%20atau%20opsi.%20Mulailah%20dengan%20menanyakan%20perangkat%20atau%20hosting%20yang%20saya%20gunakan.)

1. Klik tombol **Tanya ChatGPT**.
2. ChatGPT akan terbuka dengan prompt bantuan Sentinel-Kit yang sudah disiapkan.
3. Tekan **Kirim (Send)** untuk memulai.
4. Ikuti panduan langkah demi langkah.

Tidak perlu menyalin prompt secara manual!

## Author

**Ditthtzy**  
GitHub: <https://github.com/Ditthtzyriness>
