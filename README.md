# dsh-always-allow

在 DeepSeek Harness Web 中，为本地 Shell 的 `danger-full-access` 审批增加“永久放行”按钮。首次确认后，同一工作区、同一工具、同一命令前缀的后续提权请求可以自动通过。

**0.4.0 可独立运行。** 无需安装 `dsh-permission-rules`，也无需信任项目中的规则文件。插件只处理沙箱外执行的审批。普通工具审批仍由 DSH 和已启用的策略插件处理。

## Install and configure

在 Harness 源码目录安装插件。

```sh
pnpm dsh plugin --profile web add /absolute/path/to/dsh-always-allow
```

在 Web profile 的 `$DSH_HOME/profiles/web/cordis.patch.yml` 中启用以下配置。`DSH_HOME` 默认为 `~/.dsh`。一个配置行会整体替换同名行的配置。

```yaml
- id: always-allow
  config:
    toolNames: [bash, pwsh]
    maxTracked: 128
    autoApproveEscalation: true
  disabled: false
```

运行 `pnpm dsh web`。支持访客访问的版本需要以所有者身份登录。如果使用 dshmarket，还要在插件页面确认已启用本插件。

| 配置 | 默认值 | 用途 |
| --- | --- | --- |
| `autoApproveEscalation` | `false` | 开启后才提供永久放行并使用已保存的授权。关闭会保留记录。 |
| `toolNames` | `[bash, pwsh]` | 可授权的 Shell 工具名。工具必须提供 `command` 字符串和标准沙箱提权参数。 |
| `maxTracked` | `128` | 最多可参与永久放行的并发调用数。超出后，最早的调用只能走常规审批。 |

## 从 0.3.x 升级

1. 删除本插件配置中的 `rulesFile`。新版会忽略这个旧字段。确认 `autoApproveEscalation` 已开启。
2. **对需要保留的前缀重新点击一次永久放行。** 新版不读取、不迁移、不修改旧的 `.dsh/rules.yaml` 和 `$DSH_HOME/always-allow/grants.json`。这避免了恢复已通过删除 YAML 规则撤销的旧权限。
3. 如果仍需要通用命令规则、网络策略等功能，可以继续启用 `dsh-permission-rules`。它仍可能使用原有 YAML，请单独检查其中的规则。无需为本插件配置 `trustedProjectRoots`。

## Permission boundaries

本插件先让 DSH 完成工具执行前的权限检查。只有原始决定为 `allow`，工具已开始执行且实际请求本地 `danger-full-access` 时，才考虑永久授权。其他插件拒绝的调用不会执行。要求人工确认的 `ask` 即使被允许一次，本次调用的提权仍需单独审批。DSH 的 `never` 策略仍有效。

新版直接使用 DSH 对当前调用的决定，不再重新编译项目 YAML。修改其他插件的规则何时生效，取决于对应插件。普通工具审批不再提供永久放行。

**请将 `DSH_HOME` 放在所有模型可写目录之外。** 插件会检查当前工作区、系统临时目录和符号链接指向的位置。使用多个工作区、自定义执行器或额外可写挂载时，也要保证它们无法改写宿主授权文件。已获沙箱外权限的进程可能修改宿主文件。

## Prefixes

按钮显示完整前缀和末尾的 `*`。后续简单参数可以变化。长前缀自动换行。

| 命令 | 可保存的前缀 |
| --- | --- |
| `git status --short` | `git status` |
| `npm install pkg` | `npm install` |
| `ls -la` | `ls` |
| `bin/fff-timer-query --status` | `bin/fff-timer-query`，显示黄色风险提示 |
| `/usr/bin/git status -s` | `/usr/bin/git status`，显示黄色风险提示 |
| `git`、`git --version` | 无，缺少可授权的子命令 |
| `rm -rf build`、`bash script.sh` | 无，命令被排除 |
| `git status; other`、多行命令、重定向 | 无，包含复合语法 |
| `LANG=C git status`、`"git" status` | 无，不支持该语法 |

`bin/probe`、`./bin/probe`、`/opt/bin/probe` 分别授权。可执行路径使用完整写法，排除项和子命令要求按文件名判断，忽略大小写及常见的 Windows 可执行后缀。

**授权不会固定可执行文件内容。** 替换文件、改变符号链接或执行目录、传入不同参数，都可能改变执行结果。例如 `npm install` 可以执行包脚本。范围过大时请选“允许一次”。

## Revoke

在本插件源码目录中，使用与 Web 服务相同的 `DSH_HOME` 查看授权，并用列表中的 `id` 撤销一条记录。

```sh
node src/manage.js list
node src/manage.js revoke <id>
```

如果安装环境提供 npm 命令入口，也可使用 `dsh-always-allow list` 和 `dsh-always-allow revoke <id>`。撤销从下次请求起生效，已经执行的命令不受影响。要暂停全部授权，可关闭 `autoApproveEscalation` 并重新加载插件。

详见[授权文件格式](docs/rules-format.md)和[故障排查](docs/troubleshooting.md)。

## File responsibilities

- `src/index.js` 管理调用生命周期、Cordis 监听器和 Web 身份验证。
- `src/config.js` 校验配置并提供默认值。
- `src/prefix.js` 解析命令，限制可保存的前缀并标记路径风险。
- `src/escalation.js` 校验实际提权请求并判断是否存在匹配授权。
- `src/grants.js` 校验、读取和原子更新宿主授权文件。
- `src/endpoints.js` 处理待审批调用的提案、一次性令牌和显式同意。
- `src/manage.js` 提供查看和撤销授权的本地命令。
- `src/client.js` 通过 `window.__ModuleLoader__` 使用平台 React 渲染审批卡。
- `test/` 覆盖授权语义、持久化和真实 Harness 工具执行流程。
- `scripts/` 提供隔离 Web 验证、截图和会话事件检查。

[开发与验证](docs/development.md) · [Apache-2.0](LICENSE)
