# QuoteScan

**QR-code lead capture for a California car-insurance agency.** Partner businesses (auto shops, car washes, and similar) display a unique QR code. A customer scans it, lands on a branded marketing page, fills out a short multi-step quote request, and the agency gets the lead by email with the referring business already attached.

**Live:** [maibinsuranceservices.com](https://maibinsuranceservices.com)

![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-F38020?logo=cloudflare&logoColor=white)
![Tests](https://img.shields.io/badge/tests-90_passing-brightgreen)
![Coverage](https://img.shields.io/badge/coverage-99.7%25-brightgreen)

---

![QuoteScan landing page](public/screenshot.png)

## How it works

```mermaid
flowchart LR
    A[Customer scans QR<br/>at partner business] --> B["/survey/joes-auto-repair<br/>Marketing landing page"]
    B -->|Start my free quote| C["/survey/joes-auto-repair/quote<br/>3-step quote form"]
    C -->|POST /api/submit-survey| D[API route<br/>validates payload]
    D -->|Resend| E[Lead email to agency<br/>tagged with referring business]
```

Each QR code encodes a URL with a business **slug**. The slug carries through every step (landing page, then form, then API payload), so every lead is attributed to the business that sent it. Attribution needs no cookies, sessions, or database lookups on the client. Visitors who arrive directly at the root domain are tagged `direct`.

## Features

- **Per-business attribution.** One codebase serves any number of partners. Adding a partner means adding one line to `lib/businesses.ts` and generating its QR code.
- **Conversion-focused landing page.** Full-bleed hero, a bold call to action, feature highlights (including the agency's specialty in high-risk and new drivers), and one-tap phone and WhatsApp contact.
- **Multi-step, mobile-first quote form:**
  1. **Contact:** name, email, US phone (formatted as you type), and Terms of Service consent
  2. **Drivers:** address with Google Places autocomplete, plus any number of drivers with date of birth, license, and years licensed
  3. **Vehicles:** any number of vehicles, with **automatic year/make/model lookup from the VIN** (NHTSA vPIC API)
- **Inline validation.** The browser's native validation bubbles are replaced by styled, field-specific messages. Each invalid field is highlighted, and the first problem is the one reported.
- **Bulk QR generation.** A script outputs a print-ready, high-error-correction PNG for each partner.
- **Edge deployment.** The app runs on Cloudflare Workers through [vinext](https://github.com/cloudflare/vinext), served on a custom domain.

## Engineering highlights

| Area | What was done |
| --- | --- |
| **Test-driven development** | All recent features and bug fixes started with a failing test. The suite has **90 tests**, with **99.7% statement and 100% line coverage** (Vitest with v8). |
| **Accessible by construction** | Every input has a matching `<label htmlFor>`/`id` pair. Tests query by label and role (`getByLabelText`, `getByRole`), so an accessibility regression fails the build. |
| **Custom autocomplete, not the Google widget** | Google's `<gmp-place-autocomplete>` web component takes over the full screen with its suggestions list on mobile, with no documented way to turn that off. The address field instead calls the same Places Autocomplete Data API directly (`AutocompleteSuggestion.fetchAutocompleteSuggestions`, debounced, with session tokens for billing) and renders its own plain, always-anchored suggestions list. Step 2 still opts out of native validation with `noValidate`, checks the address itself first, and then calls `reportValidity()` for the remaining fields, for consistent error ordering. |
| **Progressive enhancement** | The address field falls back to a plain input when no Places API key is configured, so local development and tests need no external keys. |
| **Mocking at the boundary** | Tests mock only external boundaries: `fetch` for the NHTSA and submit calls, the `resend` module for the API route, and `next/navigation` for server components. Component logic runs unmocked. |
| **Config as a single source of truth** | Contact details live in `lib/company-contact.ts`. Adding an email address later lights up the "Email Us" button without any JSX changes. |
| **Composable marketing UI** | `HomeContent` is composed from prop-driven `HeroSection`, `FeatureCard`, and `ContactSection` components. The generic home page and every partner landing page share it and differ only by their CTA target. |

## Tech stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js 16 (App Router, React Server Components), React 19, TypeScript |
| Styling | Tailwind CSS 4 |
| Email delivery | Resend |
| External APIs | Google Places (address autocomplete), NHTSA vPIC (VIN decoding) |
| Testing | Vitest, React Testing Library, user-event, jsdom, Playwright (e2e) |
| Hosting | Cloudflare Workers via vinext and Wrangler |
| Tooling | `qrcode` (QR generation), ESLint |

## Project structure

```
app/
  page.tsx                          # Generic home page (direct visitors)
  survey/[businessId]/page.tsx      # Partner landing page (QR target)
  survey/[businessId]/quote/page.tsx  # Quote form page
  api/submit-survey/route.ts        # Validates payload, sends lead email via Resend
components/
  HomeContent.tsx                   # Landing page composition
  HeroSection.tsx, FeatureCard.tsx, ContactSection.tsx, icons.tsx
  SurveyForm.tsx                    # 3-step quote form
  AddressField.tsx                  # Google Places widget with plain-input fallback
  DateOfBirthSelect.tsx
lib/
  businesses.ts                     # slug -> business name
  company-contact.ts                # Phone / WhatsApp / email config
  decode-vin.ts                     # NHTSA vPIC client
  format-email.ts                   # Lead email body
  survey-types.ts, survey-url.ts
scripts/
  generate-qrcodes.ts               # One QR PNG per partner slug
e2e/
  survey.spec.ts                    # Playwright end-to-end specs
```

Unit tests sit next to the files they cover (for example, `lib/format-email.ts` and `lib/format-email.test.ts`).

## Getting started

```bash
npm install
cp .env.local.example .env.local   # then fill in the values below
npm run dev                        # http://localhost:3000
```

| Variable | Purpose |
| --- | --- |
| `RESEND_API_KEY` | Resend API key used to send lead emails |
| `LEAD_DESTINATION_EMAIL` | Inbox that receives the leads |
| `RESEND_FROM_EMAIL` | Sender address (defaults to Resend's onboarding sender) |
| `NEXT_PUBLIC_GOOGLE_PLACES_API_KEY` | Optional. Without it, the address field is a plain text input. |

Try a partner flow at `http://localhost:3000/survey/test-business`.

## Testing

```bash
npm test               # run the unit/component suite once
npm run test:watch     # watch mode
npm run test:coverage  # with v8 coverage report
npm run test:e2e       # Playwright end-to-end
```

## Generating QR codes

```bash
npm run generate-qrcodes -- joes-auto-repair downtown-car-wash
# -> out/qrcodes/joes-auto-repair.png, out/qrcodes/downtown-car-wash.png
```

Each code points to `https://maibinsuranceservices.com/survey/<slug>` and uses error-correction level **H**, so it still scans when printed small or partly damaged.

## Deployment

The app runs on Cloudflare Workers. **Every push to `master` deploys automatically:** Cloudflare Workers Builds is connected to this repository, and it installs, builds and deploys on each push.

`wrangler.jsonc` binds the Worker to `maibinsuranceservices.com` and `www.maibinsuranceservices.com`.

To build or deploy by hand:

```bash
npm run build:vinext    # production build for Workers
npm run start:vinext    # preview the build locally in Cloudflare's runtime
npm run deploy:vinext   # deploy with Wrangler
```

## Roadmap

- Store every submission in Postgres (Supabase) as well as emailing it, to power a per-partner analytics dashboard
- Load partners from a `businesses.csv` instead of the in-code map
- Agency logo embedded in the center of each QR code, plus a printable sheet with every partner's code
