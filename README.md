# Ruby Veterinary Web Frontend

Next.js 16 App Router frontend with a full BFF for the Ruby Veterinary clinic
site, client account and staff back office.

## Local development

The frontend runs on **http://localhost:3001** and expects the Nest API at
`http://localhost:3000/api/v1`.

```bash
# from the parent repository
docker compose -f infrastructure/docker-compose.dev.yml up -d postgres seaweedfs mailpit

# API (separate terminal)
cd ruby-veterinary-api
pnpm install
pnpm prisma generate
pnpm db:migrate
pnpm db:seed
pnpm start:dev

# frontend (separate terminal)
cd ruby-veterinary-web-frontend
pnpm install
cp .env.example .env.local
pnpm dev
```

Local API notes:
- Set `APP_PUBLIC_URL=http://localhost:3001` for account/reset/verification
  links and `API_PUBLIC_URL=http://localhost:3000` for newsletter
  confirm/unsubscribe links.
- Set `NEWSLETTER_CONFIRM_REDIRECT_URL=http://localhost:3001/newsletter/confirm`
  and `NEWSLETTER_UNSUBSCRIBE_REDIRECT_URL=http://localhost:3001/newsletter/unsubscribe`.
- Set `TRUST_PROXY=true` when running behind the BFF so auth/newsletter
  throttling and audit hashing key on the forwarded client IP.

## Scripts

| Command | Purpose |
|---|---|
| `pnpm dev` | Start Next.js on port 3001 |
| `pnpm build` | Production build |
| `pnpm start` | Start production server |
| `pnpm lint` | ESLint including feature deep-import ban |
| `pnpm boundaries` | dependency-cruiser architecture rules |
| `pnpm contract:check` | Verify generated OpenAPI types match the vendored spec |
| `pnpm contract:sync` | Refresh `contracts/openapi.json` and generated types from docs |
| `pnpm typecheck` | `next typegen && tsc --noEmit` |
| `pnpm test` | Vitest + React Testing Library + MSW |
| `pnpm test:e2e` | Playwright against the local API stack |

## Architecture

- Browser JSON calls go through same-origin BFF route handlers (`/api/...`);
  the browser never holds Nest API tokens.
- Feature modules expose client-safe `index.ts` and server-only `server.ts`;
  deep imports are forbidden and enforced by `dependency-cruiser`.
- Public content is static/ISR; authenticated routes are dynamic.
- See `ruby-veterinary-docs/implementations/frontend/` for the architecture
  note and per-phase implementation docs.
