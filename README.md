# Rajvardhan Jagtap

Personal portfolio featuring software projects, photography, and Slipvault, a playable zero-gravity platformer.

## Local development

Use Node.js 22.12+ and npm. Run `npm ci`, then `npm run dev`.
Run `npm run build` and `npm run preview` to review the production build.
Run `node tower/game/world-check.mjs` to check gameplay and both endings.
`node gallery-assets.mjs` regenerates the photography proofs.

## Publishing

Publish only `dist/` at the domain root. No API keys are required.
Cloudflare Pages reads the included _headers and _redirects files. Other hosts need equivalent configuration.
Set SITE_URL to the final HTTPS origin at build time for canonical links and the sitemap.
