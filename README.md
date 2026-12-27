# oGX QA Hub

A website for the oGX team of AIESEC in BINUS. Upload an exchange document once and it is renamed, filed in Google Drive and linked in the tracker sheet. It also prepares the ECB audits.

**Taking over? You don't need to code.** Sign in, open **Guide & handover** in the menu and follow the checklist. This file is for whoever looks after the technical side.

## How it fits together

| Piece | What it is for | Who must have access |
|---|---|---|
| Google Sheets | The trackers and ECB audit sheets. The app reads and writes them. | Everyone on the team (the Team page does this) |
| Google Drive main folder | All documents, plus `_qa-hub-settings.json` (settings and team list). **Never delete that file.** | Everyone on the team |
| Google Cloud project | "Continue with Google" | The person responsible |
| Vercel | Runs the website | The person responsible |
| GitHub | The code. Vercel publishes the `main` branch. | The person responsible |

Calendar reminders are saved in `_qa-hub-reminders.json` in the same main folder. RE dates are read from the **Timeline** row of the Preparation tab.

There is no database.

## Team and roles

| | Member | Admin | Owner |
|---|---|---|---|
| Upload documents, fill audits | yes | yes | yes |
| Change Setup, share and lock audits, tick the handover list | | yes | yes |
| Add and remove members | | yes | yes |
| Choose admins, hand over ownership | | | yes |

- The first person to press **Team → Become the owner** starts the list. From then on only listed people get in.
- Adding someone also shares the Drive folders and sheets from Setup. Removing someone takes that away.
- Whoever **owns the main Drive folder** in Google always gets in as owner, so the team can't lock itself out. Transfer the folder when that person leaves.
- The app acts with each person's own Google account. Anyone with edit access to the main folder could also change files there directly, including the settings file. So only give Drive access to people you trust.

## Counting rules

- **Blank columns**: columns still called "EP Name" are skipped.
- **EPs on break** (`[BREAK APD]` or `[BREAK RE]` before the name) don't count on the Overview.
- **EP counts on the Overview**: Active = documents not complete. Finished = the RE end date (Timeline row) has passed but documents are missing; still counted in Active. Without a date, the Status row decides. Complete = every document is in.
- **In audits**, Break APD needs documents up to approval. Break RE also needs realization documents. Finish documents are never needed. Gaps are fine.
- **Two accounts**: a person with a break account and an active account is treated as two EPs with separate files. Sheets are matched by EP ID and approval date first, then break tag, then name.
- Documents the auditor marked **N/A** are not counted.
- **Audit window** is the calendar quarter chosen in Setup. A phase dated inside it is due, later means "Next Quarter", earlier means done before.
- Optional documents and documents with several files are edited in **Setup → Document rules**.

New uploads go to `<EP folder>/QA Hub/…`. Audit copies go to `Audit/<audit name>/<product>/<EP>/…`. Existing files are never moved, except that replacing an uploaded file puts the old one in `_Archive`.

## Technical setup (only for a fresh install)

1. **Google Cloud**: enable the Drive API and Sheets API. Create an OAuth client (Web application) with the redirect URIs `https://YOUR-SITE/api/auth/callback/google` and `http://localhost:3000/api/auth/callback/google`. On the Branding page fill in the app name, support email, home page (the site address) and privacy policy (`https://YOUR-SITE/privacy`), without a logo. Then press **Publish app** on the Audience page. While it is in testing, Google only lets in listed test users and signs them out every 7 days.
2. **Vercel**: import the GitHub repository and add the variables from `.env.example`. `NEXTAUTH_URL` must be exactly the site address. Redeploy after changing a variable.
3. Sign in, open **Team** and become the owner, then fill in **Setup**.

`/api/health` shows what the site can see, without secrets.

## For developers

```bash
npm install
npm run demo   # made-up data, no Google needed: http://localhost:3000
npm test       # counting rules and access rules
npm run build
```

| Change | File |
|---|---|
| Which tracker item also fills the Preparation tab | `src/lib/catalog.ts` |
| Suggested files per audit requirement | `src/lib/audit-map.ts` |
| Break rules and audit phases | `src/lib/audit.ts` |
| RE dates, reminders, matching a login to an EP manager | `src/lib/calendar.ts`, `src/lib/reminders.ts` |
| Matching people between sheets | `src/lib/accounts.ts` |
| Who gets in, roles, Drive sharing | `src/lib/access.ts`, `src/lib/team.ts` |
| Colours for light and dark mode | `src/app/globals.css` |
| Guide and handover text | `src/app/help/page.tsx`, `src/components/Handover.tsx` |
