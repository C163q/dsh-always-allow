# Development and verification

Start with the [file responsibilities](../README.md#file-responsibilities), the [host grant format](rules-format.md) and the [security requirements](../AGENTS.md#required-security-invariants).

## Run the checks

Use Node.js 24.9 or later. From a clean checkout, install the locked dependencies and run the checks.

```sh
npm ci
npm ls --all
npm run check
npm test
npm pack --dry-run
```

[CI](../.github/workflows/ci.yml) checks the dependency tree, syntax and tests on Node.js 24.9.0 and the latest 24.x release. The integration tests use published Cordis and Harness packages to exercise tool execution, approval decisions, session events and plugin cleanup on unload.

## Dependency compatibility

[package.json](../package.json) lists the supported versions. At runtime, the host supplies Cordis and React. The plugin has no direct runtime dependencies and runs independently of `dsh-permission-rules`.

The lockfile pins a set of published Harness packages for the integration tests. When testing against newer Harness releases, check how the host initializes the session data service and tool registry. The test setup may need to change even when the plugin uses the same events.

## Approval flow

The plugin calls `next()` in `tools/pre-execute` and records the decision. Only a call that receives `allow` and reaches `tools/execute` can use a saved grant to answer `approval/request`. If the user had to approve the call before dispatch, that call cannot save or use a permanent grant. Harness execution guards and the `never` policy remain in effect.

Other policy plugins can run alongside this one. Use the decision Harness delivers for the current call. Do not infer it from another plugin's configuration, matcher, cache or audit events.

Version 0.4.0 ignores the old `rulesFile` option and removes the `./rules-file` package export. It leaves existing files untouched. See [Upgrading from 0.3.x](../README.md#upgrading-from-03x).

## Verify in Web

Use a built Harness checkout, Playwright for Python, Chromium and `zstd` for compressed session logs. Set `PLAYWRIGHT_CHROMIUM` to the browser executable if the script cannot locate it.

Create a disposable `DSH_HOME` outside the test workspace and system temporary directories. Follow the [installation instructions](../README.md#install-and-configure) to enable this plugin in the test profile without other policy plugins. Select a model and the test workspace. Set the interface language to Simplified Chinese so Playwright can find the controls by their labels.

Run the following commands from the plugin checkout. Set `DSH_PROFILE` if the test profile has a name other than `web`.

```sh
export DSH_HARNESS=/absolute/path/to/deepseek-harness
export DSH_HOME=/absolute/path/to/isolated-test-home
python3 scripts/boot.py \
  --patch "$DSH_HARNESS/apps/web/tests/pin-browse-picker.overlay.yml"
python3 scripts/verify_flow.py
python3 scripts/verify_flow.py --executable-path --out .tmp/browser-path
```

The first run invokes a marker-only program through Node.js. The second runs the executable path directly. Each run sends four messages and checks the following outcomes.

| Step | Expected result |
| --- | --- |
| Save the probe's prefix | The approval card appears. **Always allow** saves the grant and the program prints its first marker. |
| Repeat the prefix with a different argument | The program prints the second marker without an approval card. |
| Request a different prefix | The card appears and the script rejects the request. |
| Revoke the probe's grant and repeat the original prefix | The card appears again and the script rejects the request. |

The script revokes only the grant it created. It checks `approval/asked`, `approval/decided`, `tool/result` and `turn/end` in the session log. Inspect `report.json` and the screenshots in `.tmp/browser/` and `.tmp/browser-path/`. Confirm that `panelAppearances` is zero for the automatic repeat, the full prefix is visible at all three viewport widths, and the executable-path warning and button share a yellow frame.

Stop the isolated Web service when you finish.
