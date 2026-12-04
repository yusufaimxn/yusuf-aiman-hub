# Product Management Guide

## Cara utama: Admin dashboard

Resources, courses, apps dan services diurus melalui app admin di **`https://admin.yusufaiman.me`** (folder `ADMIN-YUSUF-AIMAN`). Link lama `/admin` di hub akan redirect ke sana. Admin yang sama juga urus projects, skills dan updates untuk portfolio (pilih **Portfolio** di bahagian atas). Data disimpan dalam Supabase (table `products`, `courses`, `apps` dan `services`), dan perubahan keluar di website serta-merta tanpa perlu deploy.

1. Log masuk dengan akaun admin.
2. Pastikan **Hub** dipilih, kemudian pilih tab **Resources** atau **Courses**, kemudian tekan **New resource** / **New course**.
3. Isi tajuk (slug dijana automatik), penerangan, kategori, tags dan upload cover.
4. Pilih **Availability**:
   - **Free download**: upload fail PDF/PNG. Pembeli terus boleh download.
   - **Paid**: isi harga (RM) dan link checkout (Payhip, Gumroad, ToyyibPay dan lain-lain). Jika link kosong, butang `Buy now` buka WhatsApp.
   - **Coming soon**: papar butang `Notify me`.
5. Pilih **Draft** (tersembunyi) atau **Published** (keluar di website), kemudian tekan Save (atau Ctrl+S).

Fail produk berbayar **tidak** diupload ke admin. Simpan di platform checkout supaya tiada siapa boleh download secara percuma.

### Apps dan services

- **Apps**: nama, penerangan, kategori dan ikon. Pilih **Available** dan isi link app (web app dibuka dalam tab baru; link berakhir .apk, .exe, .dmg atau .zip akan dimuat turun).
- **Services**: pilih atau cipta kategori (contoh Websites, Web apps, Desktop, Mobile). Kod (contoh MOB-13) dicadangkan automatik. Isi senarai di page service dengan satu item setiap baris. Harga permulaan adalah pilihan: jika kosong, card tunjuk "By quote".
- Kategori services kini disimpan dalam database (table `service_divisions`). Pilih kategori sedia ada atau taip nama baru dan tekan **Create** dalam dropdown Category; ia terus jadi tab baru di website.

### Tambah admin lain

Cipta user di Supabase Dashboard → Authentication → Users (tandakan Auto Confirm), kemudian jalankan dalam SQL Editor:

```sql
insert into public.admin_users (user_id) select id from auth.users where email = 'email@contoh.com';
```

### Persekitaran (environment)

`VITE_SUPABASE_URL` dan `VITE_SUPABASE_PUBLISHABLE_KEY` perlu ada dalam `.env` (local) dan Vercel → Settings → Environment Variables. Jangan sesekali letak secret / service_role key dalam frontend.

## Fallback statik

Fail dalam `src/data/catalog/` kini hanya **salinan backup**. Website guna salinan ini jika Supabase tidak dapat dihubungi (contohnya projek free di-pause). Untuk kemas kini salinan backup dan seed: kemas kini fail data, jalankan `node scripts/generate-seed.mjs` (ia tulis ke `../ADMIN-YUSUF-AIMAN/supabase/seed.sql`), kemudian commit kedua-dua repo.

Bahagian di bawah menerangkan cara lama (edit fail secara manual).

## Lokasi fail

- PDF cheatsheet: `public/assets/products/cheatsheets/files/`
- Cover cheatsheet: `public/assets/products/cheatsheets/covers/`
- PNG infographic: `public/assets/products/infographics/files/`
- Cover infographic: `public/assets/products/infographics/covers/`
- Logo brand: `public/assets/brand/`
- Metadata produk: `src/data/catalog/products.js`, `src/data/catalog/cheatsheets.js` dan `src/data/catalog/infographics.js`

Semua path dalam metadata bermula dari `/`, kerana ia merujuk kepada folder `public/`.

## Tambah cheatsheet baharu

1. Letakkan PDF dalam `public/assets/products/cheatsheets/files/`.
2. Render first page sebagai PNG dan simpan dalam `public/assets/products/cheatsheets/covers/`.
3. Tambah satu object dalam `src/data/catalog/cheatsheets.js`:

```js
{
  slug: 'contoh-cheatsheet',
  title: 'Contoh Cheatsheet',
  type: 'Cheat Sheet',
  category: 'Cheat Sheets',
  description: 'Penerangan ringkas berdasarkan kandungan PDF.',
  mark: 'EX',
  tone: 'blue',
  coverImage: '/assets/products/cheatsheets/covers/contoh-cheatsheet.png',
  fileUrl: '/assets/products/cheatsheets/files/contoh-cheatsheet.pdf',
  tags: ['Topic', 'Keyword'],
  status: 'available'
}
```

Produk akan muncul secara automatik dalam All Products, filter Cheat Sheets, search, product card dan route `/products/contoh-cheatsheet`.

## Tambah infographic baharu

1. Letakkan PNG yang boleh dimuat turun dalam `public/assets/products/infographics/files/`.
2. Simpan cover PNG dalam `public/assets/products/infographics/covers/`.
3. Tambah object dalam `src/data/catalog/infographics.js` dan gunakan helper `infographicAsset()` supaya action produk memaparkan `Download`.

```js
{
  slug: 'contoh-infographic',
  title: 'Contoh Infographic',
  type: 'Infographic',
  category: 'Infographics',
  description: 'Penerangan ringkas berdasarkan kandungan infographic.',
  mark: 'EX',
  tone: 'blue',
  tags: ['Topic', 'Keyword'],
  ...infographicAsset('contoh-infographic.png')
}
```

## Tambah digital guide atau ebook

Tambah object baharu dalam `src/data/catalog/products.js` dan gunakan category/type yang sesuai. Jika ada cover atau fail, simpan dalam subfolder `public/assets/products/` yang sepadan dan isi `coverImage` atau `fileUrl`.

## Tambah course, application atau service

Data semasa untuk courses, applications dan services masih berada di bahagian data masing-masing dalam `src/main.jsx`. Apabila koleksi ini bertambah, pindahkan array tersebut ke `src/data/catalog/` sebagai satu fail khusus dan import array itu ke page. Jangan duplicate product object dalam component.

## Cover image

Cover PDF perlu datang daripada first page PDF sebenar. Untuk jana semula cover, gunakan PyMuPDF dan render page pertama pada resolusi sekitar 1.6x, kemudian simpan sebagai PNG. Jangan crop atau recolour cover asal.

## Availability dan pricing

Gunakan `status: 'available'`, `'coming-soon'` atau `'unavailable'` apabila status diperlukan. Jangan tambah harga yang belum ditetapkan.

Setiap produk jatuh dalam satu daripada tiga jenis. Ini ditentukan oleh `getPricing()` dalam `src/main.jsx`:

| Jenis | Syarat | Label pada card | Butang |
| --- | --- | --- | --- |
| Berbayar | ada `price` (lebih daripada 0) | contoh `RM 19.90` | `Buy now` |
| Free | tiada `price`, ada `fileUrl` | `Free` | `Download` |
| Belum tersedia | tiada `price` dan tiada `fileUrl` | `Coming soon` | `Register interest` |

### Tambah produk berbayar

```js
{
  slug: 'contoh-ebook',
  title: 'Contoh Ebook',
  type: 'Ebook',
  category: 'Ebooks',
  description: 'Penerangan ringkas.',
  coverImage: '/assets/products/ebooks/covers/contoh-ebook.png',
  price: 29,            // dalam RM. Guna 19.9 untuk RM 19.90
  currency: 'MYR',      // optional, default MYR
  buyUrl: 'https://...' // optional: link checkout (contoh Stripe, ToyyibPay, Gumroad)
}
```

- Jika `buyUrl` tiada, butang `Buy now` buka WhatsApp dengan mesej yang menyebut tajuk produk.
- **Jangan letak fail produk berbayar dalam `public/`.** Semua fail dalam `public/` boleh dimuat turun oleh sesiapa sahaja melalui URL terus. Untuk produk berbayar, jangan isi `fileUrl`; serahkan fail melalui platform checkout atau selepas pembayaran disahkan.
- Filter harga (Any price / Free / Paid) dan sort ikut harga hanya muncul selepas ada sekurang-kurangnya satu produk berbayar.

## Semak selepas menambah produk

```bash
npm run build
```

Kemudian semak All Products, category filter, search keyword, product detail route dan link fail PDF/PNG.
