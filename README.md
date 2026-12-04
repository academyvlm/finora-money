# Finora Money – Personal Loan website

Next.js 16 (App Router, Cache Components) · React 19 · TypeScript · Tailwind CSS v4

## Run
```bash
npm install
cp .env.example .env.local   # set NEXT_PUBLIC_SITE_URL and (optionally) LEAD_ENDPOINT
npm run dev                  # http://localhost:3000
npm run build && npm start   # production
```

## Edit client details
Everything (brand, phone, WhatsApp, lenders, rates, legal identity) lives in `src/config/site.ts`.
FAQs: `src/content/faqs.ts`. Legal pages: `src/app/privacy-policy`, `terms`, `grievance-redressal`.

## Leads
- `LEAD_ENDPOINT` set → form posts JSON to it **from the server** (Server Action, URL never exposed).
- Not set → lead opens in WhatsApp to `SITE.whatsapp`.

## SEO built in
Static prerendered pages, per-page title/description/canonical, Open Graph image (`/opengraph-image`),
JSON-LD (FinancialService, LoanOrCredit, FAQPage, WebApplication), `sitemap.xml`, `robots.txt`,
web manifest, self-hosted Poppins font (no layout shift), security headers.

Old static site is kept in `legacy/`.
