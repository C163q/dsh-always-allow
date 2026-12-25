# Troubleshooting

## No permanent-approval button

If the card reports an untrusted project, check [project rule trust](../README.md#install-and-configure). For permission-rules 0.9 and later, verify that the resolved rule file is under a trusted root, including after following directory symlinks. Check the bundle row id when upgrading. The 0.10.6 bundle uses `perrylink-permission-rules`.

Check that both plugins are installed and enabled in the same profile. dshmarket keeps its own disabled list in `$DSH_HOME/profiles/web/.dsh-market/state.json`; an enabled YAML row does not override that list. In a profile previously affected by proxy rewriting, explicitly disable permission-rules' `network.enabled` and `network.injectEnv` before enabling it.

The `/always-allow` route refuses requests when Connection admission is missing, permission-rules is absent or in dry-run mode, or the two rule paths differ. On Harness `0.2.3-alpha.2`, proposing or saving a prefix also requires an authenticated owner Peer. For a 401 or 403, verify that you opened the login URL for the same host and port as the page and have owner access. A 503 means a required service or configuration is unavailable. Save errors display their reason in the card.

Only a pending approval that can be linked to a live, tracked shell call can offer a prefix. Check `toolNames` if the approval comes from a different shell tool. The card explains compound commands and missing required subcommands. An excluded executable, a quoted executable word, or a leading environment assignment can leave just the one-time approval and rejection controls. See [prefix examples](../README.md#prefixes).

## Saving works but a later escalation asks again

- Enable `autoApproveEscalation: true`; its default is false.
- Save while the actual target is `danger-full-access`. Saving an ordinary pre-execute approval does not grant host access.
- Legacy `argv` allow entries have no host authorization. Click again on a current escalation to create an explicit grant.
- Inspect earlier rules: a first-match deny/ask still prevents automatic approval. A preceding ordinary allow requires a separate matching explicit grant and host-ledger record.
- Keep the workspace, tool, and rule-file path the same. A grant for bash does not grant pwsh access.
- Ensure DSH_HOME and its authorization ledger are outside the workspace and OS temporary writable roots. A missing or corrupt ledger never authorizes anything.
- Current rule bytes and compile configuration are checked on each escalation; malformed edits and live pattern-mode changes can require human approval even if the engine's ordinary cache retains an old rule.

If a save reports that its approval or file changed, retry from the current card. The plugin refuses stale writes instead of overwriting newer policy.

## Verify the real Web flow

Follow the [isolated Web verification procedure](development.md#verify-in-web) to check the initial save, the automatic repeat, and the rejection of a different prefix.
