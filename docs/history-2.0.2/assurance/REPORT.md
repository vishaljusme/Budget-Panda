# Application review and release decision

**13 December 2026 · Budget-Panda 2.0.1 to 2.0.2 · Standard review**

The portable release is ready for staging. Production approval is pending the applicable deployment checks. Prior ZIP revision 20 has SHA-256 `417e9bcbf9135a700fb2b179a93d5225ccc086e66e93dd69634ce2def6311909`. All baseline line numbers refer to that snapshot.

Source and local tests covered the portable React site, data handling, optional Supabase schema, administrator setup, hosting configuration, Android launcher, tests and release files. Application execution used isolated, disposable environments with loopback networking only. No production identity, ledger, device or infrastructure was changed.

Previous reports informed the review. There was no compatible prior coverage ledger. No prior confirmation was carried forward. Guest revocation, deployment configuration, provisioning messages and cache controls were reassessed. No fixed work budget was specified.

## Confirmed security issue in the baseline

| Severity | Boundary | Observed result | Disposition |
| --- | --- | --- | --- |
| Low | Active member browser tab | The member’s previously opened editor remained visible after removal and a focus event. | Corrected and retested on 2.0.2. |

The owner removed the synthetic member with the editor open. The old tab showed its own previously loaded expense and heading after focus. The analysis found no continuing read or write access. The issue required an open authorized tab, concurrent removal and no intervening refresh. See [evidence and retest](FINDINGS-DETAIL.md).

## Needs validation

| Issue | Trace in 2.0.1 | Remaining evidence |
| --- | --- | --- |
| Retention of prior record fields | src/Workspace.jsx 365, 410, 359 and 417, with src/data.js 163 | Only query field names were recorded locally. The operator must check gateway and export redaction and retention. |

The replacement POST operation avoids financial query filters. Logging of previous requests remains unknown. See [handling and owner checks](NEEDS-VALIDATION.md).

## Workflow repairs and safeguards

An authenticated recovery session could previously load data while the password form was visible. The revised UI keeps that form across reload and delays the workspace until completion. The observation did not demonstrate any gain of privilege. Member reports identify their scope. The UI pauses reconciliation when organizer data cannot be loaded. Former members keep a distinct historical subtotal. Old CSVs cannot recreate active linked shares that have moved to another month. Linux activation checks that required assets exist and match the staged files.

Positive controls include row policies, qualified database routines, restricted grants, operation quotas, atomic CSV imports, a restricted build environment and isolated guest sessions. Local storage remains readable to anyone using the same browser profile. Use a dedicated profile and protect exported files.

## Coverage and limitations

The 24 baseline areas comprise 19 reviewed areas, three areas referred for individual decisions and two operational areas blocked. All three decisions received independent confirmation. The final scope review found no further material gaps within the agreed profile. No planned areas were deferred. Runtime review of the optional private Worker and hosted controls remains blocked by the absence of that service, project access and provider delivery evidence. Physical Android, live email, real load and internet-facing tests were outside this local review. No compliance or external audit opinion is provided.
