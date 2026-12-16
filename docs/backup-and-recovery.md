# Backup and recovery

## What must be saved

| What | Where | In the automatic backup? |
|---|---|---|
| All data: accounts, products, orders, payments, records, predictions | PostgreSQL | Yes |
| Uploaded product images, payment slips and scanned pages | `backend/storage/products`, `slips`, `imports` | **No. Copy these folders yourself** |
| Settings and secrets | `backend/.env` | **No. Keep a copy in a safe place** |
| Code | GitHub | Not needed |

Without the same `ENCRYPTION_KEY` from `.env`, a payment gateway secret that was created in **Settings** cannot be read after a recovery. Create a new one there.

## Automatic backups

While the API is running, it makes a backup every day at 2:00 (Sri Lankan time). If the computer was off, the backup is made when the API starts. The last 14 daily backups are kept in `backend/storage/backups`.

A backup on the same computer does not help if the disk breaks or the computer is stolen. **Copy the newest file to another place every week**, for example a USB disk or a private cloud folder. Backups contain customer data, so never put them on GitHub or in a public folder.

## Make a backup now

As administrator, open **Backups** and press **Make a backup now**. Or in the `backend` folder:

```
npm run db:backup
```

## Restore a backup in the website

1. Tell the other users to stop working.
2. As administrator, open **Backups** and press **Restore** next to the file.
3. Type the name of the file to confirm.

The system first saves the present data as `vint-before-restore-…`. The restore runs as one transaction: if something fails, the database stays as it was. Everything entered after the chosen backup is lost, and you may need to sign in again.

## Restore on a new computer

1. Install the system with [setup.md](setup.md), but stop after `npm run setup`. Create an empty database `vint_wine`. Do not run the seed.
2. Put your saved `.env` into `backend`, and correct the password in `DATABASE_URL` if it is different.
3. Copy the saved `storage` folders into `backend/storage`.
4. Open a terminal in the `bin` folder of PostgreSQL (for example `C:\Program Files\PostgreSQL\18\bin`) and run this command with the real path of your file:

```
pg_restore --username=postgres --host=localhost --dbname=vint_wine --clean --if-exists --no-owner "C:\path\vint-daily-2026-12-10.dump"
```

5. In `backend`, run `npm run db:deploy` to add newer database changes, then `npm run dev`.

`pg_restore` must have the same or a newer version than the PostgreSQL that made the backup.

## Test the recovery

A backup that was never restored is only a hope. Once a month, restore the newest file into a separate database such as `vint_wine_check` and look at the last orders with pgAdmin.

## Hosted copy

A free Render server does not have `pg_dump`, so **Backups** shows an error there. Use the restore feature of the database provider, and make a file from your own computer:

```
pg_dump --format=custom --no-owner --file=vint-cloud.dump "PASTE_THE_DATABASE_ADDRESS_HERE"
```
