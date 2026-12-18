# Refound frontend

Refound is a University of Lahore campus lost and found portal. This Next.js app provides student sign in, profile setup, item discovery, search, reporting and a campus recovery assistant.

## Run locally

1. Start MongoDB and the API using the [project setup guide](../README.md).
2. From this folder, run `npm install` once and then `npm run dev`.
3. Open `http://localhost:3000`.

The frontend proxies `/api/*` and `/uploads/*` to `http://127.0.0.1:4000` by default. Set `REFOUND_API_ORIGIN` before running or building the app if the API listens elsewhere.

## Production checks

- `npm run build` creates an optimized production build.
- `npm run lint` checks the frontend source.
