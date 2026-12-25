# Development

Use this guide to check changes to the plugin and exercise the approval flow in DeepSeek Harness Web. The [file responsibilities](../README.md#file-responsibilities) identify the host and browser entry points, and [AGENTS.md](../AGENTS.md#required-security-invariants) defines the security requirements for both.

## Run the checks

Use Node.js 24.9 or newer. Start with a clean checkout and install the published dependencies pinned in [package-lock.json](../package-lock.json).

```sh
npm ci
npm ls --all
npm run check
npm test
```

[CI](../.github/workflows/ci.yml) runs these commands on Node 24.9.0 and the latest Node 24 release. The integration tests use the published Harness tool and approval pipeline, Cordis, and permission-rules. A source checkout of Harness is needed for the Web workflow below.

## Dependency compatibility

The [package manifest](../package.json) defines the supported ranges. Choose a permission-rules release whose Harness, Cordis, Schemastery, and Node.js requirements match the profile. Use the same Cordis version throughout the Host.

| Harness | Permission-rules version to start with |
| --- | --- |
| 0.1.x or 0.2.0–0.2.1 | Use 0.7.x and check its peers for your Harness release. For example, 0.7.0 accepts 0.1.5-rc.3 and 0.7.15 accepts 0.2.1-rc.5. |
| 0.2.2-rc.1 through rc.5 | Use 0.7.21 with Cordis 4.1.0, or use 0.8.9 on a Node.js version it supports. |
| 0.2.3-alpha.1 | Use 0.8.8 or 0.8.9 with Cordis 4.1.0. |
| 0.2.3-alpha.2 through alpha.4 | Use 0.8.9 with Cordis 4.2.0-alpha.3 and Schemastery 3.20.0-alpha.3. |
| 0.3.x | Verified local Bash approvals on 0.3.0-rc.2 with [permission-rules commit `9f1bf78`](https://github.com/PerryLink/dsh-permission-rules/commit/9f1bf7805d223af9f8192b323ca62161b7912072), Cordis 4.2.0 and Schemastery 3.20.0. For strict npm installs, choose a build whose DSH peers also accept the target version. |
| 0.4.x | Verified local Bash approvals on 0.4.0-alpha.1 with permission-rules 0.10.6, Cordis 4.2.2-alpha.3, Schemastery 3.20.2-alpha.3 and Node.js 24.24.0. |

Harness 0.4.0-alpha.1 and permission-rules 0.10.6 share the Node.js range `>=24.22.3 <25`. Both plugins pass the Harness version check. The 0.10.6 npm peers for Cordis and Schemastery exclude the two prereleases in the table, so strict npm installation with the pinned Host packages fails with `ERESOLVE`. The Web check used the published rule plugin with the source Host's shared packages. For a strict install, select a rule plugin build whose peers include those prereleases.

Harness 0.3.0-rc.2 checks `engines.dsh` with prereleases included. npm checks peer dependencies separately. The permission-rules commit above accepts Harness 0.3.x in `engines.dsh`, but its `@deepseek-ai/dsh-*` peer ranges still exclude 0.3.x. A source-linked Web profile can therefore work while npm reports `ERESOLVE` when installing the same versions together.

Harness 0.2.3-alpha.2 and alpha.3 allow newer prereleases of the same Cordis and Schemastery patch versions. A source build pinned to Cordis 4.2.0-alpha.1 or alpha.2 falls outside permission-rules 0.8.9's peer range. Permission-rules 0.8.8 excludes the entire Cordis 4.2.0 prerelease series. Harness from 0.2.3-alpha.2 and permission-rules 0.8.9 require Node.js 24.22.3 or later in the 24.x series, or 26.13.1 or later.

The published permission-rules releases through 0.8.9 exclude Harness 0.1.3 prereleases and the Cordis 4.0.6 prereleases used by Harness 0.2.2-alpha.2 and alpha.3. These upstream peer restrictions still apply to npm installs.

The integration points that determine compatibility are the composer approval slot, the tool and approval waterfalls, HTTP admission, and the permission-rules compiler and runtime service. The Host supports both the older Connection request check and WebServer's admitted owner Peer. The newer session store and tool registry change how an integration test sets up a Host. The plugin continues to listen to the same waterfalls for local shell approvals.

## Verify in Web

1. Prepare a built Harness source checkout, Python with Playwright, system Chromium, and `zstd` for compressed v4 session logs. Set `PLAYWRIGHT_CHROMIUM` if the script needs a specific browser binary.
2. Prepare an isolated `DSH_HOME` outside the test workspace and OS temporary roots. Configure the test Web profile [as described in README](../README.md#install-and-configure), with both plugins enabled and `autoApproveEscalation: true`. Select a test workspace and model. Make sure the rules file starts with a valid document such as `rules: []` and has no earlier entries that would match the test commands.
3. Run the commands below from this plugin checkout. Set `DSH_PROFILE` if your Web profile uses a name other than `web`. In the browser, dismiss any first-run notice and use Simplified Chinese for the test, which locates the Send button by its Chinese label.

```sh
export DSH_HARNESS=/absolute/path/to/deepseek-harness
export DSH_HOME=/absolute/path/to/isolated-test-home
python3 scripts/boot.py \
  --patch "$DSH_HARNESS/apps/web/tests/pin-browse-picker.overlay.yml"
python3 scripts/verify_flow.py
python3 scripts/verify_flow.py --executable-path --out .tmp/browser-path
```

Each flow sends three messages to the selected model. It saves a prefix for a marker-only Node program, repeats the prefix without clicking, and rejects a different probe. The script checks matching `approval/asked`, `approval/decided`, `tool/result`, and `turn/end` events in the session log. Check the report for zero approval-card appearances on the automatic repeat. Inspect the screenshots under `.tmp/browser/` and `.tmp/browser-path/`, including the yellow frame around the executable-path warning and button at narrow width.

With permission-rules 0.9 or newer, also test a relative rules file in a workspace outside `trustedProjectRoots` under `restrict-only`. Confirm the card explains the trust restriction, offers only one-time approval and rejection, and leaves the rule file and ledger unchanged after rejection. Stop the isolated Web service after the checks.

`approval_test.sh` and `save_test.sh` are exploratory helpers. Use `verify_flow.py` to establish automatic approval, and reserve the helpers' `--prune` option for disposable rules files.
