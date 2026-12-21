# Ember & Wick: candle shop homepage

A static site in plain HTML, CSS and vanilla JS. Photos come from Pixabay and are
downloaded once to `/images`, so the live site only serves its own files.

## Setting up the photos (one time)

1. **Get a free Pixabay API key:** create an account or log in at https://pixabay.com,
   then open https://pixabay.com/api/docs/. Your key is shown in the
   "Search Images" section under the `key` parameter.
2. **Add it to `.env`** (this file is gitignored and is never deployed):
   ```
   copy .env.example .env
   ```
   Edit `.env` so it reads `PIXABAY_API_KEY=<your key>`.
3. **Install dependencies and fetch the photos:**
   ```
   npm install
   npm run fetch-images
   ```
   This saves 9 WebP images and `images/credits.json` (username, Pixabay page URL and tags).
4. **Check the alt text against the photos:**
   ```
   npm run check-alts
   ```
   This flags any alt text that Pixabay's tags don't back up, so you can fix it in `index.html`.

Notes:
- The script never prints the key, and only downloads from `pixabay.com` / `cdn.pixabay.com`.
- Standard Pixabay access gives images up to 1280px wide, so the 1920×1080 hero is
  upscaled (the script prints a ⚠). The dark overlay hides most of the softness.
- Pixabay's licence doesn't require credit, but the footer credits the photographers anyway.

## Preview locally

Use a local server so `credits.json` can load (it can't when you double-click the file):
```
npx serve .
```

## Security

- Security headers (CSP, HSTS and more) are in `vercel.json`. The CSP only allows
  `'self'`, so images and fonts must stay local.
- `.vercelignore` keeps `.env`, `scripts/`, `node_modules` and `package.json` off the live site.
- Update `.well-known/security.txt` with your real contact and domain before launch.
