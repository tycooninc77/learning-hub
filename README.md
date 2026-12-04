# Family Learning Hub

The static entry points are `/`, `/studio/`, `/closet/`, and `/parent/`. Deploy the contents of this directory from the root of a dedicated public GitHub Pages repository. The public Firebase web configuration is used for email/password sign-in and the existing default Firestore database. No analytics, billing upgrade, account creation, or rule migration is required for these features.

## Data

- Student Studio activity results are written to `students/{uid}/activities` with the existing append-only schema. Word of the Day records add a `responses` map containing the word, dictionary definition, and student interpretation; older four-field records remain valid. Unsent results queue in the signed-in student's browser and are retried after reconnection, reload, or a manual retry. The latest 100 shared results appear in Studio and the Parent Dashboard.
- Assignments use `students/{uid}/assignments`. The parent can create, edit, and remove assignments. Enter the existing student's Authentication UID in the parent dashboard at runtime. Keep account IDs, login details and backups out of the repository.
- Studio drafts, medal streaks, closet photos and saved outfits use account-scoped browser storage. To move existing local work, export from the old pilot and import from the new app after signing in. The uploaded originals can only export where they support backups. The apps do not automatically upload free text, photos, old backups or existing local work.
- Approved GATE formats and reusable assignment prompts are in `GATE.md`.

## Publish and verify

1. In the dedicated public repository, choose **Settings → Pages → Deploy from a branch → main → /(root)**. Wait for Pages to report its live HTTPS URL.
2. Open the hub and both student shortcuts while signed out. Both student pages and the dashboard should ask for sign-in.
3. Sign in as the student, finish a drill with synthetic test content, and confirm its result appears in Shared progress. Open Studio in a second browser and verify it appears there as well.
4. Try the dashboard with the student account and verify access is denied. Sign in with the parent account on a separate browser, enter the student UID, verify the drill result, then add and edit a test assignment. Verify the assignment appears on both student sessions, and remove it.
5. Use the two student device shortcuts to check touchscreen operation and verify that the actual devices receive the shared activity and assignments.

On iPad, open each student page in Safari, then choose **Share → Add to Home Screen → Add**. On Chromebook, open each page in Chrome, then look under **More → Cast, save, and share** for **Create shortcut** or the available install option.

The publishing source is the root of the main branch.

## Enrichment activities

Learning Studio includes Math Detective, Thinking Lab, and Five Thinking Questions. The hub and both student apps have separate launcher icons.

Language Arts includes fifth-grade parts-of-speech reference cards and short sentence practice.

Thinking Lab includes Heritage Research, an eight-week sequence of inquiry and teach-back activities with a Mansa Musa spotlight in Week 2.
