<div align="center">
  <img src="public/bill.io_full.svg" alt="Bill.io Logo" width="280" />
</div>

<h1 align="center">Bill.io</h1>

<p align="center">
  <strong>Self-hosted quoting, project tracking, and invoicing for freelancers, agencies, and small studios.</strong>
</p>

<p align="center">
  Built with Next.js 16 (App Router), PostgreSQL + Prisma, NextAuth.js v5, Tailwind CSS v4, and client-side PDF rendering.
</p>

---

## Features

- **Clients & Workspaces:** Manage clients, billing addresses, tax IDs/GSTINs, and multi-member organizations (`OWNER`, `ADMIN`, `MEMBER`) with invite links.
- **Quotations & Projects:** Create itemized quotations with tax rates and discounts, convert accepted quotes into projects, and sync project deliverables.
- **Invoicing & Share Links:** Generate invoices from scratch or directly from projects, track statuses (`Draft`, `Sent`, `Paid`, `Overdue`), and share read-only client links (`/view/invoice/[token]` and `/view/quotation/[token]`).
- **PDF Export:** Render and download/print PDFs directly in the browser via `@react-pdf/renderer`.
- **Dashboard & Timeline:** Track revenue, pending/overdue invoices, expiring quotes, and upcoming project milestones.
- **Flexible Authentication:** Email/password login (`bcrypt` + NextAuth Credentials) with optional Google OAuth.

---

## Self-Hosting Architecture

Although Bill.io can be deployed to managed cloud platforms (Vercel, Neon, Cloudinary), it is built on standard self-hostable primitives:

- **Database:** Uses `@prisma/adapter-pg` (`lib/prisma.ts`) with standard PostgreSQL connection strings — **any self-hosted PostgreSQL 15+ instance works out of the box** without Neon-specific code changes.
- **App Runtime:** Standard Node.js Next.js server (`next build` + `next start`).
- **Optional External Services:**
  - **Google OAuth** is optional. If omitted, users can still register and sign in with email and password.
  - **Cloudinary** is optional. It is only used when uploading or removing organization logos from the Profile page (`app/api/organization/logo/route.ts`).

---

## Prerequisites

- **Node.js** `20.x` LTS or newer (`npm` included)
- **PostgreSQL** `15+` (local service, Docker container, or remote Postgres server)
- **OpenSSL** (for generating session secrets)
- **Optional:** Google Cloud OAuth credentials (for "Sign in with Google") and/or a Cloudinary account (for organization logo uploads)

---

## 1. Clone & Install

```bash
git clone <your-repo-url> bill.io
cd bill.io
npm install
```

> `postinstall` automatically runs `prisma generate` to build the Prisma Client.

---

## 2. Provision PostgreSQL

If you already have a PostgreSQL server, create a database and user for Bill.io and note the connection string.

To spin up a local PostgreSQL 16 container with persistent storage:

```bash
docker run -d \
  --name billio-postgres \
  -e POSTGRES_USER=billio \
  -e POSTGRES_PASSWORD=change_me_strong_password \
  -e POSTGRES_DB=billio \
  -p 5432:5432 \
  -v billio_pgdata:/var/lib/postgresql/data \
  --restart unless-stopped \
  postgres:16-alpine
```

Your `DATABASE_URL` will be:

```env
DATABASE_URL="postgresql://billio:change_me_strong_password@localhost:5432/billio"
```

---

## 3. Configure Environment Variables

Copy the example file and edit `.env`:

```bash
cp .env.example .env
```

Generate a strong `AUTH_SECRET`:

```bash
openssl rand -base64 32
```

### Environment Reference

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | **Yes** | PostgreSQL connection string (e.g. `postgresql://user:pass@host:5432/billio`). Add `?sslmode=require` if connecting over TLS to a remote DB. |
| `AUTH_SECRET` | **Yes** | Secret used by NextAuth.js v5 to sign/encrypt session tokens. |
| `AUTH_TRUST_HOST` | **Prod / Proxy** | Set to `true` when running behind a reverse proxy (Nginx, Caddy, Traefik) or custom domain. |
| `AUTH_URL` | **Prod / Proxy** | Public base URL of your instance (e.g. `https://billing.yourdomain.com`). |
| `GOOGLE_CLIENT_ID` | Optional | Google OAuth Client ID (server-side NextAuth provider). |
| `GOOGLE_CLIENT_SECRET` | Optional | Google OAuth Client Secret. |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | Optional | Same Google OAuth Client ID exposed to the client sign-in button. |
| `CLOUDINARY_CLOUD_NAME` | Optional | Cloudinary cloud name for organization logo uploads. |
| `CLOUDINARY_API_KEY` | Optional | Cloudinary API key. |
| `CLOUDINARY_API_SECRET` | Optional | Cloudinary API secret. |
| `CLOUDINARY_FOLDER` | Optional | Upload folder in Cloudinary (defaults to `bill.io/logos`). |

> **Google OAuth Redirect URI:** If enabling Google login, add `https://billing.yourdomain.com/api/auth/callback/google` (or `http://localhost:3000/api/auth/callback/google` locally) to **Authorized redirect URIs** in Google Cloud Console.

---

## 4. Run Database Migrations

Apply the Prisma migrations to initialize your database schema:

```bash
npx prisma migrate deploy
```

*(Optional)* Verify the connection or inspect tables with:

```bash
npx prisma studio
```

---

## 5. Build & Run

### Development

```bash
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000).

### Production (Self-Hosted)

```bash
npm run build
npm run start
```

By default, Next.js listens on port `3000` (`PORT=3000 npm run start` to override).

---

## Running Behind a Reverse Proxy (Recommended for Production)

When self-hosting on a VPS or home server, run Bill.io behind **Caddy** or **Nginx** for automatic HTTPS, and ensure `.env` includes:

```env
AUTH_TRUST_HOST="true"
AUTH_URL="https://billing.yourdomain.com"
```

### Example: Caddyfile

```caddy
billing.yourdomain.com {
    reverse_proxy 127.0.0.1:3000
}
```

### Example: systemd Service (`/etc/systemd/system/billio.service`)

```ini
[Unit]
Description=Bill.io Next.js Server
After=network.target postgresql.service

[Service]
Type=simple
User=www-data
WorkingDirectory=/opt/bill.io
EnvironmentFile=/opt/bill.io/.env
Environment=NODE_ENV=production
ExecStart=/usr/bin/npm run start
Restart=on-failure
RestartSec=5

[Install]
WantedBy=multi-user.target
```

Enable and start the service:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now billio
```

---

## Maintenance & Backups

### Upgrading

```bash
git pull
npm ci
npx prisma migrate deploy
npm run build
sudo systemctl restart billio
```

### Database Backups

Back up your PostgreSQL database regularly using `pg_dump`:

```bash
pg_dump "$DATABASE_URL" -Fc -f "billio-$(date +%F).dump"
```

---

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start development server with Turbopack |
| `npm run build` | Build production bundle |
| `npm run start` | Start production server |
| `npm run lint` | Run ESLint across the project |
| `npm test` | Run unit tests (`tsx --env-file=.env --test tests/**/*.test.ts`) |
