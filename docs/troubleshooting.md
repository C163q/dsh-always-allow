# Troubleshooting

## The Always allow button is missing

1. Check that the current Web profile enables both the plugin and `autoApproveEscalation`. If you use dshmarket, check its disabled list. See [Install and configure](../README.md#install-and-configure).
2. Check what the card is asking you to approve. Only local shell requests for `danger-full-access` can offer **Always allow**. Ordinary tool approvals, remote calls and calls that received `ask` from another policy plugin are ineligible.
3. Check the [prefix requirements](../README.md#prefixes). The card explains compound commands and missing subcommands. For excluded executables and unsupported shell syntax, it shows only the one-time approval and rejection controls.
4. In your browser's network inspector, check the requests to `/always-allow/propose` and `/always-allow/save`. For HTTP 401 or 403, verify that you used the login URL for the same host and port and signed in as the owner. HTTP 503 means the authentication service is unavailable.

A call cannot save a grant after it finishes, is cancelled or falls outside the `maxTracked` limit. Overlapping calls with the same session ID and call ID also cannot save grants.

## Saving a grant fails

Check that the Web service can write to `$DSH_HOME/always-allow/`. Verify that the directory is outside the workspace and system temporary directories, including after resolving symlinks. The plugin refuses to overwrite a corrupt [grant file](rules-format.md).

If you see `EEXIST`, wait for other writers to finish. A crash can leave a stale `grants-v2.json.lock` file. Before removing it, stop all Web services and management commands using that directory and confirm that no writer is active. **Remove only the stale lock. Keep `grants-v2.json` intact.**

## A saved prefix still prompts for approval

[List the grants](../README.md#revoke) using the same `DSH_HOME` as the Web service. Compare the workspace path, tool name and full prefix with the current request. If you upgraded from 0.3.x, [approve each prefix again](../README.md#upgrading-from-03x).

Other policy plugins can still reject a call or require confirmation before the tool starts. Use the [isolated Web verification procedure](development.md#verify-in-web) to distinguish an ordinary tool approval from a sandbox escalation request.
