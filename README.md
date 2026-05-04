# Cit-E Cycling

A full stack cycling competition management system, built as a final-year
Full Stack Development project.

## Tech stack

- **Frontend:** HTML5, CSS3, Bootstrap 5 (CDN), EJS templates
- **Backend:** Node.js + Express
- **Database:** MySQL 8
- **Auth:** Session-based (express-session) with bcrypt-hashed passwords

## Features

| Feature                         | Where                       |
|--------------------------------|----------------------------|
| Public homepage                 | `/`                         |
| Register interest in events     | `/register`                 |
| Admin login (`admin` / `password123`) | `/login`              |
| Admin dashboard                 | `/dashboard`                |
| Edit participant scores (distance + power only) | `/edit/:id` |
| Delete participants (with confirmation) | `/delete`           |
| Search participants by name     | `/search?name=...`          |
| Search clubs (members + totals + averages) | `/search?club=...` |
| Logout                          | `/logout`                   |

## Setup

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Create the database**
   ```bash
   mysql -u root -p < database.sql
   ```

3. **Configure environment**
   ```bash
   cp .env.example .env
   # edit DB_USER / DB_PASSWORD if needed
   ```

4. **Run the server**
   ```bash
   npm start
   ```
   Visit <http://localhost:3000>.

   Default admin credentials: **admin / password123**
   (the server auto-fixes the password hash on first boot, so this always works).

## Validation

- **Frontend:** HTML5 `required`, `pattern`, `type="email"`, plus a small
  JavaScript check on submit.
- **Backend:** Every POST route re-validates input (length, regex for email
  and phone, numeric/non-negative checks for scores) before touching the DB.

## Security basics

- Passwords are bcrypt-hashed (never stored in plain text).
- All SQL uses **parameterised queries** to prevent SQL injection.
- Admin routes are protected by a `requireLogin` middleware.
- Sessions use `httpOnly` cookies with a 1-hour expiry.
- Delete requests require both a JS `confirm()` prompt **and** a server-side
  `confirm=yes` flag - so accidental GET requests can't wipe data.

## Folder structure

```
cit-e-cycling/
├── server.js              # Express app + all routes
├── database.sql           # Schema + sample data
├── package.json
├── .env.example
├── public/
│   └── css/styles.css     # Custom styles on top of Bootstrap
└── views/
    ├── partials/          # Shared header/footer
    ├── index.ejs          # Homepage
    ├── register.ejs       # Register interest form
    ├── login.ejs          # Admin login
    ├── dashboard.ejs      # Admin dashboard
    ├── edit.ejs           # Edit participant scores
    ├── delete.ejs         # Delete participants (with confirm)
    ├── search.ejs         # Participant + club search
    └── 404.ejs
```

> The brief asked for `index.html`, `register.html` etc. I used EJS templates
> with the same names so the backend can inject dynamic data (errors,
> session state, search results). Each `.ejs` file maps 1:1 to the page
> listed in the brief.

---

## Reflection

### How the system works

The application is a small Express server that renders EJS templates and
talks to a MySQL database via the `mysql2/promise` driver. Public visitors
can register interest in an upcoming event - that data is stored in the
`interest` table. Administrators sign in (their credentials sit in the
`user` table, hashed with bcrypt) and land on a dashboard that lists every
participant, their club and their current scores. From there the admin can
edit a participant's `distance_travelled` and `power_output`, delete a
participant after confirming the action, or run searches by participant
name or by club. The club search aggregates totals and averages directly
in SQL using `SUM()` and `AVG()`, which keeps the Node code simple.

### Challenges faced

The trickiest part was getting the validation layered correctly. I started
with only client-side checks and quickly realised that anyone could bypass
them with a curl request, so I added matching server-side validation for
every POST route. Sessions were also new to me - I had to make sure the
`requireLogin` middleware was applied to every admin route without
accidentally locking out the public pages. Finally, the bcrypt hash inside
`database.sql` was a pain because copy-pasting it sometimes corrupted the
string, so I added a small startup routine that resets the admin password
hash if it doesn't verify - that way `admin / password123` always works
out of the box.

### What I learned

- How to structure a small full-stack Node project (routes, views, static
  files, partials).
- The importance of **parameterised queries** - I used them everywhere to
  avoid SQL injection.
- How session-based auth differs from token-based auth, and why
  `httpOnly` cookies matter.
- How to do meaningful validation on both sides of the request, and why
  you can't rely on the browser alone.
- How to use SQL aggregate functions (`SUM`, `AVG`, `COUNT`) to push work
  down into the database instead of looping in JavaScript.
