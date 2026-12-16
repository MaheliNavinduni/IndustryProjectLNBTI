# VINT Wine Web Application

Online shop and staff system for VINT Wine, a small wine business in Avissawella, Sri Lanka. Customers order wines and glasses online. Staff manage orders, payments, stock, reports and sales predictions in one place.

This is a third-year group project (LNBTI). Online payment uses **VINT Pay, a sandbox that only pretends to take payments**. It never asks for card details and no real money moves.

## Team and modules

| Member | ID | Module | Guide |
|---|---|---|---|
| P. G. M. Navinduni | LS04-233024 | Customer | [customer.md](docs/modules/customer.md) |
| W. A. Rashandi Tharushika | LS04-233046 | Sales / Order Staff | [sales.md](docs/modules/sales.md) |
| K. A. Samindi Tharinsa | LS04-233016 | Inventory Manager | [inventory.md](docs/modules/inventory.md) |
| I. D. Movindi Disalma | LS04-233018 | Business Manager | [business.md](docs/modules/business.md) |
| Yasali Edirimanna | LS04-233057 | System Administrator | [admin.md](docs/modules/admin.md) |

## What is inside

| Folder | Contents | Main tools |
|---|---|---|
| `frontend/` | Shop and staff dashboards | React, Vite, React Router, Tailwind CSS, Recharts |
| `backend/` | REST API | Node.js, Express, Prisma, PostgreSQL, JWT, bcrypt, PDFKit |
| `ml-service/` | Sales prediction | Python, FastAPI, scikit-learn |
| `docs/` | Guides, API reference, test cases, sample files | |

## Start in five steps

You need Node.js 20.19 or newer, PostgreSQL 16 or newer, and Python 3.11 or newer (only for predictions). [docs/setup.md](docs/setup.md) explains every step and the common problems.

1. Create an empty database called `vint_wine` in pgAdmin.
2. In the `backend` folder, run `npm install` and then `npm run setup`. Open the new `.env` file and write your PostgreSQL password in `DATABASE_URL`.
3. In the `backend` folder, run `npm run db:deploy`, then `npm run db:seed`, then `npm run dev`.
4. In a second terminal, in the `frontend` folder, run `npm install` and then `npm run dev`.
5. Open http://localhost:5173

The seed creates one sample account for each role. The emails are in [docs/setup.md](docs/setup.md#sample-accounts) and the password is `SEED_ACCOUNT_PASSWORD` in `backend/.env`.

## Guides

- [Setup](docs/setup.md) and [how to work together with Git](docs/contributing.md)
- [Architecture](docs/architecture.md) and [database diagram](docs/database.md)
- [API rules](docs/api.md) and the [Postman collection](docs/postman/vint-wine.postman_collection.json)
- [Payments and the VINT Pay sandbox](docs/payments.md)
- [Historical sales, OCR and prediction](docs/sales-prediction.md)
- [Deployment](docs/deployment.md) and [backup and recovery](docs/backup-and-recovery.md)
- [Test cases](docs/test-cases/README.md) and [progress against the proposal](docs/progress.md)

## Information still needed from VINT Wine

The system works without these, but they must be real before customers use it:

- bank account details for transfers (clearly marked placeholders now)
- delivery charge of every district (LKR 400 is only a starting value)
- counted opening stock (40 of each wine and 60 of each glass are samples)
- a WhatsApp number and phone number for the contact page
- past sales records, so predictions use real data
