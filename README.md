# FIND TEAM FN

A Fortnite LFG (looking-for-group) web app starter built with Next.js, TypeScript and Supabase.

## Included
- Responsive dark competitive-gaming interface.
- Search listings by region, tournament, team size, Epic display name / role and minimum PR.
- Demo listings so the interface can be previewed immediately.
- Supabase email/password authentication wiring.
- Player sign-up requires Epic username, region and self-reported PR.
- Create team listings with required Epic username and PR value.
- Database schema and row-level security policies for profiles, listings and join requests.
- PR is stored as a numeric value and can be used for matching/filtering.

## Important product / data notes
- Epic username is the in-game contact identifier. The site does not send Fortnite friend requests; users copy the name and add each other in Fortnite.
- PR is entered by the player during registration and is **self-reported, not verified** by Fortnite Tracker. Do not display it as verified. To verify PR automatically, obtain a permitted data provider/API and implement server-side lookup, caching, rate limits and error handling. Do not scrape Fortnite Tracker pages or expose provider secrets in browser code.
- Fortnite Tracker has a public events page that can be linked from the app. Its public Fortnite API is not currently available, and Tracker disallows scraping. For automated event ingestion, use an approved/licensed data provider (for example, evaluate a Fortnite tournament API) or maintain events through an admin panel. Check pricing and terms before production.
- This starter does not yet include production moderation, email verification UX, anti-smurf checks, abuse reporting, rate limiting, or automated match notifications. Add these before a public competitive launch.

## Requirements
- Node.js 20+
- A Supabase project (free tier is enough for development)

## Run locally
1. Install Node.js.
2. In this folder run `npm install`.
3. Copy `.env.example` to `.env.local`.
4. Put your Supabase Project URL and anon/public key in `.env.local`.
5. In Supabase, open SQL Editor and run all of `supabase/schema.sql`.
6. In Supabase Authentication settings, configure your local redirect URL if needed and enable Email provider.
7. Run `npm run dev`.
8. Open http://localhost:3000.

Without Supabase environment values, the home page opens in preview mode with sample listings; registration and publishing are disabled.

## Deploy
Deploy the project to Vercel or another Node.js-compatible host:
1. Push this folder to a private GitHub repository.
2. Import the repository into Vercel.
3. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` as environment variables.
4. Deploy and configure your production domain in Supabase Auth URL settings.

## Next production milestones
1. Finish profile onboarding (Epic name, region, platform, input, languages).
2. Add a verified PR provider adapter; keep provider credentials server-side.
3. Add tournament calendar ingestion from an approved source.
4. Implement join-request actions, team rooms and notifications.
5. Add admin moderation, duplicate-account protections and reporting.
6. Add analytics, monitoring, backups and privacy/terms pages.

## Brand
Product name: FIND TEAM FN.
This is an independent community project and is not affiliated with Epic Games or Fortnite.
