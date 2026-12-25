window.__ModuleLoader__.load({
  id: 'dsh-always-allow',
  factory: (require) => {
    const module = { exports: {} }
    const exports = module.exports
    Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' })

    // Only the platform seed modules are resolvable from a client bundle, so
    // React comes from the seed table and the panel is built with
    // createElement rather than JSX (nothing here is compiled).
    const React = require('react')
    const h = React.createElement

    /**
     * The sentence explaining why no "allow forever" button is offered.
     *
     * `blocked.<code>` copy existed but was reachable ONLY from the save
     * handler, whose button is exactly the one not rendered when a proposal is
     * refused — so the user was told nothing. A compound command silently
     * offered two buttons instead of three.
     * @param {{status: string, result?: {code?: string}}} proposal - panel state.
     * @param {(key: string) => string} t - dictionary lookup.
     * @returns {string | null} the hint, or null when there is nothing to say.
     */
    const blockedHintOf = (proposal, t) => {
      if (proposal?.status !== 'blocked') return null
      const key = `blocked.${String(proposal.result?.code ?? '')}`
      const localized = t(key)
      // A missing key comes back as the key itself; saying nothing beats
      // printing "blocked.undefined" at the user.
      return localized === key ? null : localized
    }

    const NS = 'always-allow'
    const APPROVAL_NS = 'approval'
    const name = 'dsh-always-allow'
    const inject = ['slots', 'locale']

    // Styles ship with the bundle: one owned <style data-plugin-css> tag, the
    // same marker the framework's own CSS injector writes, so the module
    // system can reclaim it on unload. Only theme tokens are used, never a
    // hard-coded palette.
    const CSS = `
.always-allow__root {
  display: flex; flex-direction: column; align-items: center;
  padding: 8px calc(var(--dsh-composer-side-clearance) + 16px) 12px;
}
.always-allow__card {
  overflow: hidden; width: 100%;
  max-width: var(--dsh-chat-content-width);
  border: 1px solid var(--dsw-alias-state-warn-secondary);
  border-radius: var(--dsw-radius-xl);
  background: var(--dsw-specific-input-major);
  box-shadow: var(--dsw-shadow-lv2);
}
.always-allow__strip {
  display: flex; align-items: center; gap: 8px;
  padding: 10px 16px;
  background: var(--dsw-alias-state-warn-tertiary);
  color: var(--dsw-alias-state-warn-primary);
  font-size: 13px; line-height: 18px;
}
.always-allow__strip-dot {
  width: 8px; height: 8px; flex: none;
  border-radius: 50%;
  background: var(--dsw-alias-state-warn-primary);
}
.always-allow__body {
  display: flex; flex-direction: column; gap: 6px;
  padding: 12px 16px 0; box-sizing: border-box;
}
.always-allow__headline {
  color: var(--dsw-alias-label-primary);
  font-size: 15px; font-weight: 500; line-height: 24px;
}
.always-allow__command {
  color: var(--dsw-alias-label-tertiary);
  font-family: var(--ds-font-family-code);
  font-size: 13px; line-height: 20px; word-break: break-all;
  white-space: pre-wrap; margin: 0; max-height: 160px; overflow-y: auto;
}
.always-allow__row {
  display: flex; justify-content: flex-end;
  align-items: center; gap: 8px; flex-wrap: wrap;
  padding: 14px 16px;
}
.always-allow__note {
  flex: 1 1 auto; min-width: 0;
  color: var(--dsw-alias-label-tertiary);
  font-size: 12px; line-height: 18px;
}
.always-allow__path-risk {
  display: flex; flex-direction: column; align-items: stretch; gap: 10px;
  flex: 1 1 100%; min-width: 0; box-sizing: border-box;
  padding: 12px; border-radius: var(--dsw-radius-xl);
  border: 2px solid var(--dsw-alias-state-warn-secondary);
  background: var(--dsw-alias-state-warn-tertiary);
  color: var(--dsw-alias-state-warn-primary);
}
.always-allow__path-risk-copy { font-size: 12px; line-height: 19px; }
.always-allow__path-risk-copy p { margin: 4px 0 0; }
.always-allow__path-risk .always-allow__btn { align-self: flex-end; }
.always-allow__actions {
  display: flex; align-items: center; gap: 8px; min-width: 0;
}
@media (max-width: 480px) {
  .always-allow__actions:has(.always-allow__btn--forever) {
    flex-direction: column; align-items: stretch; width: 100%;
  }
}
.always-allow__note--error { color: var(--dsw-alias-state-error-primary); }
.always-allow__btn {
  font: inherit; font-size: 13px; line-height: 18px; cursor: pointer;
  padding: 5px 14px; border-radius: var(--dsw-radius-xl);
  border: 1px solid var(--dsw-alias-border-l3);
  background: transparent;
  color: var(--dsw-alias-label-primary);
  white-space: nowrap;
}
.always-allow__btn--forever {
  box-sizing: border-box; max-width: 100%; min-width: 0;
  white-space: normal; overflow-wrap: anywhere;
}
.always-allow__btn:disabled { opacity: 0.6; cursor: default; }
.always-allow__btn:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); }
.always-allow__btn--reject:hover:not(:disabled) {
  background: var(--dsw-alias-interactive-bg-hover-danger);
  color: var(--dsw-alias-state-error-primary);
  border-color: transparent;
}
.always-allow__btn--primary {
  border-color: transparent;
  background: var(--dsw-alias-button-primary-bg, var(--dsw-alias-label-primary));
  color: var(--dsw-alias-button-primary-label, var(--dsw-alias-bg-layer-1));
}
`

    /** Install the owned stylesheet once per page. */
    function installStyles(id) {
      if (typeof document === 'undefined') return
      const tagId = `${id}/always-allow.css`
      if (document.querySelector(`style[data-plugin-css="${tagId}"]`) !== null) return
      const tag = document.createElement('style')
      tag.dataset.plugin = id
      tag.dataset.pluginCss = tagId
      tag.textContent = CSS
      document.head.appendChild(tag)
    }

    const zh = {
      'waiting': '等待审批',
      'detail.aria': '审批详情',
      'escalation': '工具 {toolName} 请求越权执行',
      'reject': '拒绝',
      'allowOnce': '允许一次',
      'allowForever': '永久放行',
      'pathRisk.title': '路径风险',
      'pathRisk.detail': '不校验文件内容；文件、符号链接、后续参数或执行目录变化后，仍可能放行。',
      'blocked.path-risk': '请先阅读可执行路径的授权风险提示',
      'hostGrant': '此工作区自动允许该命令前缀的沙盒外访问权限（复合命令排除）',
      'blocked.unknown-call': '这条审批已结束或无法安全关联到命令',
      'blocked.unavailable': '无法提供永久放行，请检查插件及依赖',
      'blocked.untrusted-project': '规则插件未信任此项目，无法永久放行',
      'saving': '正在保存…',
      'saved': '已永久放行',
      'failed': '保存失败',
      'blocked.compound': '复合命令不支持永久放行',
      'blocked.too-broad': '这条命令需要带上子命令才能安全放行',
      'blocked.empty': '这条调用没有可用的命令文本',
    }
    const en = {
      'waiting': 'Waiting for approval',
      'detail.aria': 'Approval details',
      'escalation': 'Tool {toolName} requests privileged execution',
      'reject': 'Reject',
      'allowOnce': 'Allow once',
      'allowForever': 'Always allow',
      'pathRisk.title': 'Path risks',
      'pathRisk.detail': 'File contents are not checked. File, symlink, argument, or working-directory changes may still be allowed.',
      'blocked.path-risk': 'Read the executable path risk warning before saving',
      'hostGrant': 'Automatically allow this command prefix outside the sandbox in this workspace (excluding compound commands).',
      'blocked.unknown-call': 'This approval ended or could not be safely linked to a command',
      'blocked.unavailable': 'Always allow is unavailable; check the plugins and dependencies',
      'blocked.untrusted-project': 'Permission rules does not trust this project for permanent approvals.',
      'saving': 'Saving…',
      'saved': 'Always allowed',
      'failed': 'Could not save',
      'blocked.compound': 'Compound commands cannot be permanently allowed',
      'blocked.too-broad': 'This command needs a subcommand to be allowed safely',
      'blocked.empty': 'This call has no command text to build a rule from',
    }

    /**
     * POST one `/always-allow/<endpoint>` request.
     *
     * Same-origin `fetch` carries the page's session cookie, and the host route
     * re-applies the Connection trust check, so this cannot be triggered by a
     * foreign page.
     */
    async function call(endpoint, payload) {
      const response = await fetch(`/always-allow/${endpoint}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload ?? {}),
      })
      const value = await response.json()
      if (!response.ok) throw new Error(value?.message ?? `HTTP ${response.status}`)
      return value
    }

    /**
     * Interpolate `{name}` placeholders.
     * @param text - template.
     * @param vars - substitution table.
     */
    function format(text, vars) {
      return String(text).replace(/\{(\w+)\}/g, (whole, key) => (key in vars ? String(vars[key]) : whole))
    }

    /**
     * Read the shell command of the Tool call correlated with an approval.
     *
     * This mirrors the shipped `ApprovalCommand` detail renderer: the command
     * is recovered from the Chat snapshot rather than from the approval request,
     * which carries only `toolName` and `callId`.
     * @param props - panel props, providing the Session-standard Chat hook.
     * @param callId - correlated Tool call id, when the asker supplied one.
     * @returns the command text, or undefined when no correlated call carries one.
     */
    function useApprovalCommand(props, callId) {
      const useChat = props.useChat
      if (typeof useChat !== 'function' || callId === undefined) return undefined
      return useChat((snapshot) => {
        for (const node of snapshot.nodes.values()) {
          if (node.kind !== 'tool-call') continue
          const root = node.data?.root
          if (root === undefined || root.callId !== callId || 'kind' in root) continue
          if (root.phase !== 'start' || typeof root.argsRaw !== 'string') continue
          try {
            const args = JSON.parse(root.argsRaw)
            if (typeof args.command === 'string') return args.command
          } catch {
            return undefined
          }
        }
        return undefined
      })
    }

    /**
     * The approval card with a third decision: always allow this command.
     *
     * It replaces the stock `conversation.composer` entry, so it reproduces that
     * card exactly and adds one button. The two stock decisions are answered
     * through the same `PendingApproval` handle the stock panel uses, so they
     * behave identically; the third first writes the rule, then answers
     * `allowed-once`, so the approval flow itself is unchanged.
     */
    function AlwaysAllowPanel(props) {
      const approval = props.matched
      const [answered, setAnswered] = React.useState(false)
      const [note, setNote] = React.useState(undefined)
      const [busy, setBusy] = React.useState(false)
      const waiting = React.useRef(false)
      const pathRiskId = React.useId()
      const activeKey = React.useRef(approval?.key)
      activeKey.current = approval?.key

      const callId = approval?.callId
      const sessionId = approval?.sessionId
      const [proposal, setProposal] = React.useState({ status: 'idle' })

      React.useEffect(() => {
        if (callId === undefined) {
          setProposal({ status: 'idle' })
          return undefined
        }
        let live = true
        setProposal({ status: 'loading' })
        void call('propose', { callId, sessionId }).then((value) => {
          if (live) setProposal(value?.ok === true ? { status: 'ready', proposal: value } : { status: 'blocked', result: value })
        }, () => {
          if (live) setProposal({ status: 'blocked', result: { code: 'unavailable' } })
        })
        return () => { live = false }
      }, [callId, sessionId, approval?.key])

      React.useEffect(() => {
        setAnswered(false)
        setNote(undefined)
        setBusy(false)
        waiting.current = false
      }, [approval?.key])

      if (approval === undefined) return null
      const t = props.t

      const answer = (outcome) => {
        if (waiting.current || !approval.answerable) return
        waiting.current = true
        setAnswered(true)
        void approval.answer(outcome).catch(() => {
          if (!approval.answerable) return
          waiting.current = false
          setAnswered(false)
        })
      }

      const allowForever = () => {
        if (waiting.current || busy || !approval.answerable || proposal.status !== 'ready') return
        waiting.current = true
        setBusy(true)
        setNote(undefined)
        const savingKey = approval.key
        void call('save', { callId, sessionId, approvalToken: proposal.proposal.approvalToken, allowHost: proposal.proposal.hostAccess === true, allowExecutablePath: proposal.proposal.executablePath === true }).then((value) => {
          if (activeKey.current !== savingKey) return
          if (value?.ok === true) {
            waiting.current = false
            answer('allowed-once')
            return
          }
          const code = String(value?.code ?? '')
          const key = `blocked.${code}`
          const localized = t(key)
          setNote({
            error: true,
            text: localized === key ? String(value?.message ?? t('failed')) : `${t('failed')}: ${localized}`,
          })
          setBusy(false)
          waiting.current = false
        }, (error) => {
          if (activeKey.current !== savingKey) return
          setNote({ error: true, text: `${t('failed')}: ${String(error?.message ?? error)}` })
          setBusy(false)
          waiting.current = false
        })
      }

      const reason = approval.displayReason === undefined
        ? approval.reason
        : props.resolveReason(approval.displayReason)
      const headline = reason ?? format(t('escalation'), { toolName: approval.toolName })
      // The command comes from the Chat snapshot, exactly as the shipped
      // `ApprovalCommand` detail renderer does. `renderSlot` is NOT used here:
      // the children-declaration that provides it belongs to the stock entry,
      // and a second declaration of that child slot throws.
      const snapshotCommand = useApprovalCommand(props, callId)
      const command = proposal.status === 'ready' ? proposal.proposal.commandLine : snapshotCommand
      const detail = typeof command === 'string' && command.length > 0
        ? h('div', { className: 'always-allow__command' }, command)
        : null

      const foreverLabel = proposal.status === 'ready'
        ? `${t('allowForever')} ${proposal.proposal.command}${proposal.proposal.args.length > 0 ? ` ${proposal.proposal.args.join(' ')}` : ''}*`
        : t('allowForever')

      // Why no "allow forever" button. Without this the card silently offers two
      // buttons where other approvals offer three, and the reason the user reads
      // in `blocked.<code>` was reachable ONLY from the save-failure path — that
      // is, never, because the button it belongs to is the one not rendered.
      const blockedHint = blockedHintOf(proposal, t)
      const pathApproval = proposal.status === 'ready' && proposal.proposal.executablePath === true
      const foreverButton = proposal.status === 'ready' || proposal.status === 'loading'
        ? h('button', {
          type: 'button',
          className: 'always-allow__btn always-allow__btn--forever',
          disabled: answered || busy || proposal.status !== 'ready',
          'aria-describedby': pathApproval ? pathRiskId : undefined,
          onClick: allowForever,
        }, busy ? t('saving') : foreverLabel)
        : null

      return h('div', { className: 'always-allow__root' },
        h('div', { className: 'always-allow__card', 'aria-busy': answered },
          h('div', { className: 'always-allow__strip' },
            h('span', { className: 'always-allow__strip-dot' }),
            t('waiting')),
          h('div', { className: 'always-allow__body', role: 'group', 'aria-label': t('detail.aria') },
            h('div', { className: 'always-allow__headline' }, headline),
            detail,
            proposal.status === 'ready' && proposal.proposal.hostAccess
              ? h('div', { className: 'always-allow__note' }, t('hostGrant'))
              : null,
            blockedHint === null
              ? null
              : h('div', { className: 'always-allow__note' }, blockedHint)),
          h('div', { className: 'always-allow__row' },
            note === undefined
              ? null
              : h('div', {
                className: `always-allow__note${note.error ? ' always-allow__note--error' : ''}`,
              }, note.text),
            pathApproval
              ? h('div', { className: 'always-allow__path-risk', role: 'group', 'aria-label': t('pathRisk.title') },
                h('div', { id: pathRiskId, className: 'always-allow__path-risk-copy' },
                  h('strong', null, t('pathRisk.title')),
                  h('p', null, t('pathRisk.detail'))),
                foreverButton)
              : null,
            h('div', { className: 'always-allow__actions' },
              h('button', {
                type: 'button',
                className: 'always-allow__btn always-allow__btn--reject',
                disabled: answered || busy,
                onClick: () => { answer('rejected') },
              }, t('reject')),
              pathApproval ? null : foreverButton,
              h('button', {
                type: 'button',
                className: 'always-allow__btn always-allow__btn--primary',
                disabled: answered || busy,
                onClick: () => { answer('allowed-once') },
              }, t('allowOnce'))))))
    }

    /**
     * Inject the panel's data face.
     *
     * `resolveReason` is part of the approval contract, not an optional extra:
     * a request that carries a `displayReason` is resolved through it, and the
     * stock registration supplies it alongside `t`. Omitting it throws while
     * rendering the escalated-approval path, and React tears the takeover down,
     * leaving an empty composer with no card at all.
     * @param bind - locale binder for this dictionary.
     * @param resolve - resolves requester-owned localized copy.
     */
    const panelInject = (bind, resolve) => () => ({ t: bind, resolveReason: resolve })

    /**
     * Browser plugin body.
     * @param ctx - client root context.
     */
    function apply(ctx) {
      const slots = ctx.get('slots')
      const locale = ctx.get('locale')
      if (slots === undefined || locale === undefined) return

      installStyles(name)
      ctx.effect(() => locale.register(NS, { zh, en }), 'always-allow: dictionaries')

      // The chain elects the first entry whose `select` returns non-null.
      // Only a pending approval returns non-null here, so the stock composer
      // entries are unaffected; a plain `allowed-once` falls through to the
      // stock panel normally. Priority 0 places this ahead of the stock
      // approval entry (priority 1) without depending on assembly order.
      ctx.effect(() => slots.inject('conversation.composer', () => slots.register({
        name: 'conversation.composer',
        priority: 0,
        select: ({ pendingInteraction }) =>
          (pendingInteraction?.kind === 'approval' ? pendingInteraction : null),
        locale: NS,
        inject: panelInject(
          locale.bind(NS),
          (reason) => locale.resolveText(reason),
        ),
        // `conversation.approval.detail` is deliberately NOT declared here: the
        // stock approval entry already owns that child slot, and a slot can be
        // declared only once — a second declaration throws at registration.
        // Rendering an existing child slot needs no declaration of its own, so
        // the panel reuses the stock one instead of claiming it.
      }, AlwaysAllowPanel)), 'always-allow: approval panel')
    }

    exports.NS = NS
    exports.name = name
    exports.inject = inject
    exports.apply = apply
    return module.exports
  },
})
