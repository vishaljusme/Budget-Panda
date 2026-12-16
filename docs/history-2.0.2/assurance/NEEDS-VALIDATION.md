# Direct Supabase edits may leave prior expense details in request logs

An owner editing a one-time expense sent prior fields as URL filters. The local observation recorded field names only. Hosted logging and disclosure were outside the fixture. The client matches the previous record in the URL to detect concurrent edits. A service retaining full query strings could preserve earlier amounts and notes.

### Source trace

1. `src/Workspace.jsx#L365` An entry save supplies both the edited and previous rows. A one-time edit skips scheduling.
2. `src/Workspace.jsx#L410` For an existing record outside the ledger service, the client builds a direct records update.
3. `src/data.js#L163` The record projection retains the date, kind, category, type, amount, notes and member ID.
4. `src/Workspace.jsx#L359` The helper adds equality or null filters for previous values and handles a false sharing flag separately.
5. `src/Workspace.jsx#L417` The update selects the ID and sends the prior-record filters in its URL.

### Evidence

- `src/Workspace.jsx#L407` The ledger service takes a separate path.
- `src/Workspace.jsx#L417` The old row goes to matched. A synthetic owner edit recorded amount, notes and member_id among its query keys. The observation excluded values and real service logs.
- `src/Workspace.jsx#L419` An empty result triggers the concurrent-change error.

### Remaining fact

It is unknown whether the deployed gateway, Supabase logs or log exports retain the unredacted query values.

### Locally verified

Compare the names in the synthetic owner capture with the projected fields to establish the request shape. The replacement client sent both the edit and delete through POST with no query fields. The SQL routine preserves row policies and checks the original values under a lock.

### Deployment owner

The operator should review redaction, access and retention for the records route, including exports. If needed, use one synthetic staging expense with a unique note and check the corresponding stored event for retention. Record only the redaction outcome. Keep request bodies out of logs as well.
