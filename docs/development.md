# 开发与验证

先查看 [文件职责](../README.md#file-responsibilities)、[授权格式](rules-format.md)和[安全约束](../AGENTS.md#required-security-invariants)。

## Run the checks

使用 Node.js 24.9 或更新的版本，从干净的检出目录安装锁定依赖。

```sh
npm ci
npm ls --all
npm run check
npm test
npm pack --dry-run
```

[CI](../.github/workflows/ci.yml) 在 Node 24.9.0 和最新 Node 24 上验证依赖、语法和测试。集成测试使用已发布的 Cordis 和 Harness 包，覆盖工具执行、审批、会话事件和插件卸载。

## Dependency compatibility

版本范围见 [package.json](../package.json)。运行时使用宿主提供的 Cordis 和 React。包没有直接运行时依赖，不需要安装规则插件。开发依赖固定到可独立安装的 Harness 测试环境。较新版本的 Session 数据服务和工具注册表需要不同的测试初始化步骤。

本插件在 `tools/pre-execute` 中调用 `next()` 并记录结果。只有明确允许且进入 `tools/execute` 的调用才可能自动回答 `approval/request`。执行前发生的审批也会取消本次调用的永久授权资格。DSH 执行守卫和 `never` 策略继续生效。

其他策略插件可以独立启用。不要读取它们的配置、匹配器、缓存或审计事件来推断本次调用的最终决定。早期版本的 `rulesFile` 配置和 `./rules-file` 包导出已移除。旧文件留在原处。

## Verify in Web

准备已构建的 Harness、Python Playwright、Chromium 和用于读取压缩会话日志的 `zstd`。如有需要，用 `PLAYWRIGHT_CHROMIUM` 指定浏览器可执行文件。

1. 创建隔离的 `DSH_HOME` 和测试工作区。将二者放在不同目录，确保 `DSH_HOME` 不在系统临时目录中。按 [README](../README.md#install-and-configure) 只启用本插件，选择模型、工作区和简体中文界面。
2. 在本仓库运行以下命令。非默认 profile 可设置 `DSH_PROFILE`。
3. 每个流程发送四条消息。首次保存仅打印标记的探针前缀，重复执行时无需点击，拒绝其他前缀，再用管理命令撤销本次授权并拒绝原前缀。命令只撤销本次探针创建的记录。
4. 核对报告中的 `approval/asked`、`approval/decided`、`tool/result` 和 `turn/end`。自动执行时审批卡出现次数应为零。检查桌面、窄屏和手机截图，确认完整前缀可见，路径按钮和警告同处黄框。结束后关闭测试服务。

```sh
export DSH_HARNESS=/absolute/path/to/deepseek-harness
export DSH_HOME=/absolute/path/to/isolated-test-home
python3 scripts/boot.py \
  --patch "$DSH_HARNESS/apps/web/tests/pin-browse-picker.overlay.yml"
python3 scripts/verify_flow.py
python3 scripts/verify_flow.py --executable-path --out .tmp/browser-path
```
