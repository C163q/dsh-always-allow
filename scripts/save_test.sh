#!/usr/bin/env bash
# Exercise saving, automatic approval, rejection and revocation.
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
exec python3 "$here/verify_flow.py" "$@"
