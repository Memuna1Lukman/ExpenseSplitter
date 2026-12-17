# ExpenseSplitter

ExpenseSplitter is a React/Vite and FastAPI/SQLAlchemy application for splitting shared expenses between friends and groups.

## Architecture

- `Frontend`: React 19, Vite, Tailwind CSS, Axios, React Router.
- `Backend`: FastAPI, SQLAlchemy, PostgreSQL, Alembic.
- Authentication uses an HTTP-only session cookie plus a CSRF token for browser mutations.
- Balances are derived from expense splits and completed manual settlements.

## Local setup

Copy `Backend/.env.example` to `Backend/.env`, start PostgreSQL, then run:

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

Use `docker compose up -d postgres redis` for local dependencies. Run `pytest` in `Backend`, and `npm run lint && npm run build` in `Frontend`.

## Deployment

Deploy `Backend` to Render with `uvicorn raw.main:app --host 0.0.0.0 --port $PORT` and run `alembic upgrade head` as a release/pre-deploy command before starting the service. Deploy `Frontend` to Vercel with `npm run build` and set `VITE_API_BASE_URL` to the API URL. Set `FRONTEND_URL` and `ALLOWED_ORIGINS` to the exact Vercel origin and enable `SECURE_COOKIES=true`, `COOKIE_SAMESITE=none` in production. Do not copy local placeholder secrets into production; generate a new `SECRET_KEY` and use the Render database/Redis URLs.

## Known limitations

Manual settlements are the only supported payment flow. Password reset and OTP verification remain unavailable until an email provider is configured. Local receipt storage is suitable for development; production should use a private object store with signed access URLs.
