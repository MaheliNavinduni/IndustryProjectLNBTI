# Deployment

**Status: these steps were prepared from the providers' documentation and have not been carried out yet.** The production build and the production mode of the API were tested on a local computer. Update this page when you deploy.

## Which plan suits which purpose

| Purpose | Suitable |
|---|---|
| Presentation and marking | A laptop with the local setup. Everything works, also without internet |
| Online demonstration | The free plans below, with the limits in the next table |
| Real customers of VINT Wine | Not the free plans. Uploaded slips would be lost, and a licensed payment provider is needed |

Limits of the free plans (checked in December 2026, they can change):

| Limit | Effect on this project |
|---|---|
| Render stops a free service after 15 minutes without visitors | The first page afterwards can take a minute |
| Render's free disk is emptied at every restart | **Uploaded images, payment slips and scans disappear.** The product images of the seed stay, because they belong to the website |
| Render blocks the email ports 25, 465 and 587 on free services | Gmail SMTP does not work there. Use a provider that offers another port, such as 2525 |
| Render's own free database is deleted after 30 days | This guide uses Neon for the database instead |
| Vercel's free Hobby plan is for personal, non-commercial use | Fine for a student demonstration. Read the current terms before the business uses it |

Sources: [Render free services](https://render.com/docs/free), [Neon plans](https://neon.com/docs/introduction/plans), [Vercel rewrites](https://vercel.com/docs/rewrites).

## Parts

```mermaid
flowchart LR
  visitor[Visitor] --> vercel["Vercel<br>website"]
  vercel -- "/api and /uploads" --> render["Render<br>API"]
  render --> neon[("Neon<br>PostgreSQL")]
  render --> ml["Render<br>prediction service"]
```

Vercel passes `/api` on to Render, so the browser sees only one address. That keeps the session cookie safe and working.

## 1. Database (Neon)

1. Sign up at neon.com and create a project. Choose a region near Sri Lanka, such as Singapore.
2. Copy the **direct** connection string (not "pooled"). It ends with `sslmode=require`.

## 2. API (Render)

Create a **Web Service** from the GitHub repository.

| Field | Value |
|---|---|
| Root directory | `backend` |
| Build command | `npm ci --include=dev && npm run db:deploy && node prisma/seed.js` |
| Start command | `npm start` |
| Health check path | `/api/health` |

Environment variables:

| Name | Value |
|---|---|
| `NODE_ENV` | `production` |
| `DATABASE_URL` | the Neon address |
| `CLIENT_URL` | the Vercel address, without `/` at the end. Add it after step 4 |
| `PROXY_HOPS` | `2`, see step 5 |
| `JWT_SECRET`, `ENCRYPTION_KEY`, `VINTPAY_WEBHOOK_SECRET` | three **new** random values, not those of your computer |
| `FIRST_ADMIN_EMAIL` | email of the first administrator |
| `SEED_ACCOUNT_PASSWORD` | a new password with 12 or more characters for that administrator |
| `ML_SERVICE_URL` | address of the prediction service |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | from the email provider |

To make one random value, run this on your computer:

```
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

In production, the seed creates no sample accounts. It creates only the administrator above. Sign in once, then create the staff accounts in the website and delete the two variables.

## 3. Prediction service (Render)

Create a second **Web Service**.

| Field | Value |
|---|---|
| Root directory | `ml-service` |
| Build command | `pip install -r requirements.txt` |
| Start command | `uvicorn app.main:app --host 0.0.0.0 --port $PORT` |
| Environment variable | `PYTHON_VERSION` = `3.12.3` |

## 4. Website (Vercel)

1. In `frontend/vercel.json`, replace `YOUR-API-NAME` (two places) with the name of your API on Render, and merge this change.
2. Import the repository in Vercel. Choose `frontend` as the root directory. Vercel recognises Vite by itself.
3. Copy the address of the website into `CLIENT_URL` on Render.

## 5. Check

- [ ] `https://<api>.onrender.com/api/health` answers `"status":"ok"`
- [ ] Registering, signing in and placing an order work
- [ ] A VINT Pay success and a failure return to the shop
- [ ] Opening `/staff/admin` as a customer is refused
- [ ] Refreshing a page such as `/shop` does not show "not found"
- [ ] **Login history** shows your own internet address. If everyone has the same address, increase `PROXY_HOPS` by 1. If it is too high, visitors can fake their address, so use the lowest number that works

## Later versions

Merging into `main` deploys again. The build command also applies new database migrations. Make a backup first. If a new version fails, open **Deploys** in Render and Vercel and choose the previous version.
