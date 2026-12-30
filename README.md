# MCP Store

MCP Store is a local full-stack application: a React/Vite frontend, an Express API backend, and a persistent SQLite database.

## Run locally

Install dependencies and start the full application:

```sh
npm install
npm run dev
```

Open `http://localhost:3000`. If port 3000 is already in use, start on port 4000 instead:

```sh
npm run server
```

Open `http://localhost:4000`. The `server` command starts the same full-stack Express/Vite application, including its API and frontend.

## Backend and database

- `server.ts` starts Express, mounts Vite for the frontend, and defines the `/api/*` backend routes.
- `server/database.ts` initializes SQLite tables and persists user profiles, MCP server records, install state, and hashed session tokens.
- `src/components/BackendAdmin.tsx` displays authenticated backend and database status in the app's **Backend** tab.
- The default SQLite file is `data/mcp-store.sqlite`. It is created automatically and excluded from Git. Set `MCP_STORE_DB_PATH` to use another local file.

Useful endpoints:

| Endpoint | Purpose |
| --- | --- |
| `GET /api/health` | API and database health |
| `GET /api/servers` | MCP registry and persisted install state |
| `POST /api/auth/login` | Sign in and create a persisted session |
| `GET /api/admin/overview` | Authenticated API, database, user, and registry overview |
| `POST /api/install` / `POST /api/uninstall` | Persist server installation state |

After signing in, use the **Backend** tab to inspect the API status, SQLite file, account list, and server registry. The overview API requires a valid sign-in token.

## Validation

```sh
npm run lint
npm run build
```

The SQLite setup is intended for local development and review. Vercel's separate `api/` serverless handlers do not share this local SQLite file; hosted deployments need a persistent managed database.
