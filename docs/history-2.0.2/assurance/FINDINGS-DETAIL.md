# A removed member’s open expense editor remained visible on return to the tab

Baseline 2.0.1 · Low severity · High confidence · Resolved in the 2.0.2 staging candidate

A member opened their own expense before the owner removed the account. The editor and member overview heading remained visible after a simulated focus event. This was limited to data already in the tab.

The original load effect does not recheck membership on window focus. Owner removal elsewhere leaves the local user ID unchanged, so the selected entry and ready state remain mounted.

### Source trace

1. `src/Dashboard.jsx#L390` A signed-in member selects Edit for their own expense.
2. `src/Workspace.jsx#L538` The chosen row is stored in modal state.
3. `public/setup.sql#L848` Owner removal unlinks the member and marks the profile removed. The next statement deletes the authentication account.
4. `src/Workspace.jsx#L271` The same session, month and refresh counter leave the loaded family in memory. Focus does not retrigger readFamily.
5. `src/Workspace.jsx#L867` The ready state still renders EntryForm with the previously selected expense.

### Evidence

- `src/AccountRemoval.jsx#L20` The owner confirmation says removal ends family access.
- `src/data.js#L103` readFamily uses the signed-in user ID and returns null with no matching membership.
- `src/Workspace.jsx#L222` The client checks the profile before loading the ledger.
- `src/Workspace.jsx#L154` The workspace is keyed by identity and recovery state. The open tab retained its local identity.
- `src/Workspace.jsx#L846` The modal uses the local selection.
- `public/setup.sql#L114` Row-level security controls server reads. The observation establishes no continuing server access.
- `src/TripGuest.jsx#L149` The separate guest workspace already checks on focus and visibility changes.

### Conditions and synthetic exercise

- An ordinary Supabase member had signed in.
- The member had loaded the family and opened their own expense.
- The owner removed this member before a tab reload, sign-out or other membership refresh.
- The member returned to the tab.

1. Accept a test invitation in the local fixture and save a ₹50.40 expense named Member train ticket.
2. Open the member’s entry editor.
3. Have the test owner remove the fixture member through the account-removal routine.
4. Dispatch the window focus event and check the editor and heading after 600 milliseconds.

The editor was visible and the heading was My financial overview. No post-removal server read or write was demonstrated. The member could still see their own previously loaded editor and overview heading. No new information or server action was demonstrated.

### Correction

Recheck the profile on focus and visibility. On confirmed loss of access, clear the household and editor, invalidate pending loads and end the local session. Preserve drafts during temporary lookup failures. Regress with an open member editor and owner removal.

The new src/useFamilyMembership.js checks the signed-in profile on focus, on return to visibility and every minute while visible. A failed lookup leaves a draft intact. A confirmed removal unmounts the workspace and ends local access. Tests with two isolated browser profiles exercised the owner removal dialog, focus return, sign-out and reload. The result depends on a successful check and cannot erase data copied before removal.
