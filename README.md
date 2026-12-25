# dsh-always-allow

Adds **Always allow** to DeepSeek Harness Web when a local shell command requests `danger-full-access`. For example, if you save `git status` while approving `git status --short`, the same tool can later run `git status --porcelain` outside the sandbox in that workspace without asking again. The grant does not cover `git diff`.

**Version 0.4.0 runs independently.** You can use it without installing `dsh-permission-rules` or trusting project rule files. Harness and any enabled policy plugins still handle ordinary tool approvals.

## Install and configure

From your Harness checkout, install the plugin into the Web profile.

```sh
pnpm dsh plugin --profile web add /absolute/path/to/dsh-always-allow
```

Add or update the following row in `$DSH_HOME/profiles/web/cordis.patch.yml`. `DSH_HOME` defaults to `~/.dsh`. A patch replaces the entire `config` for the matching row, so include every setting you want to keep.

```yaml
- id: always-allow
  config:
    toolNames: [bash, pwsh]
    maxTracked: 128
    autoApproveEscalation: true
  disabled: false
```

Start the Web UI with `pnpm dsh web`. On Harness versions with owner and guest access, sign in as the owner to save grants. If you use dshmarket, check that the plugin is enabled on its Plugins page.

| Option | Default | Behavior |
| --- | --- | --- |
| `autoApproveEscalation` | `false` | Enable **Always allow** and use saved grants. Turning it off preserves existing records. |
| `toolNames` | `[bash, pwsh]` | Shell tools eligible for grants. Each tool must supply a `command` string and the standard sandbox escalation arguments. |
| `maxTracked` | `128` | Maximum number of concurrent calls eligible for permanent approval. Once the limit is reached, the oldest call falls back to normal approval. |

## Upgrading from 0.3.x

1. Remove `rulesFile` from this plugin's configuration. Version 0.4.0 ignores it. Check that `autoApproveEscalation` is enabled.
2. **Choose Always allow again for each prefix you want to keep.** The plugin leaves `.dsh/rules.yaml` and `$DSH_HOME/always-allow/grants.json` untouched and never imports their contents. This prevents an upgrade from restoring grants you revoked by deleting YAML rules.
3. If you still use `dsh-permission-rules` for command or network policies, review its YAML separately. That plugin can still apply your existing rules. You do not need to configure `trustedProjectRoots` for `dsh-always-allow`.

## Permission boundaries

A saved grant applies only after Harness allows the tool to start and the tool requests local `danger-full-access`. A `deny` blocks execution. If a policy returns `ask`, choosing **Allow once** for that check still leaves the sandbox request subject to separate approval. Harness's `never` policy remains in effect.

The plugin uses Harness's decision for the current call. It does not recompile project YAML. Each policy plugin controls when edits to its rules take effect.

**Keep `DSH_HOME` outside every directory the model can write to.** The plugin checks the current workspace, system temporary directories and symlink targets. If you use multiple workspaces, custom executors or additional writable mounts, ensure that none can modify the host grant file. A process already running outside the sandbox may be able to modify host files.

## Prefixes

The button displays the full prefix followed by `*`. Long prefixes wrap across lines. The `*` indicates that later arguments may vary within the supported command syntax.

| Command | Offered prefix |
| --- | --- |
| `git status --short` | `git status` |
| `npm install pkg` | `npm install` |
| `ls -la` | `ls` |
| `bin/fff-timer-query --status` | `bin/fff-timer-query` with a yellow risk warning |
| `/usr/bin/git status -s` | `/usr/bin/git status` with a yellow risk warning |
| `git`, `git --version` | None. A literal subcommand is required. |
| `rm -rf build`, `bash script.sh` | None. These commands are excluded. |
| `git status; other`, multiline commands, redirects | None. Compound shell syntax is excluded. |
| `LANG=C git status`, `"git" status` | None. This syntax is unsupported. |

Executable paths must match their full literal spelling. `bin/probe`, `./bin/probe` and `/opt/bin/probe` require separate grants. The plugin checks exclusions and subcommand requirements against the executable's basename, ignoring case and common Windows executable suffixes.

**A grant does not pin executable contents.** Replacing a file, redirecting a symlink, changing the working directory or passing different arguments can change what runs. For example, `npm install` can run package scripts. Choose **Allow once** if the prefix would grant more access than you intend.

## Revoke

Grants are stored in `$DSH_HOME/always-allow/grants-v2.json`. From this plugin's checkout, use the same `DSH_HOME` as the Web service and list the grants.

```sh
node src/manage.js list
```

To revoke one grant, replace the example ID with its `id` from the list.

```sh
node src/manage.js revoke 56d325e1-b459-4cf1-88fb-e3b2830d83ff
```

If your installation puts the npm executable on your `PATH`, you can also use `dsh-always-allow list` and `dsh-always-allow revoke <id>`. Revocation takes effect on the next request. It does not stop commands already running. To pause all grants, set `autoApproveEscalation: false` and reload the plugin.

See [Grant file format](docs/rules-format.md) and [Troubleshooting](docs/troubleshooting.md) for details.

## File responsibilities

- `src/index.js` tracks live calls, registers Cordis listeners and checks Web request authorization.
- `src/config.js` validates settings and supplies defaults.
- `src/prefix.js` parses commands, restricts eligible prefixes and flags executable paths.
- `src/escalation.js` checks the live sandbox request and looks for a matching grant.
- `src/grants.js` validates, reads and atomically updates the host grant file.
- `src/endpoints.js` handles prefix proposals, one-time tokens and explicit consent for pending approvals.
- `src/manage.js` provides local commands to list and revoke grants.
- `src/client.js` renders the approval card using the platform's React instance through `window.__ModuleLoader__`.
- `test/` covers authorization, persistence and the Harness tool execution pipeline.
- `scripts/` provides isolated Web checks, screenshots and session event verification.

[Development and verification](docs/development.md) · [Apache-2.0](LICENSE)
