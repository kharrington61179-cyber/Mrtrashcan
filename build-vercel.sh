#!/usr/bin/env bash
# Produce a Vercel Build Output API bundle (.vercel/output) for this site, then
# deploy it with:  bunx vercel deploy --prebuilt
set -euo pipefail
cd "$(dirname "$0")"
umask 002

echo "[1/4] vite build (light — safe under the sandbox memory cap)"
bun run build

echo "[2/4] assemble .vercel/output (Build Output API v3)"
rm -rf .vercel/output
mkdir -p .vercel/output/functions/render.func
mkdir -p .vercel/output/functions/auth.func
mkdir -p .vercel/output/static/{admin,runner,dispatcher}
cp -R dist/client .vercel/output/static
rm -f .vercel/output/static/index.html   # SSR owns "/", not a static shell
# Copy static pages (bypasses broken TanStack SSR for critical flows)
cp static-signup.html .vercel/output/static/signup.html
cp static-signup-success.html .vercel/output/static/signup/success.html 2>/dev/null || true
mkdir -p .vercel/output/static/signup
if [ -f static-signup-success.html ]; then cp static-signup-success.html .vercel/output/static/signup/success.html; fi
cp static-admin-login.html .vercel/output/static/admin/signin.html
cp static-admin-dash.html .vercel/output/static/admin/dash.html 2>/dev/null || true
cp static-runner-login.html .vercel/output/static/runner/signin.html
cp static-dispatcher-login.html .vercel/output/static/dispatcher/signin.html
cp static-signin.html .vercel/output/static/signin.html
cp static-customer-dash.html .vercel/output/static/dashboard.html 2>/dev/null || true

echo "[3/4] bundle SSR handler + deps into the render function"
bun build vercel-entry.ts --target node \
  --outfile .vercel/output/functions/render.func/index.mjs

cat > .vercel/output/functions/render.func/.vc-config.json <<'JSON'
{ "runtime": "nodejs22.x", "handler": "index.mjs", "launcherType": "Nodejs", "supportsResponseStreaming": true }
JSON

echo "[4/4] bundle auth handler for API routes"
npx esbuild auth-handler.ts --bundle --platform=node --target=node20 --format=esm \
  --outfile=.vercel/output/functions/auth.func/index.mjs --external:node:crypto

cat > .vercel/output/functions/auth.func/.vc-config.json <<'JSON'
{ "runtime": "nodejs22.x", "handler": "index.mjs", "launcherType": "Nodejs" }
JSON

cat > .vercel/output/config.json <<'JSON'
{ "version": 3, "routes": [
  { "src": "/api/(.*)", "dest": "/auth" },
  { "src": "/signup/success", "dest": "/signup/success.html" },
  { "src": "/admin/signin", "dest": "/admin/signin.html" },
  { "src": "/runner/signin", "dest": "/runner/signin.html" },
  { "src": "/dispatcher/signin", "dest": "/dispatcher/signin.html" },
  { "src": "/signin", "dest": "/signin.html" },
  { "handle": "filesystem" },
  { "src": "/(.*)", "dest": "/render" }
] }
JSON

echo "done -> .vercel/output ready for: bunx vercel deploy --prebuilt"
