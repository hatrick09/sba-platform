# School-Based Assessment Platform (multi-school)

A hosted platform where any school can register, admins can add teachers and
students (with photos and a school crest), teachers log in from their own
devices to enter scores for their assigned classes, and everyone can print
end-of-term report cards for KG1–JHS3.

This version uses **Supabase** (a free hosted service) for the login system,
database, and image storage, so your data is centrally stored and accessible
from any device — not just one browser.

---

## Part 1 — Create your Supabase project (~10 minutes)

1. Go to **https://supabase.com** and sign up for a free account.
2. Click **New project**. Give it a name (e.g. "sba-platform"), set a database
   password (save it somewhere safe), choose a region close to Ghana (e.g.
   Europe or a nearby region — whichever your Supabase plan offers), and
   click **Create new project**. Wait a minute or two for it to finish setting up.
3. In the left sidebar, go to **Authentication → Providers**, confirm
   **Email** is enabled.
4. Still in **Authentication**, go to **Settings** (or **Providers → Email**
   settings, depending on the dashboard version) and **turn off "Confirm
   email"**. This lets a new admin or teacher start using the app
   immediately after signing up, without needing to click a confirmation
   link first. (You can turn this back on later if you want extra
   security — you'd just need to also add a "check your email" step to the
   sign-up flow.)
5. In the left sidebar, go to **SQL Editor → New query**. Open the file
   `supabase/schema.sql` from this project, copy **all of it**, paste it into
   the editor, and click **Run**. This creates all the tables and security
   rules. If it runs without errors, you're done with this part — skip to
   step 6.

   If you see an error about `storage.objects` policies failing because the
   buckets don't exist yet: that's expected — continue to step 6, create the
   buckets first, then come back and re-run **just the bottom section** of
   `schema.sql` (everything from `-- Storage buckets:` to the end).

6. Go to **Storage** in the left sidebar and create two buckets:
   - `crests` — set it to **Public**
   - `learner-photos` — set it to **Public**

7. Go to **Project Settings → API**. You'll need two values from this page
   for Part 2:
   - **Project URL**
   - **anon / public** key (not the `service_role` key — never put that one
     in frontend code)

---

## Part 2 — Run the app on your computer

1. Make sure you have [Node.js](https://nodejs.org) 18+ installed.
2. Open this folder in VS Code, then open a terminal (Terminal → New
   Terminal).
3. Copy the environment file and fill in your Supabase values:

   ```bash
   cp .env.example .env
   ```

   Open `.env` and paste in your Project URL and anon key from Part 1, step 7.

4. Install dependencies and start the app:

   ```bash
   npm install
   npm run dev
   ```

5. Open the URL shown in the terminal. Click **Register a new school** to
   create your first admin account and try it out.

---

## Part 3 — Put it online so other schools can use it

Once it works locally, deploy it so it has a real web address:

1. Push this project to a GitHub repository (create one at github.com, then
   `git init`, `git add .`, `git commit -m "initial"`, and follow GitHub's
   instructions to push).
2. Go to **https://vercel.com** (or [netlify.com](https://netlify.com)) and
   sign up with your GitHub account.
3. Click **New Project**, pick your repository, and before deploying, add
   two **Environment Variables** in the project settings:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`

   (same values as your local `.env` file)
4. Click **Deploy**. In a minute or two you'll get a live URL like
   `https://your-app.vercel.app` — this is what you share with schools.

Every school that visits that link can register itself, get its own school
code, and add its own teachers, students, and data — completely separated
from other schools (enforced by the database security rules in
`schema.sql`).

---

## How the roles work

- **Admin** (whoever registers the school): manages school details, crest,
  subjects, grading scale, and teacher accounts/class assignments. Can also
  add students and enter scores for any class.
- **Teacher**: joins using the school's code, and only sees the classes an
  admin has assigned to them. They enter scores, attendance, and remarks for
  their own students, and print report cards for their classes.

An admin can temporarily disable a teacher's access at any time from the
**Teachers** tab, without deleting their account.

## Data & images

- All school, student, and score data lives in your Supabase database —
  accessible from any device, by any authorized teacher or admin at that
  school, in real time.
- School crests and learner photos are stored in Supabase Storage and shown
  on report cards automatically once uploaded.

## Costs

Supabase's free tier is generally enough for a good number of schools to
start on. If you outgrow it, Supabase has paid tiers you can upgrade to
without changing any of this code. Hosting on Vercel/Netlify is free for
this kind of app.

## Project structure

```
sba-platform/
├── supabase/schema.sql        # Paste into Supabase SQL Editor once
├── src/
│   ├── main.jsx                # Entry point
│   ├── App.jsx                 # Dashboard, all tabs, report card
│   ├── context/AuthContext.jsx # Tracks logged-in user/school
│   ├── components/AuthScreens.jsx  # Sign up / log in screens
│   └── lib/
│       ├── supabaseClient.js
│       ├── api.js              # All database/storage calls
│       ├── schoolCode.js
│       └── constants.js        # Classes, default subjects, grading
├── .env.example
└── package.json
```

## If something's not working

- **"Missing Supabase environment variables"** in the browser console — you
  haven't created `.env` yet, or the dev server needs restarting after you
  add it (`Ctrl+C`, then `npm run dev` again).
- **Sign-up seems to hang / nothing happens** — check that "Confirm email"
  is turned off in Supabase (Part 1, step 4), or check your inbox for a
  confirmation email if you left it on.
- **"row-level security policy" errors** — usually means `schema.sql`
  wasn't fully run, or ran with an error partway through. Re-open it in the
  SQL Editor and run it again from the top.
