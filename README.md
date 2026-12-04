# OfferZoro

Rewarded offerwall platform: a public site, publisher portal, admin console and
an embeddable offerwall. Next.js (App Router), Better Auth, Postgres (Neon) and
Drizzle.

## Environment variables (Vercel → Project → Settings → Environment Variables)

| Variable | Needed | What it does |
| --- | --- | --- |
| `DATABASE_URL` | yes | Postgres connection string. Added automatically when you connect a Neon database in Vercel. |
| `BETTER_AUTH_SECRET` | yes | Random secret that signs sessions. |
| `ADMIN_EMAILS` | first launch | Email(s) that become admin when they sign up, while the platform has no admin yet. |
| `BETTER_AUTH_URL` | optional | Site URL. If unset, the Vercel production URL is used. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM_EMAIL`, `SMTP_FROM_NAME` | optional | Email. Once SMTP is set, sign-ups verify their email and every sign-in gets an emailed code. Without it, email + password is enough. |
| `ADMIN_INVITE_CODE` | optional | 12+ characters. Lets more people become admin at `/admin/login`. Remove it again afterwards. |
| `CRON_SECRET` | optional | Protects the offer-sync cron route. |
| Network keys (`ADBREAK_*`, `LOOTABLY_*`, `ADSCEND_*`, `GEMIAD_*`, `SWAARM_FEED_URL`) | optional | Offer networks. Networks can also be added from the admin console. |

## Database

An empty database is set up automatically: on first start the app creates
every table (`lib/db/bootstrap.ts`, which runs `lib/db/base-schema.ts`). The
same structure is in `db/schema.sql` if you prefer to run it yourself.

## Running locally

```bash
pnpm install
# put DATABASE_URL, BETTER_AUTH_SECRET and ADMIN_EMAILS in .env.local
pnpm dev
```

Open http://localhost:3000. Sign up with an `ADMIN_EMAILS` address to get the
admin console at `/dashboard`; other accounts land in the publisher portal at
`/publisher`.
