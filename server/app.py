"""千音传译 - 客户端更新服务（精简版）

设计要点：
1. versions.json 里一个版本一条记录，按 platform 区分 dmg / exe，取版本号最高的那一条返回给客户端。
2. 客户端只需传 platform、arch、version 三个参数，服务端返回下载地址、文件信息与安装方式。
3. 安装方式 installMode 由服务端下发：
   - win32 默认 silent（客户端下载后以 NSIS 静默参数自动安装并重启）
   - darwin 默认 open（客户端挂载 dmg 后退出旧版本、自动替换应用并重启）
   也可以在 versions.json 的单条记录里用 installMode 显式覆盖。
4. 安装包放在 releases/ 目录，通过 /download/<file> 直接下载，路径限制在 releases 内。
5. 改 versions.json 后无需重启服务（按 mtime 自动刷新）。

启动：python3 app.py  或  ./run.sh
"""

import json
import os
import re
from typing import Dict, List, Optional

import uvicorn
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
VERSIONS_FILE = os.path.abspath(os.environ.get("VERSIONS_FILE") or os.path.join(BASE_DIR, "versions.json"))
RELEASES_DIR = os.path.abspath(os.environ.get("RELEASES_DIR") or os.path.join(BASE_DIR, "releases"))
# 客户端拼下载地址用的前缀：本地测试是 http://localhost:8000，上线改成域名或 CDN
PUBLIC_BASE_URL = os.environ.get("UPDATE_PUBLIC_BASE_URL", "http://localhost:8000").rstrip("/")

HOST = os.environ.get("HOST", "0.0.0.0")
PORT = int(os.environ.get("PORT", "8000"))

app = FastAPI(title="QianYin Update Service", version="2.0.0")

# 渲染进程开发时来源是 http://localhost:8080，打包后是 file://，且请求带 JSON 头会触发预检
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# ------------------------------------------------------------------ 版本号比较
def parse_version(text: str) -> List[int]:
    """'1.2.3' / 'v1.2' → [1, 2, 3]；无法解析的部分按 0 处理。"""
    numbers = []
    for part in str(text or "").strip().lstrip("vV").split("."):
        matched = re.match(r"\d+", part)
        numbers.append(int(matched.group()) if matched else 0)
    return numbers


def is_newer(latest: str, current: str) -> bool:
    latest_numbers, current_numbers = parse_version(latest), parse_version(current)
    length = max(len(latest_numbers), len(current_numbers))
    for index in range(length):
        left = latest_numbers[index] if index < len(latest_numbers) else 0
        right = current_numbers[index] if index < len(current_numbers) else 0
        if left != right:
            return left > right
    return False


# ------------------------------------------------------------------ 版本清单
_cache: Dict = {"mtime": None, "versions": []}


def load_versions() -> List[Dict]:
    try:
        mtime = os.stat(VERSIONS_FILE).st_mtime_ns
    except OSError:
        return []

    if _cache["mtime"] == mtime:
        return _cache["versions"]

    try:
        with open(VERSIONS_FILE, "r", encoding="utf-8") as f:
            payload = json.load(f)
    except (ValueError, OSError) as exc:
        print(f"[update] 读取 versions.json 失败: {exc}")
        return []

    versions = payload.get("versions") if isinstance(payload, dict) else payload
    versions = [item for item in versions if isinstance(item, dict)] if isinstance(versions, list) else []
    _cache["mtime"] = mtime
    _cache["versions"] = versions
    return versions


def pick_release(versions: List[Dict], platform: str, arch: str) -> Optional[Dict]:
    """挑出该平台/架构下版本号最高的一条记录。"""
    candidates = [
        item
        for item in versions
        if item.get("platform") == platform
        and (not item.get("arches") or arch in item["arches"])
        and item.get("version")
    ]
    if not candidates:
        return None
    return max(candidates, key=lambda item: parse_version(item["version"]))


def download_url(release: Dict) -> str:
    if release.get("url"):
        return release["url"]
    file_name = release.get("fileName") or ""
    return "{}/download/{}".format(PUBLIC_BASE_URL, file_name) if file_name else ""


def resolve_file_size(release: Dict) -> int:
    """按 releases 里的实际文件大小返回；不在本地时返回 0，由客户端按 Content-Length 校验。"""
    file_name = release.get("fileName") or ""
    target = os.path.realpath(os.path.join(RELEASES_DIR, file_name)) if file_name else ""
    releases_real = os.path.realpath(RELEASES_DIR)
    if target and target.startswith(releases_real + os.sep) and os.path.isfile(target):
        return os.path.getsize(target)
    return 0


# 客户端支持的安装方式：silent = 下载后静默安装并自动重启；open = 打开安装包由用户手动安装
INSTALL_MODES = ("silent", "open")
DEFAULT_INSTALL_MODES = {"win32": "silent", "darwin": "open"}


def install_mode(release: Dict, platform: str) -> str:
    """单条记录可显式指定 installMode，否则按平台取默认值。"""
    value = str(release.get("installMode") or "").strip().lower()
    if value in INSTALL_MODES:
        return value
    return DEFAULT_INSTALL_MODES.get(platform, "open")


# ------------------------------------------------------------------ 接口
@app.get("/api/health")
def health() -> Dict:
    return {"ok": True}


@app.get("/api/App/CheckUpdate")
def check_update(
    platform: Optional[str] = Query(None),
    arch: Optional[str] = Query(None),
    version: Optional[str] = Query(None),
) -> Dict:
    platform = (platform or "").strip()
    arch = (arch or "x64").strip()
    current_version = (version or "").strip()
    if not platform or not current_version:
        raise HTTPException(status_code=400, detail="缺少 platform / version 参数")

    release = pick_release(load_versions(), platform, arch)
    has_update = bool(release) and is_newer(release["version"], current_version)

    print(
        "[update] platform={} arch={} version={} -> hasUpdate={} latest={}".format(
            platform, arch, current_version, has_update, (release or {}).get("version", "-")
        )
    )

    if not has_update:
        return {"code": 200, "message": "success", "data": {"hasUpdate": False, "latestVersion": current_version}}

    notes = release.get("releaseNotes") or release.get("notes") or []
    return {
        "code": 200,
        "message": "success",
        "data": {
            "hasUpdate": True,
            "latestVersion": release["version"],
            "forceUpdate": bool(release.get("forceUpdate")),
            "releaseDate": release.get("releaseDate", ""),
            "releaseNotes": "\n".join(str(note) for note in notes) if isinstance(notes, list) else str(notes),
            "downloadUrl": download_url(release),
            "fileName": release.get("fileName", ""),
            "fileSize": resolve_file_size(release),
            "installMode": install_mode(release, platform),
        },
    }


@app.get("/download/{file_name:path}")
def download(file_name: str) -> FileResponse:
    """安装包下载，路径严格限制在 releases 目录内。"""
    releases_real = os.path.realpath(RELEASES_DIR)
    target = os.path.realpath(os.path.join(releases_real, file_name))
    if target != releases_real and not target.startswith(releases_real + os.sep):
        raise HTTPException(status_code=403, detail="非法的文件路径")
    if not os.path.isfile(target):
        raise HTTPException(status_code=404, detail="安装包不存在")

    print(f"[update] download {os.path.basename(target)}")
    return FileResponse(target, media_type="application/octet-stream", filename=os.path.basename(target))


if __name__ == "__main__":
    uvicorn.run(app, host=HOST, port=PORT, log_level="info")
