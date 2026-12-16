# Setup on your own computer

Follow the steps in order. Every command block is one command: type it, press Enter and wait until it finishes.

> **Windows PowerShell says "running scripts is disabled"?** Use the Command Prompt (`cmd`) instead. All commands work there.

## 1. Install the tools

| Tool | Version | Check it with |
|---|---|---|
| [Node.js](https://nodejs.org) | 20.19 or newer | `node --version` |
| [PostgreSQL](https://www.postgresql.org/download/) with pgAdmin | 16 or newer | open pgAdmin |
| [Python](https://www.python.org/downloads/) (for predictions) | 3.11 or newer | `python --version` |
| [Git](https://git-scm.com/downloads) | any recent | `git --version` |

Remember the password you choose for the PostgreSQL user `postgres`.

## 2. Create the database

1. Open pgAdmin and connect to your server.
2. Right-click **Databases**, then **Create**, then **Database**.
3. Type `vint_wine` as the name and press **Save**.
4. If you want to run the automated tests, create a second one called `vint_wine_test`.

## 3. Start the API (terminal 1)

Open a terminal in the `backend` folder.

```
npm install
```

```
npm run setup
```

This creates a file called `.env` with new random secrets. Open it and replace `YOUR_POSTGRES_PASSWORD` with your PostgreSQL password. If the password contains a symbol, write its code: `@` is `%40`, `#` is `%23`, `/` is `%2F`.

Also check `PG_BIN`. It must be the `bin` folder of your PostgreSQL version. Only backups need it.

```
npm run db:deploy
```

This creates all tables and prepares the database client. Run it again after every `git pull` that changed the `prisma` folder.

```
npm run db:seed
```

Optional: add invented orders, reviews and customers, so the dashboards have something to show. Never do this in a database with real data.

```
npm run db:seed:demo
```

```
npm run dev
```

You should see `VINT Wine API is running on http://localhost:5000`. Leave this terminal open.

## 4. Start the website (terminal 2)

Open a second terminal in the `frontend` folder.

```
npm install
```

```
npm run dev
```

Open http://localhost:5173

## 5. Start the prediction service (terminal 3, optional)

Everything except **Train and predict** works without it. Open a third terminal in the `ml-service` folder.

```
python -m venv .venv
```

```
.venv\Scripts\python -m pip install -r requirements-dev.txt
```

```
.venv\Scripts\python -m uvicorn app.main:app --port 8000
```

On macOS or Linux, write `.venv/bin/python` instead of `.venv\Scripts\python`.

## Sample accounts

The password of every sample account is `SEED_ACCOUNT_PASSWORD` in `backend/.env`.

| Role | Email | Opens |
|---|---|---|
| Customer | customer@vint.test | the shop |
| Sales / Order Staff | sales@vint.test | /staff/sales |
| Inventory Manager | inventory@vint.test | /staff/inventory |
| Business Manager | manager@vint.test | /staff/business |
| System Administrator | admin@vint.test | /staff/admin |

## Emails while developing

No email account is needed. Every email (order updates, password links, staff invitations) is saved as a page in `backend/storage/outbox`. Open the newest file in a browser to read it and click its link.

To send real emails, fill in the `SMTP_` lines in `.env`. For Gmail, turn on two-step verification in the Google account, create an **app password**, and use `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587`.

## Run the tests

Copy `.env.test.example` to `.env.test` in the `backend` folder and write your PostgreSQL password in it. The tests empty their database every time, so it must be `vint_wine_test` and never the normal one.

```
npm run test:db
```

```
npm test
```

In the `ml-service` folder:

```
.venv\Scripts\python -m pytest
```

In the `frontend` folder:

```
npm run lint
```

## Other useful commands (backend)

| Command | What it does |
|---|---|
| `npm run db:studio` | Opens a page where you can look at every table |
| `npm run db:migrate` | Creates a new migration after `schema.prisma` was changed |
| `npm run db:reset` | **Deletes all data** and creates empty tables. Run `db:seed` afterwards |
| `npm run db:backup` | Saves a backup in `storage/backups` |

## When something goes wrong

| Message | Reason and solution |
|---|---|
| `.env is not complete` | A value is missing. Run `npm run setup`, then open `.env` |
| `Cannot connect to PostgreSQL` | PostgreSQL is not running, or the password in `DATABASE_URL` is wrong. On Windows, open **Services** and start `postgresql-x64-…` |
| `P1003` or `database does not exist` | Create the database in pgAdmin (step 2) |
| `did not initialize yet. Please run "prisma generate"` | Run `npm run db:deploy` |
| `EPERM: operation not permitted` during `db:deploy` | The API is still running and keeps a file open. Stop it with Ctrl+C, then repeat the command |
| `EADDRINUSE` or `Port 5173 is already in use` | The program is already running in another terminal. Close that one first |
| The website opens but says the server could not be reached | The API in terminal 1 is not running |
| `The prediction service is not running` | Do step 5 |
| `pg_dump was not found` | Correct `PG_BIN` in `.env`, then restart the API |
