# 调研与验证边界

[技术基线](adr/0001-web.md)须用实际构建和隔离测试验证。以下为验收条件，不能据此推断生产性能或主机容量。

## 开发与集成

| 范围 | 通过条件 |
| --- | --- |
| 构建与契约 | 选用受支持的补丁版，固定 SDK、依赖锁、镜像和类型生成器。干净环境执行网页静态检查、严格类型检查、生产构建、后端构建与测试。CI 核对 [OpenAPI](https://learn.microsoft.com/en-us/aspnet/core/fundamentals/openapi/aspnetcore-openapi?view=aspnetcore-11.0) 输出版本、契约差异及生成类型编译。工具依赖冲突时隔离生成器 |
| 身份 | 按 [Aegis 应用接入](https://github.com/MiChongs/aegis/blob/main/docs/app-integration.md)、[OIDC](https://github.com/MiChongs/aegis/blob/main/docs/oauth2-provider.md) 核对应用、用户库和授权范围。验证回跳、邀请竞争、撤权时限、重入、上游停用、退出失败和换号。控制台菜单与[管理端 MCP](https://github.com/MiChongs/aegis/blob/main/docs/mcp.md) 分别核验 |
| 数据 | xUnit 与 Testcontainers 使用同主版本 PostgreSQL 验证空库建表、增量迁移、[唯一约束](https://www.postgresql.org/docs/current/ddl-constraints.html)及下列事务用例。模拟身份仅限隔离开发，不进入生产 |
| 文件与环境 | 核对共享材料逐题鉴权、续传、校验与下架。按 [Ubuntu 虚拟化能力](https://ubuntu.com/server/docs/virtualization-libvirt/) 用无害负载验证归属、配额竞争、重复投递、启动超时、运行中撤权、回收失败及重启对账。隔离验收通过后方可开放个人环境 |
| 交付 | 在隔离 Ubuntu 重建容器，恢复数据库、材料和密钥并回退版本。核对登录、材料版本、历史成绩和资源残留。环境与运营服务故障时普通题仍可作答 |

## 事务用例

- A 为 100 分，B 为 200 分。先解 B，响应丢失后重试，再主动重交，结果仍为 1 题 200 分。再解 A 得 2 题 300 分。修改同一请求标识的内容应拒绝。
- 普通题先错后对，再并发完成另题最后两个必需步骤。核对两步均保存、整题只计一次、正确率为 2/3。注入事务失败后重试，核对无部分写入。
- 跨版本各完成一步不能解出。A 改为 200 分后原实得仍为 100 分，过期页新提交不增加尝试。下架后检查历史分数，更正后按差额复算。同分跨页时插入新成绩，原快照不漏人、不重复。

## 性能和体验

- **网页**　生产构建分别测冷加载、热加载和站内切换。空缓存直达题库至首次可操作前，全部脚本去重后 gzip ≤ 300 KiB。图片传输与解码单列。试点后按页统计 [Core Web Vitals](https://web.dev/articles/vitals) 第 75 百分位，LCP ≤ 2.5 秒、INP ≤ 200 毫秒、CLS ≤ 0.1。无真实样本标待测。
- **交互**　Playwright 覆盖[桌面流程](ui.md)、权限、0–3 张叠卡、13 题末页消失、25 题连续翻页、跨标签重置与返回焦点。Chrome、Edge、Firefox 稳定版复查。60 Hz 参考设备录三轮各 30 秒拖动、滚动和筛选，仅统计动画活动时段，至少 95% 帧间隔 ≤ 20 毫秒。人工复核最慢片段。
- **查询**　核对中文短词、别名、知识点、深分页和榜单复算的执行计划。检查[排序唯一性](https://www.postgresql.org/docs/current/queries-limit.html)与[查询次数](https://learn.microsoft.com/en-us/ef/core/performance/efficient-querying)，禁止每张题卡分别查收藏和解出。
- **API**　仅在隔离环境使用身份替身、1 万题和 100 万条合成提交。50 个并发虚拟用户，读写比 9∶1，预热 2 分钟，测 10 分钟。覆盖首次成功、答错和重试。列表、详情、榜单各自 P95 ≤ 200 毫秒，普通题提交 P95 ≤ 300 毫秒。各接口超时、非预期响应及断言失败合计 < 0.1%。禁止向真实身份服务或线上站点施压。
- **证据**　固定脚本、种子、请求权重和间隔。记录提交、软硬件、网络与缓存、样本量、代理入口至响应完成的 P50/P95/P99、吞吐、错误及资源峰值。大文件与实例耗时单列，未达标项同条件复测。
