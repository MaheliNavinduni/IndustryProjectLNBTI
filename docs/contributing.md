# Working together with Git

## Rules

1. Nobody pushes directly to `main`. Every change goes through a branch and a pull request.
2. One branch is one topic. One commit is one step that can be explained in a sentence.
3. Another member reads the pull request and approves it before it is merged.
4. Never commit `.env`, passwords, uploaded files or `node_modules`. The `.gitignore` file already blocks them.
5. Stay in your own module folder. If you need a change in a shared file, tell the group first.

## Names

| What | Pattern | Example |
|---|---|---|
| Branch for a new feature | `feature/<module>-<topic>` | `feature/sales-orders` |
| Branch for a correction | `fix/<module>-<topic>` | `fix/customer-cart-total` |
| Commit message | `type(area): what it does` | `feat(sales): show uploaded payment slips` |

Types: `feat` new feature, `fix` correction, `docs` guide, `test` test, `chore` setup, `style` appearance.

## Where files belong

| Path | Owner |
|---|---|
| `backend/src/modules/<module>`, `frontend/src/modules/<module>` | the owner of that module |
| `backend/src/core`, `backend/src/middleware`, `frontend/src/app`, `frontend/src/components` | shared, agree first |
| `backend/prisma/schema.prisma` | shared, agree first |

A module is found automatically: the API loads every folder in `src/modules` that has an `index.js`, and the website loads every `routes.jsx`. Nobody edits a common route list, so two members rarely change the same file.

## Daily work

1. Update your copy of `main`.

```
git switch main
```

```
git pull
```

2. Create your branch.

```
git switch -c feature/sales-orders
```

3. Change the files, test them, then save one step. Name the files, so nothing extra slips in.

```
git status
```

```
git add backend/src/modules/sales/services/order.service.js
```

```
git commit -m "feat(sales): cancel and return orders"
```

4. Send the branch to GitHub.

```
git push -u origin feature/sales-orders
```

5. On GitHub, press **Compare and pull request**. Write what changed, how you tested it and `Closes #12` with the number of the issue. Ask another member to review it.
6. After it is merged, go back to step 1.

## Before you open a pull request

- [ ] The API starts and `npm test` passes
- [ ] `npm run lint` and `npm run build` pass in `frontend`
- [ ] I tried the page as the right role, and as a role that must not see it
- [ ] I looked at the page on a phone width (360 px)
- [ ] No passwords or personal data are in the changes

## Changing the database

1. Agree on the change in the group.
2. Edit `backend/prisma/schema.prisma`.
3. Run `npm run db:migrate` and give the change a short name.
4. Commit `schema.prisma` and the new folder in `prisma/migrations` together.
5. The other members run `npm run db:deploy` after they pull.

## Two people changed the same line

Git reports a **merge conflict** and marks the place with `<<<<<<<` and `>>>>>>>`. Open the file, talk to the other member, keep the correct text, delete the marks, run the tests, then `git add` the file and `git commit`.
