# 故障排查

## 没有永久放行按钮

1. 检查当前 Web profile 是否启用了本插件及 `autoApproveEscalation`。使用 dshmarket 时检查禁用列表。参见[安装配置](../README.md#install-and-configure)。
2. 检查当前审批的原因。只有本地 Shell 工具请求 `danger-full-access` 时才可能显示按钮。普通审批、远程调用、其他插件返回 `ask` 的调用均不提供永久放行。
3. 确认命令符合[前缀要求](../README.md#prefixes)。复合命令、缺少子命令等会显示简短说明。被排除的命令和不支持的 Shell 语法只保留常规选项。
4. 检查 `/always-allow/propose` 和 `/always-allow/save`。401 或 403 时确认使用同一服务的登录地址和所有者身份。503 表示身份验证服务不可用。已结束、已取消、超出追踪上限或标识冲突的调用不能保存。

## 点击保存失败

确认 Web 服务能写入 `$DSH_HOME/always-allow/`，并检查它是否位于工作区或系统临时目录中，包括符号链接指向的实际位置。授权文件损坏时插件拒绝覆盖它。

出现 `EEXIST` 时，先等待其他写入完成。若进程异常退出留下 `grants-v2.json.lock`，停止所有使用该目录的 Web 服务和管理命令，确认没有写入者后再删除残留锁文件。请保留授权文件。

## 保存后再次审批

运行[查看授权命令](../README.md#revoke)，核对 Web 服务和命令使用的 `DSH_HOME`、会话工作区、工具名和完整前缀。0.3.x 的旧记录需要重新授权。其他插件仍可拒绝调用或要求人工确认。检查[隔离 Web 验证流程](development.md#verify-in-web)可以区分普通审批与沙箱提权。
