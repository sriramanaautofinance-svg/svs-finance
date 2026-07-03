# Self-Hosting Guide — SVS Finance (100% Free)

This guide walks you through deploying your app to production for **₹0/month**, forever.

**Total time:** ~45 minutes on first attempt.
**Cost:** ₹0/month (all free tiers).
**Result:** A live backend on the internet + an Android APK you can install on any phone.

---

## Architecture you'll set up

```
┌───────────────────────┐        ┌─────────────────────┐        ┌───────────────────┐
│  Android APK (phone)  │ ─HTTPS ▶ Render.com (FastAPI)  ─────▶ │  MongoDB Atlas    │
│   (built via EAS)     │        │   free web service    │        │   free 512MB DB   │
└───────────────────────┘        └─────────────────────┘        └───────────────────┘
```

---

## Prerequisites

Create these free accounts (no credit card needed for any):

| Service      | URL                          | What for                          |
|--------------|------------------------------|-----------------------------------|
| GitHub       | https://github.com/join       | Store your code                   |
| MongoDB Atlas| https://cloud.mongodb.com    | Free database                     |
| Render       | https://render.com           | Free backend hosting              |
| Expo         | https://expo.dev             | Free EAS Build (30 APKs/month)    |

---

## Step 1 — Push your code to GitHub

1. In the Emergent chat, click the **"Save to GitHub"** button (top right of the interface).
2. Follow the prompts to authorize GitHub and create/select a repo. Give it a name like `svs-finance`.
3. Emergent will push your `/app` folder to that repo.

*(You can also do this by hand: `git init`, `git remote add origin ...`, `git push`. But the button is easier.)*

---

## Step 2 — Set up MongoDB Atlas (free 512 MB database)

1. Go to https://cloud.mongodb.com and sign up.
2. Click **"Build a Database"** → choose the **M0 Free** shared cluster → pick a region close to you (e.g., Mumbai) → **Create**.
3. **Database Access** (left sidebar) → **Add New Database User**:
   - Username: `svs_admin` (pick your own)
   - Password: click **Autogenerate** and **copy it somewhere safe**
   - Role: **Read and write to any database** → **Add User**
4. **Network Access** (left sidebar) → **Add IP Address** → **Allow Access from Anywhere** (`0.0.0.0/0`) → **Confirm**.
   *(This is fine because Mongo requires the username+password anyway.)*
5. **Database** (left sidebar) → **Connect** on your cluster → **Drivers** → **Python** → copy the connection string. It looks like:
   ```
   mongodb+srv://svs_admin:<password>@cluster0.abcde.mongodb.net/?retryWrites=true&w=majority
   ```
6. Replace `<password>` in the URI with the actual password you copied in step 3. **Save this whole string** — you'll need it in Step 3.

---

## Step 3 — Deploy the backend to Render (free)

Your repo already contains a `render.yaml` blueprint at the root that describes the service.

1. Go to https://render.com and sign up with GitHub.
2. Click **New +** → **Blueprint**.
3. Connect the `svs-finance` GitHub repo. Render will read `render.yaml` and show one service: `svs-finance-api`.
4. Click **Apply**. Render will start building.
5. It will pause and ask you to fill in the one secret env var — **MONGO_URL** — paste the connection string from Step 2 above. Click **Save changes**.
6. Wait ~5 minutes for the first build. When status turns **Live**, click the service and copy the URL. It looks like:
   ```
   https://svs-finance-api.onrender.com
   ```
7. Test in a browser: `https://svs-finance-api.onrender.com/api/` — you should see `{"message":"SVS Finance API"}`.

### ⚠️ Free tier caveat
Render's free tier **sleeps after 15 minutes of inactivity**. The first request after a sleep takes ~30 seconds to wake up (subsequent requests are fast). For a personal lending register this is fine. If you want no-sleep, you can either:
- Ping the service every 10 min with https://uptimerobot.com (free), OR
- Upgrade Render to the $7/mo starter plan.

---

## Step 4 — Point the mobile app at your backend

1. In your local clone of the repo, open `frontend/.env` (create it by copying `frontend/.env.example`).
2. Set:
   ```
   EXPO_PUBLIC_BACKEND_URL=https://svs-finance-api.onrender.com
   ```
   (No trailing slash, no `/api` — the app appends `/api` itself.)
3. Also edit `frontend/eas.json` — replace the same URL in both `preview.env` and `production.env` blocks so it's baked into every APK you build.

---

## Step 5 — Build an Android APK with EAS (free)

1. Install Node.js 20+ and the EAS CLI on your computer:
   ```bash
   npm install -g eas-cli
   ```
2. From the `frontend/` folder:
   ```bash
   cd frontend
   yarn install
   eas login          # log in with your Expo account
   eas build:configure  # only needed once; will confirm eas.json
   eas build -p android --profile preview
   ```
3. EAS will upload your project, build in the cloud (~15 min for the first build), and print a URL where you can download the `.apk` file.
4. Transfer the APK to your phone (WhatsApp yourself, Google Drive, USB — anything).
5. On your phone, tap the APK. Android may warn about "installing from unknown sources" — allow it. Install.
6. Open **SVS Finance** on your phone. First screen is **"Create your owner account"**. Set your username + password. Done — the app is live on your phone.

### First-run tip
Because your Render backend may be sleeping, the first login might take 20-30 seconds. Every subsequent operation is fast.

---

## Step 6 — Everyday use

- App icon opens the login screen (or setup on first launch).
- Data lives in your MongoDB Atlas cluster in the cloud — safe across phone resets.
- Use **Settings → Export backup (.json)** every week or two to save a local copy just in case.
- If you rotate your phone or install on another one, just log in with the same username/password — everything syncs.

---

## What if I want iOS too?

iOS requires an Apple Developer account (**$99/year**, unavoidable — this is Apple's rule, not Expo's). Once you have one:
```bash
eas build -p ios --profile preview
```
And follow prompts to link your Apple credentials. EAS will produce an `.ipa` you can install via TestFlight.

Everything else stays the same.

---

## Troubleshooting

**Login says "Network error" on the phone.**
→ Your `EXPO_PUBLIC_BACKEND_URL` in `frontend/.env` (or `eas.json`) is wrong. Rebuild the APK.

**"Invalid username or password" but you're sure it's right.**
→ You might be using an owner account that lives in a *different* Mongo database. Check that the `MONGO_URL` on Render points to the same Atlas cluster you're expecting.

**Render build fails with `ModuleNotFoundError`.**
→ Confirm the file `backend/requirements.txt` was committed to GitHub.

**MongoDB "Authentication failed".**
→ You forgot to replace `<password>` in the Atlas connection string with the real password. Passwords with special characters must be URL-encoded (`@` → `%40`, `#` → `%23`).

**EAS says "no eas.json found".**
→ Run `eas build:configure` in the `frontend/` folder — it will detect the existing `eas.json` and finish setup.

---

## Cost summary

| Component               | Cost          |
|-------------------------|---------------|
| GitHub                  | Free forever  |
| MongoDB Atlas M0        | Free forever (512 MB) |
| Render Free web service | Free forever (with 15-min sleep) |
| EAS Build (Android)     | Free (30 builds/mo) |
| Apple Dev Account (iOS) | $99/year (optional) |
| **Total (Android only)**| **₹0/month** |

That's it — you now own the full stack, forever, for free. 🎉
