/** Shell tools eligible for explicit Host grants. */
export const DEFAULT_TOOL_NAMES = ['bash', 'pwsh']

/** Largest accepted request body: two short strings plus JSON framing. */
export const MAX_BODY_BYTES = 4096

/** How many pending approvals are remembered for the browser half. */
export const DEFAULT_MAX_TRACKED = 128

// A saved prefix can grant full host access. Opt in explicitly per profile.
export const DEFAULT_AUTO_APPROVE_ESCALATION = false

/**
 * @typedef {object} Config
 * @property {string[]} [toolNames]  Shell Tool names carrying a `command` argument.
 * @property {number} [maxTracked]   Pending approvals remembered at once.
 * @property {boolean} [autoApproveEscalation] Enable new explicit host-access prefix grants.
 */

/**
 * Resolved config: every field present, in the vocabulary the plugin uses.
 * @typedef {object} ResolvedConfig
 * @property {string[]} toolNames
 * @property {number} maxTracked
 * @property {number} maxBodyBytes
 * @property {boolean} autoApproveEscalation
 */

/**
 * Validate and default a raw user config.
 *
 * Written as plain JS on purpose: the values are simple enough that a schema
 * alone would only restate them, and a malformed value must fail loudly here
 * so a hand-built mount behaves like a Loader-validated one.
 * @param {Config | undefined} config - raw config from the Loader or a test.
 * @returns {ResolvedConfig}
 */
export function resolveConfig(config) {
  const raw = config ?? {}

  const toolNames = raw.toolNames ?? DEFAULT_TOOL_NAMES
  if (!Array.isArray(toolNames) || toolNames.length === 0
    || toolNames.some((entry) => typeof entry !== 'string' || entry.trim() === '')) {
    throw new Error('always-allow: toolNames must be a non-empty list of Tool names')
  }

  const maxTracked = raw.maxTracked ?? DEFAULT_MAX_TRACKED
  if (!Number.isInteger(maxTracked) || maxTracked < 1) {
    throw new Error('always-allow: maxTracked must be a positive integer')
  }

  const autoApproveEscalation = raw.autoApproveEscalation ?? DEFAULT_AUTO_APPROVE_ESCALATION
  if (typeof autoApproveEscalation !== 'boolean') {
    throw new Error('always-allow: autoApproveEscalation must be true or false')
  }

  return {
    toolNames: [...toolNames],
    maxTracked,
    maxBodyBytes: MAX_BODY_BYTES,
    autoApproveEscalation,
  }
}
