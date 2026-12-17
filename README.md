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

Use `docker compose up -d postgres redis` for local dependencies. Run `pytest` in `Backend`, and `npm run lint && npm run build` in `Frontend`.

## Deployment

Deploy `Backend` to Render with `uvicorn raw.main:app --host 0.0.0.0 --port $PORT` and run `alembic upgrade head` before release. Deploy `Frontend` to Vercel with `npm run build` and set `VITE_API_BASE_URL` to the API URL. Set `ALLOWED_ORIGINS` to the exact frontend origin and enable `SECURE_COOKIES` in production. For cross-origin Vercel/Render cookies, also set `COOKIE_SAMESITE=none`; local HTTP must use `SECURE_COOKIES=false` and `COOKIE_SAMESITE=lax`.

## Known limitations

Manual settlements are the only supported payment flow. Password reset and OTP verification remain unavailable until an email provider is configured. Local receipt storage is suitable for development; production should use a private object store with signed access URLs.
