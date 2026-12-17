# ExpenseSplitter

ExpenseSplitter is a React/Vite and FastAPI/SQLAlchemy application for splitting shared expenses between friends and groups.

## Architecture

- `Frontend`: React 19, Vite, Tailwind CSS, Axios, React Router.
- `Backend`: FastAPI, SQLAlchemy, PostgreSQL, Alembic.
- Authentication uses an HTTP-only session cookie plus a CSRF token for browser mutations.
- Balances are derived from expense splits and completed manual settlements.

## Local setup

Copy `Backend/.env.example` to `Backend/.env`, then start the Docker dependencies and backend:

```sh
cd Backend
python -m venv .venv && . .venv/bin/activate
pip install -r requirements.txt
alembic upgrade head
uvicorn raw.main:app --reload
```

In another terminal:

```sh
cd Frontend
cp .env.example .env
npm ci
npm run dev
```

The frontend uses `VITE_API_BASE_URL` for every API request. Do not rely on a production fallback: set it explicitly to your Render API origin, for example `https://YOUR-API.onrender.com` (without a trailing path). On Render, set `FRONTEND_URL` to the exact Vercel origin, such as `https://YOUR-APP.vercel.app`, and set `ALLOWED_ORIGINS` to that same exact origin. For cross-site cookie authentication use `SECURE_COOKIES=true` and `COOKIE_SAMESITE=none`. Keep `SECURE_COOKIES=false` and `COOKIE_SAMESITE=lax` for local HTTP.

The example environment is Docker-oriented (`postgres`, `redis`, and the compose password). For services running directly on the host, change those two hostnames to `localhost`. Run `pytest` in `Backend`, and `npm run lint && npm run build` in `Frontend`.

## Deployment

Deploy `Backend` to Render with `uvicorn raw.main:app --host 0.0.0.0 --port $PORT` and run `alembic upgrade head` as a release/pre-deploy command before starting the service. Deploy `Frontend` to Vercel with `npm run build` and set `VITE_API_BASE_URL` to the API URL. Set `FRONTEND_URL` and `ALLOWED_ORIGINS` to the exact Vercel origin and enable `SECURE_COOKIES=true`, `COOKIE_SAMESITE=none` in production. Do not copy local placeholder secrets into production; generate a new `SECRET_KEY` and use the Render database/Redis URLs.

## Email and settlement safety

Password reset and OTP delivery use SMTP. Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, and `SMTP_FROM_EMAIL`; until these are configured, requests fail clearly with HTTP 503 and no email is claimed to have been sent. Reset tokens and OTPs expire and are single-use, and resend requests are throttled.

Manual settlement idempotency keys are permanently consumed: replaying a completed settlement returns the original record, while replaying a canceled settlement or changing its payload returns HTTP 409. A new settlement after cancellation must use a new key. Expense changes are rejected with HTTP 409 only when that expense has an explicitly linked completed settlement; cancel the settlement first.

## Known limitations

Manual settlements are the only supported payment flow. Local receipt storage is suitable for development; production should use a private object store with signed access URLs.
