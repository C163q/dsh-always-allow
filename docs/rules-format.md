# Host grant file

Since version 0.4.0, the plugin stores explicit approvals for local commands to run outside the sandbox in `$DSH_HOME/always-allow/grants-v2.json`. Only a live Web approval can create a grant. The [list and revoke commands](../README.md#revoke) use the same file.

```json
{
  "version": 2,
  "grants": [
    {
      "id": "56d325e1-b459-4cf1-88fb-e3b2830d83ff",
      "workspace": "/example/project",
      "tool": "bash",
      "prefix": ["git", "status"],
      "permission": "danger-full-access"
    }
  ]
}
```

## Grant scope

- `id` identifies the grant for revocation. The host assigns the ID and derives the scope from the pending call. The browser cannot choose either.
- `workspace` is the absolute path of the session's workspace. Sessions at the same path share grants. Changing branches, checking out another commit or replacing the directory contents does not revoke grants. Review them before reusing a workspace path.
- `tool` and `permission` must match the request exactly. A grant for `bash` does not apply to `pwsh`.
- `prefix` contains the command word and, when required, one literal subcommand. For each request, the plugin runs the [prefix checks](../README.md#prefixes) on the entire command and compares the resulting words exactly. It does not interpret wildcards or regular expressions.

## Reading and updating grants

The plugin reads the file again before each automatic approval. If the file is missing, corrupt, incompatible or in an unsafe location, the request follows the normal approval flow. The same applies after revocation. The plugin ignores older grant files and workspace rules.

Writers acquire an exclusive lock, write a temporary file in the same directory and atomically replace the grant file. Before committing a new grant, the plugin checks that the tool call and approval are still active and that the request is still authorized.

**Protect the entire `DSH_HOME` directory.** A process with write access can change the grants. Keep the directory outside workspaces, temporary directories and any mounts the model can write to.
