# 调研与验证边界

技术选型见 [ADR 0001](adr/0001-web.md)。以下列出需要什么证据才能判定通过。数值是验收目标，不能作为已测结果或服务器容量承诺。

## 集成验证

| 事项 | 已有依据 | 仍须验证 |
| --- | --- | --- |
| 身份与管理 | [Aegis 应用接入](https://github.com/MiChongs/aegis/blob/main/docs/app-integration.md)、[OIDC](https://github.com/MiChongs/aegis/blob/main/docs/oauth2-provider.md)、[管理端 MCP](https://github.com/MiChongs/aegis/blob/main/docs/mcp.md) 分别面向不同接入路径 | 目标应用可见性、用户库、登录回调、授权、会话失效和管理入口逐项验证。管理查询连通不能证明用户登录或菜单扩展可用 |
| 前后端契约 | [ASP.NET Core OpenAPI](https://learn.microsoft.com/en-us/aspnet/core/fundamentals/openapi/aspnetcore-openapi?view=aspnetcore-11.0) 可配置输出版本 | 用锁定的生成器生成类型，检查契约差异并编译两端。必要时隔离生成工具依赖 |
| 数据一致性 | [PostgreSQL 约束](https://www.postgresql.org/docs/current/ddl-constraints.html) 与 [INSERT](https://www.postgresql.org/docs/current/sql-insert.html) | 用 xUnit 和 Testcontainers 在同主版本数据库跑 [计分样例](domain.md)、并发、修订和重算。核对短中文词检索和执行计划 |
| 个人环境与恢复 | [Ubuntu 虚拟化说明](https://ubuntu.com/server/docs/virtualization-libvirt/) 提供评估依据 | 隔离环境使用无害负载，核实可用资源、访问边界、失败释放、到期回收与重启对账。演练数据库、材料、密钥恢复及版本回退 |

管理检查只在明确授权范围内执行。隔离身份模拟可用于开发，不进入生产，也不能作为真实身份验收结果。日志、追踪和交接材料排除凭据、回调参数、答题原文与私有材料，隔离排障记录最长保留七天。

## 性能和体验

- **网页**　用生产构建分别测冷加载、热加载和站内切换。空缓存直达题库至首次可操作前，全部 JavaScript 去重后 gzip 总量 ≤ 300 KiB。试点后分页面统计 [Core Web Vitals](https://web.dev/articles/vitals) 第 75 百分位，LCP ≤ 2.5 秒、INP ≤ 200 毫秒、CLS ≤ 0.1。无真实样本时标记待测。
- **交互**　Playwright 覆盖 [网页流程](ui.md)、主题、键盘和权限。用 Chrome、Edge、Firefox 稳定版复查导航与缩放。60 Hz 参考设备录制三轮各 30 秒的实际拖动、滚动和筛选，仅统计动画活动时段，至少 95% 帧间隔 ≤ 20 毫秒。人工复核最慢片段。
- **API**　仅在隔离环境使用本地身份替身和合成数据。1 万题、100 万条提交、50 个并发虚拟用户，读写比 9∶1，预热 2 分钟后测 10 分钟。覆盖首次成功、答错与重试。列表、详情、榜单各自 P95 ≤ 200 毫秒，普通题提交 P95 ≤ 300 毫秒。每个接口的非预期错误率 < 0.1%，包括超时和业务断言失败。不得向真实身份服务或线上站点施加测试负载。
- **记录**　固定脚本、种子、请求权重和间隔。记录提交、环境、浏览器、网络与缓存状态、样本数、入口至响应完成的 P50/P95/P99、吞吐及错误。大文件和实例耗时单列，记录资源峰值及回收残留。保留未达标项，按同条件复测。
