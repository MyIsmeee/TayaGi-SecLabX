# TayaGi SecLabX

面向个人练习的中文 CTF 网站。题目独立访问，题内步骤仅在配置后出现。

## 从这里开始

用桌面浏览器打开 [交互稿](docs/design/index.html)，保留同目录文件。无需安装依赖。身份、邀请、判分和榜单均为本地模拟，不接入 Aegis。正式工程进度见[路线图](docs/roadmap.md)。

- 首次打开 `#/` 可拖卡、按方向键和滚动查看公告。点击“进入靶场”或直达题目，选择林溪直接进入，选择周遥体验首次加入。
- `#/challenges` 筛选与收藏，`#/challenges/a` 普通提交，`#/challenges/b` 材料与步骤，`#/leaderboard` 查看总榜。
- 从头像进入 `#/account`，查看资料、安全设置、已解题目和收藏。用“预览设置”模拟授予管理角色后，头像菜单出现“本站管理”。另开一页访问 `#/admin`，在原页仅撤销管理角色，可观察管理页失去访问权限、学员仍能作答。
- “预览设置”也可切换公开题量、公告故障、登录与邀请状态，模拟撤销资格或重置示例。头像菜单可切换身份、退出和预览题库异常。禁用本地存储时状态仅在当前页面有效。

## 正式工程

在仓库根目录使用 [Node.js](web/.node-version) 和 [.NET SDK](global.json) 指定版本。网页、服务端与类型生成器分别锁定依赖。生成器使用独立的 TypeScript 6 编译器 API，网页按 TypeScript 7 严格检查。

```sh
dotnet tool restore
dotnet restore server/SecLabX.slnx --locked-mode
dotnet build server/SecLabX.slnx -c Release --no-restore
dotnet test --solution server/SecLabX.slnx -c Release --no-build
npm ci --prefix tools/contracts
npm run generate --prefix tools/contracts
npm ci --prefix web
npm run lint --prefix web
npm run build --prefix web
```

构建后端会更新 [OpenAPI](server/openapi.json)。接口变更时同时提交[生成类型](web/src/api/generated/)，[CI](.github/workflows/verify.yml) 复核差异。执行浏览器回归前在 `web` 目录运行 `npx playwright install chromium`，或将环境变量 `BROWSER_CHANNEL` 设为已安装的 `chrome` 或 `msedge`，再在该目录运行 `npm test`。

本地匿名联验时在两个终端分别运行以下命令，打开 Vite 输出的地址。网页通过同源 `/api` 访问本地后端。直接访问 `/account` 或 `/admin` 可核对未登录状态。正式站点没有示例身份入口。管理发布需要同源 HTTPS、有效的本站管理员会话和防伪校验。

```sh
dotnet run --project server/SecLabX.Api -c Release --no-build -- --urls http://127.0.0.1:5080
npm run dev --prefix web
```

### 数据库与准入

在有 Docker 的隔离开发环境设置 `SECLABX_POSTGRES_TESTS=1`，再执行上面的 `dotnet test`。Testcontainers 使用[固定镜像](server/SecLabX.Tests/PostgreSql/PostgreSqlFixture.cs)创建临时 PostgreSQL 19 数据库。CI 开启此项，未设置时本地测试明确标为跳过。集成测试使用独立配置，不读取站点数据库。

账号与题库共用一个 PostgreSQL 数据库，各自维护独立模式和迁移历史。发布前可在根目录分别生成供审核的幂等迁移脚本。应用启动不会自行迁移数据库。

```sh
dotnet ef migrations script --project server/SecLabX.Api --configuration Release --no-build --context AccountDbContext --idempotent
dotnet ef migrations script --project server/SecLabX.Api --configuration Release --no-build --context CatalogDbContext --idempotent
```

[服务端配置](server/SecLabX.Api/appsettings.json)用下列环境变量覆盖，重启生效。时间配置仅影响后续操作，不改写已签发记录。

| 变量 | 默认值 | 范围与含义 |
| --- | --- | --- |
| `Database__ConnectionString` | 未设置 | 单独注入 PostgreSQL 连接，必须指定主机和库名，禁止启用参数日志或详细错误。缺省时拒绝受保护访问 |
| `Identity__LookupTimeoutSeconds` | 3 | 1–60 秒。网页请求另有 10 秒上限 |
| `Identity__InvitationDays` | 7 | 1–365 天，邀请有效期 |
| `Identity__SessionHours` | 12 | 1–720 小时，本站会话有效期 |

[协作规则](AGENTS.md) · [架构与接口](docs/adr/0001-web.md) · [领域与计分](docs/domain.md) · [网页规范](docs/ui.md) · [验证计划](docs/research.md)
