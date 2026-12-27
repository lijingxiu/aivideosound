# 千音传译 — 客户端更新服务（Python，精简版）

单文件 FastAPI，放在 `vue-electron-app` 同级的 `server/` 目录里：

```
server/
├── app.py              # 更新接口
├── versions.json       # 版本清单
├── releases/           # 存放安装包（每个平台一条 versions.json 记录，mac 为 universal 通用包）
│   ├── QianYin-0.2.0-darwin-universal.dmg
│   └── QianYin-0.2.0-win32-x64.exe
├── run.sh
├── requirements.txt
└── .env.example
```

接口：

- `GET /api/App/CheckUpdate?platform=darwin&arch=x64&version=0.1.0` → 返回该平台最高可用版本
- `GET /download/<file>` → 下载安装包（限制在 `releases/` 目录内）
- `GET /api/health` → 健康检查

`CheckUpdate` 返回的 `data` 里包含 `installMode`，客户端按它决定升级方式：

| installMode | 平台 | 客户端行为 |
| --- | --- | --- |
| `silent` | win32（默认） | 下载并校验完成后，主进程用 `/S --updated --force-run` 静默运行 NSIS 安装器，退出当前进程，装完自动拉起新版本 |
| `open` | darwin（默认） | 下载并校验完成后静默挂载 dmg，退出旧版本、自动替换 `/Applications` 中的应用并启动新版本 |

`installMode` 可在 `versions.json` 的单条记录里显式指定（可选 `silent` / `open`）；不写则按 platform 取上表默认值。

客户端只请求本服务做版本比对；其余业务 API 仍走 `https://t.lang138.top/localize/api`。

启动：

```bash
cd /Users/administrator/code/aivideosound/server
./run.sh   # 首次会创建 .venv 并安装 fastapi/uvicorn
# 或：python3 app.py
```
