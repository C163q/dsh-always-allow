# Harness 0.2.3-alpha.2 Web admission verification

The plugin was tested from a working tree based on `791070a`, with Harness `dsh-v0.2.3-alpha.2` at `4b399c39a6`. The Web tests used Linux, Node 26.13.1, Playwright, Chromium, and a separate Harness home and workspace for each permission-rules version.

## Web route regression

Before the change, an authenticated request reached both plugin routes and received HTTP 503 because Connection no longer exposed `requestRejection()`. The owner-Peer regression reproduced the same status before the adapter was implemented.

After the change, WebServer authenticates requests and passes the admitted Peer to the route. Both routes require a live owner. The regression covers missing, non-owner, and disposed Peers and withdrawal during body parsing or before an atomic save. Refused requests leave both the rules file and the host ledger unwritten. The previous Harness line retains the legacy Connection check.

With both permission-rules 0.7.21 and 0.8.8, direct network probes returned 401 for anonymous requests and 403 for an authenticated request from the wrong origin. Owner requests reached the plugin's live-approval lookup.

## Browser approval flows

The ordinary command prefix and the literal executable-path prefix passed with each permission-rules version. Each flow used the selected model and a Node program that only printed a marker.

| Step | Observed result |
| --- | --- |
| Save from the pending approval card | `allowed-once`, successful `AA_SAFE_FIRST` tool output, and turn end |
| Repeat the same prefix | `allowed-once`, successful `AA_SAFE_REPEAT` output, turn end, and zero approval-card appearances |
| Reject a different prefix | `rejected`, tool error with no sentinel output, and turn end |

The approval IDs in the durable asked and decided events matched. The path warning and button shared a solid 2 px yellow frame on the 620 px layout. The ordinary-prefix probe used a deliberately long absolute script argument, and the button text clipped at the left edge when the prefix exceeded the card width. Both isolated listeners shut down after the tests.

The local reports and screenshots are under `.tmp/alpha23-fixed-1795698420069070812/` and `.tmp/alpha23-fixed-1795698506231505232/`.

## Package and regression checks

The 57 tests passed with the clean published Harness rc.1 lockfile and with a separate rc.1 graph using permission-rules 0.8.8. Syntax and dependency checks passed. The two Web tests used the actual alpha.2 source Host with the corresponding installed permission-rules package.

A complete alpha.2 npm install with permission-rules 0.8.8 remains blocked by its published Cordis peer range. This run did not cover Windows or `pwsh`.
