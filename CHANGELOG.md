# Changelog

## v0.4.0 - 2026-12-25

### Breaking changes

- Run independently of `dsh-permission-rules` and YAML. Only local `danger-full-access` approvals can create and use grants. Ordinary tool approvals stay with the Host and its other plugins.
- Save new grants in `$DSH_HOME/always-allow/grants-v2.json`. Leave old grant and YAML files untouched. Reapprove each prefix explicitly after upgrading.
- Ignore the old `rulesFile` option and remove the `./rules-file` export and YAML pruning scripts. Other policy plugins still control their own rules and reload behavior.

### Added

- List and revoke individual grants with `dsh-always-allow list` and `dsh-always-allow revoke <id>`.
- Support Harness 0.4.x and Cordis 4.2.2 prereleases. Exercise revocation in both Web approval flows.

## v0.3.2 - 2026-12-14

### Fixed

- Restore permanent approvals on Harness `0.2.3-alpha.2` and later. Check that the authenticated owner Peer is still active before saving. Older Hosts retain Connection admission.
- Wrap long prefixes inside the permanent approval button and stack ordinary approval actions on phone screens.

### Changed

- Extend the Harness engine range to 0.3.x, including 0.3.0 prereleases. Accept permission-rules 0.7.x and 0.8.x and additional Cordis 4.x releases. See [dependency compatibility](docs/development.md#dependency-compatibility) for version combinations and npm peer constraints.
- Shorten approval warnings in both languages. Hide hints for unsupported shell syntax and excluded commands while keeping the same restrictions and one-time approval options.

### Verification

- Test automatic repeats, unmatched rejection, deny precedence, the `never` policy, recorded approval outcomes, and unload cleanup through the published Harness pipeline. Run CI on Node 24.9.0 and the latest Node 24.
- Wait for the Web composer and sidebar transitions before interacting with the page. Check the full prefix and button bounds at desktop, narrow, and phone widths.

## v0.3.1 - 2026-10-18

- Fix clean-checkout CI by installing locked dependencies before tests, committing the npm lockfile, and aligning the test scope package with the resolved harness prerelease.

- Permit complete literal executable-path prefixes, including relative paths such as `bin/fff-timer-query`. Preserve basename-based exclusions and required subcommands.
- Wrap path permanent approval in a yellow risk panel explaining executable replacement, symlink redirection, execution directory, and later argument scope. Require path-risk acknowledgement before saving; existing host-grant checks remain in effect.
- Extend regression and Chromium checks for path matching, warning consent, visible warning styling, and narrow-screen layout.


## v0.3.0 - 2026-10-18

- Rebuild automatic escalation approval around live call identity, exact current arguments, the engine's first-match compiler/matcher, and a separate host authorization ledger.
- Legacy allow rules no longer imply host access; a new explicit click is required. New rules constrain raw command prefixes, word boundaries, and safe plain-command syntax instead of unordered argv tokens.
- Refuse missing admission, unavailable/dry-run rule engines, forged or misplaced grants, stale/withdrawn saves, and overlapping call ids. Fresh compilation prevents stale allows after file or compile-option changes.
- Preserve YAML comments and rule order through AST edits; safely serialize scalars and tools; validate before atomic commit. Disable conflicting controls during save and display the host-access scope.
- Add real-engine regression tests and a Chromium verification script that checks durable approval and tool completion events.


## v0.2.2 - 2026-10-18

### Fixed

- The "allow forever" button was missing from ORDINARY approvals while working
  on sandbox escalations. `permission-rules` answers `ask` by RETURNING, which
  in a waterfall skips every listener after it — and this plugin's command
  tracker was registered at normal priority, so it never recorded the call and
  `/propose` answered `unknown-call`. Escalations hid the bug: they are raised
  from inside the Tool body, after pre-execute completed, so the tracker had
  already run. The tracker now prepends.

## v0.2.1 - 2026-10-18

### Fixed

- The panel silently offered two buttons where other approvals offer three. A
  refused proposal (`compound`, `never`, `too-broad`, …) renders no
  "allow forever" button, but the `blocked.<code>` sentence explaining WHY was
  reachable only from the save handler — whose button is the one not rendered,
  so it could never appear. The card now states the reason under the command.

## v0.2.0 - 2026-10-18

### Added

- `autoApproveEscalation` (default `false`). When enabled, a sandbox-escalation
  approval is answered from a saved `allow` rule covering the command, instead
  of asking again. A rule says "this command may run"; an escalation asks "may
  this call leave the sandbox" — a strictly stronger grant — so this is opt-in
  and documented as such. Requires `dsh-permission-rules`, whose COMPILED rules
  are read through its `permissionRulesRuntime` Service: no second rule engine,
  no second YAML parser, and the engine's own file watching and caching apply.

### Fixed

- The `tools/pre-execute` listener returned `{kind:'allow'}` instead of calling
  `next()`. In a waterfall that makes the decision FINAL, so every listener
  after this plugin — `permission-rules` included — was vetoed and its `deny`
  and `ask` decisions never happened. Ordinary approvals were unreachable while
  this plugin was mounted.
- The integration test asserted the broken behaviour (`ask` in, `allow` out), so
  the suite stayed green. It now asserts that a downstream `ask` and `deny`
  survive.

## v0.1.1

### Fixed

- The browser half never loaded. It took over `conversation.composer` but
  declared `conversation.approval.detail` as a child slot, which the stock
  approval entry already owns, so registration threw and the whole half failed.
  The command is now read from the Chat snapshot the way the shipped
  `ApprovalCommand` detail renderer does, so no child slot is claimed.
- The panel threw while rendering an approval that carried a `displayReason`,
  because `resolveReason` was missing from the injected face. `renderSlot` was
  also called without the children declaration that provides it. Both replaced:
  `resolveReason` is injected, and the command comes from `useChat`.
- The host half was permanently pending: `inject` declared `connection`, which
  the composing tree does not always provide before this row. Only `webServer`
  is declared now; the trust check reads `connection` lazily per request.
- The approval panel is now reached at all: it registers in
  `conversation.composer` at priority 0 and elects only while an approval is
  pending, instead of rendering a banner in `conversation.input.dock` that no
  approval ever showed.

### Added

- `scripts/` live verification: `check_all.sh`, `probe.sh`, `boot.sh`,
  `approval_test.sh`, `save_test.sh`, `screenshot.sh`. These drive a real
  `dsh web` in Chromium, because every failure above was invisible to unit
  tests.

## v0.1.0

### Added

- Approval panel offering **"Always allow `<prefix>`"** for pending shell Tool
  approvals, with `zh`/`en` copy.
- Prefix derivation (`src/prefix.js`): one command word, plus exactly one
  literal subcommand when the command's meaning lives in its first argument.
  Refusals carry a stable code (`empty`, `unsafe`, `compound`, `too-broad`,
  `never`) so the panel can explain a missing button.
- Rule append (`src/rules-file.js`) into the workspace rule file
  `dsh-permission-rules` already reads, preserving existing rules and comments.
- `/always-allow` host route (`propose`, `save`) behind the Connection trust
  check, with a bounded map of pending approvals.
