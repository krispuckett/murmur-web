#!/bin/sh
# Build the demo site and ship it to murmur.krispuckett.com.
set -e
npx vite build --config vite.site.config.ts
cd dist-site
vercel link --yes --project murmur-web >/dev/null
URL=$(vercel deploy --prod --yes 2>&1 | grep -oE "https://murmur-[a-z0-9]+-krispucketts-projects.vercel.app" | head -1)
vercel alias set "$URL" murmur.krispuckett.com
