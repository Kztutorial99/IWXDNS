# 🛡️ IWXDNS — Private DoH DNS Server

DNS-over-HTTPS pribadi dengan fitur pemblokiran iklan, malware, dan konten dewasa. Ditenagai Next.js dan di-deploy di Vercel.

## ✨ Fitur

| Fitur | Keterangan |
|---|---|
| 🚫 Blokir Iklan & Tracker | Pakai Steven Black's hosts list |
| 🛡️ Blokir Malware & Phishing | Pakai Ultimate Hosts Blacklist |
| 🔞 Blokir Konten Dewasa | Mode family protection |
| 📝 Custom Blocklist/Allowlist | Tambah/hapus domain sendiri |
| 📊 Dashboard & Query Log | Lihat semua query realtime |
| ⚡ Upstream: Cloudflare 1.1.1.1 | Cepat & privacy-focused |

## 🔗 Endpoint DoH

```
https://dns.kztutorial.site/dns-query
```

### Cara pakai di Android

**Android 13+ (DoH native):**
1. Settings → Network & Internet → Private DNS
2. Pilih "Private DNS provider hostname"
3. Masukkan: `dns.kztutorial.site`

**Aplikasi pendukung:**
- [AdGuard for Android](https://adguard.com/adguard-android/overview.html) — masukkan URL DoH di settings
- [Intra (Jigsaw)](https://getintra.org/) — pilih custom DoH URL
- [Nebulo](https://nebulo.app/) — custom DoH support

## 🚀 Deploy Sendiri

### 1. Clone & Install

```bash
git clone https://github.com/<user>/IWXDNS.git
cd IWXDNS
npm install
```

### 2. Dev local

```bash
npm run dev
# → http://localhost:3000
```

### 3. Deploy ke Vercel

```bash
vercel --prod
```

### 4. Pasang domain custom

Di Vercel dashboard → Settings → Domains → tambahkan `dns.kztutorial.site`

Lalu di DNS provider tambahkan CNAME:
```
dns  →  cname.vercel-dns.com
```

## ⚙️ Custom Blocklist

Edit `data/custom-block.txt` dan `data/custom-allow.txt`, atau langsung dari dashboard di tab **Custom Lists**.

## 📡 Format Request DoH

**GET:**
```
GET /api/dns-query?dns=<base64url-encoded-dns-message>
```

**POST:**
```
POST /api/dns-query
Content-Type: application/dns-message
Body: <binary DNS message>
```

**Response:** `application/dns-message` (binary DNS wire format)

## 🏗️ Tech Stack

- **Framework:** Next.js 14
- **Runtime:** Node.js (Vercel Serverless)
- **Upstream DNS:** Cloudflare 1.1.1.1 DoH
- **Blocklists:** Steven Black, Ultimate Hosts Blacklist
- **UI:** Tailwind CSS

---

MIT License · Built with ❤️ by IWX
