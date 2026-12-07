# Smart Expense Tracker Web App

A full-stack personal & SMB expense tracker with multi-currency conversion, auto-categorization, CSV & receipt OCR import, budgets with burn alerts, recurring transaction rules, cashflow charts, and PWA offline shell support.

## Architecture

- **`apps/api`**: Node.js, Express, TypeScript, Prisma ORM (PostgreSQL), JWT authentication, Zod validation, `node-cron` recurring worker, Helmet/CORS/rate-limiting, Jest + Supertest tests.
- **`apps/web`**: React 18, Vite, Tailwind CSS, Recharts, Lucide icons, PWA `manifest.webmanifest` + Service Worker (`sw.js`), Vitest + React Testing Library tests.
- **`packages/ui`**: Shared React UI components (`Card`, `KpiCard`, `Badge`, `EmptyState`, `formatMoney`).
- **`docker-compose.yml`**: Spins up PostgreSQL 16, `api`, and `web`.

## Quick Start (Docker)

```bash
docker compose up --build
```

- Web App: http://localhost:5173
- API: http://localhost:3001

## Local Development

1. Copy `.env.example` to `.env` (and update `DATABASE_URL` and `JWT_SECRET`).
2. Install dependencies and generate Prisma client:
   ```bash
   npm install
   npm run prisma:generate
   ```
3. Push schema to PostgreSQL:
   ```bash
   npm --workspace=apps/api run prisma:push
   ```
4. Run API & Web in separate terminals:
   ```bash
   npm run dev:api
   npm run dev:web
   ```

## Tests & Build

```bash
npm test
npm run build
```

## API Endpoints

- `POST /auth/register`, `POST /auth/login`, `GET /auth/me`, `PATCH /auth/me`
- `GET /categories`, `POST /categories`, `DELETE /categories/:id`
- `GET /transactions`, `POST /transactions`, `PATCH /transactions/:id`, `DELETE /transactions/:id`
- `GET /budgets`, `POST /budgets`, `DELETE /budgets/:id`
- `GET /recurring`, `POST /recurring`, `PATCH /recurring/:id`, `DELETE /recurring/:id`
- `POST /import/csv`, `POST /import/ocr`
- `GET /reports/summary?period=week|month|year`
- `GET /notifications`, `PATCH /notifications/:id/read`, `POST /notifications/read-all`
- `GET /currencies`, `GET /health`
