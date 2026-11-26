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

The [Harness 0.2.2-rc.1 compatibility record](verification/compatibility-2026-11-07.md) identifies the tested versions and scope of the published-dependency and Web checks. The [October 18 integration notes](verification/2026-10-18-harness-integration-pitfalls.md) describe failures observed during earlier integration work.

## Harness 0.2.3-alpha.2 dependencies

Run the Web check against a built alpha.2 source checkout. The locked npm and CI test graph uses Harness `0.2.2-rc.1`. A clean npm install of the published alpha.2 graph fails because Harness tools requires Cordis `~4.2.0-alpha.1` and permission-rules 0.8.8's Cordis peer range excludes that prerelease. See the [alpha.2 verification record](verification/2026-11-26-harness-alpha2-admission.md) for the tested package combinations.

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

Each flow sends three messages to the selected model. It saves a prefix for a marker-only Node program, repeats the prefix without clicking, and rejects a different probe. The script checks matching `approval/asked`, `approval/decided`, `tool/result`, and `turn/end` events in the session log. Check the report for zero approval-card appearances on the automatic repeat. Inspect the screenshots under `.tmp/browser/` and `.tmp/browser-path/`, including the yellow frame around the executable-path warning and button at narrow width. Stop the isolated Web service after the checks.

`approval_test.sh` and `save_test.sh` are exploratory helpers. Use `verify_flow.py` to establish automatic approval, and reserve the helpers' `--prune` option for disposable rules files.
