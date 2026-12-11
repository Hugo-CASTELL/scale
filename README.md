This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

### Database and authentication

Sign-in works with Google, Apple, or a one-time code sent by email (no passwords). Sessions are
stateless: a signed JWT (jose) in an HttpOnly cookie, valid for a week after the last visit.
Users, linked provider accounts and pending email codes live in PostgreSQL through Prisma.

```bash
cp .env.example .env        # then set AUTH_SECRET: openssl rand -base64 32
pnpm db:up                  # PostgreSQL in Docker (compose.yaml)
pnpm db:deploy              # apply migrations (pnpm db:migrate after editing prisma/schema.prisma)
```

Google and Apple buttons only appear once their credentials are set. Without `RESEND_API_KEY`,
email codes are printed in the dev server console.

### Dashboard

Signed-in users can pin the TDEE calculator's daily target as their calorie goal. `/dashboard`
(private, per user) shows the current goal and the goals it replaced, with dates, a comparison
with the current goal and deletion. Goal figures are recomputed on the server from the
calculator inputs (`lib/goals/`).

The dashboard also logs one weigh-in per calendar day (the user's own day, sent by the browser;
logging a day again replaces it). The chart shows the weigh-ins, a smoothed trend (exponential
moving average, 10% per day) and colored bands for the goal in force each day (losing,
maintaining, gaining); hovering or using the arrow keys gives the details of a day, and a table
view lists every value. A weigh-in can also carry the day's body fat, either estimated by eye
(a sex-specific band, stored as its midpoint, or a custom estimate for those the bands don't
fit, such as very lean athletes) or read from a smart scale. The dashboard shows the
latest one with lean mass, and a body-fat chart whose trend follows scale readings only. Trend
and pace logic lives in `lib/weights/`. Each dashboard widget is a `DashboardSection` streamed behind
its own `<Suspense>` in `components/dashboard/DashboardContent.tsx`.

### Development server

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
