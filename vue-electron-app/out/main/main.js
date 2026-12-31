const { app, BrowserWindow, ipcMain, shell, dialog, Menu, net, session } = require('electron');
const { join, extname } = require('path');
const appName = '千音传译';
app.setName(appName);
const appIconPath = join(__dirname, '../../build/icon.png');
const log = require('electron-log/main');
const logsDir = join(app.getPath('userData'), 'logs');
const logPath = join(logsDir, 'main.log');
log.transports.file.resolvePathFn = () => logPath;
log.transports.file.maxSize = 10 * 1024 * 1024;
log.initialize({ spyRendererConsole: true });
Object.assign(console, log.functions);
console.log('[启动] 诊断信息:', {
    version: app.getVersion(),
    packaged: app.isPackaged,
    platform: process.platform,
    arch: process.arch,
    appPath: app.getAppPath(),
    resourcesPath: process.resourcesPath,
    logPath
});
const { existsSync, mkdirSync, readFileSync, writeFileSync, copyFile, unlink, unlinkSync, rmSync, renameSync, statSync, readdirSync, createReadStream, createWriteStream, chmodSync } = require('fs');
const { spawn, execFileSync } = require('child_process');
const ffmpegStaticPath = require('ffmpeg-static');

const hasSingleInstanceLock = app.requestSingleInstanceLock();
if (!hasSingleInstanceLock) {
    app.quit();
} else {
    app.on('second-instance', () => {
        const mainWindow = BrowserWindow.getAllWindows()[0];
        if (mainWindow && !mainWindow.isDestroyed()) {
            if (mainWindow.isMinimized()) mainWindow.restore();
            mainWindow.focus();
        }
    });
}

// 打包/拷贝过程中 ffmpeg 的执行位可能丢失（表现为 spawn EACCES），启动时自愈一次。
function ensureExecutable(filePath) {
    try {
        if (!filePath || !existsSync(filePath)) return;
        if (statSync(filePath).mode & 0o111) return;
        chmodSync(filePath, 0o755);
        console.log('[FFmpeg] 已补上可执行权限:', filePath);
    } catch (error) {
        console.error('[FFmpeg] 补可执行权限失败:', { filePath, error });
    }
}

function resolveFfmpegPath() {
    // ffmpeg-static 的二进制是按“执行 npm install 的机器”下载的，在 macOS 上打
    // Windows 包时 node_modules 里只有 mach-o 版本，Windows 无法执行。因此 Windows
    // 安装包里改用 extraResources 携带的 win32 版 ffmpeg.exe（见 package.json -> build.win）。
    if (process.platform === 'win32' && app.isPackaged) {
        const packagedFfmpeg = join(process.resourcesPath, 'ffmpeg', 'ffmpeg.exe');
        if (existsSync(packagedFfmpeg)) return packagedFfmpeg;
        throw new Error(`Windows 安装包缺少 ffmpeg.exe，请检查打包流程: ${packagedFfmpeg}`);
    }
    if (!ffmpegStaticPath) throw new Error(`未找到 FFmpeg 可执行文件: ${process.platform}/${process.arch}`);
    const candidates = [
        String(ffmpegStaticPath).replace(/app\.asar([\\/])/, 'app.asar.unpacked$1'),
        ffmpegStaticPath
    ];
    const resolved = candidates.find(candidate => candidate && existsSync(candidate));
    if (!resolved) throw new Error(`未找到 FFmpeg 可执行文件: ${process.platform}/${process.arch}`);
    ensureExecutable(resolved);
    return resolved;
}

const ffmpegPath = resolveFfmpegPath();
console.log('[FFmpeg] 可执行文件路径:', ffmpegPath);
const https = require('https');
const http = require('http');
const { pathToFileURL } = require('url');

const cacheDir = () => join(app.getPath('userData'), 'video-cache');
const cacheIndex = () => join(cacheDir(), 'index.json');

function readCacheIndex() {
    try {
        const file = cacheIndex();
        return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : [];
    } catch (error) {
        console.error('读取视频缓存索引失败', error);
        return [];
    }
}

function saveCacheIndex(items) {
    mkdirSync(cacheDir(), { recursive: true });
    writeFileSync(cacheIndex(), JSON.stringify(items, null, 2), 'utf8');
}

function uploadFileToOss({ host, policy, filePath, fileName }) {
    return new Promise((resolve, reject) => {
        if (!filePath || !existsSync(filePath)) return reject(new Error('找不到待上传文件'));
        const target = new URL(host);
        const boundary = `----QianyinBoundary${Date.now().toString(16)}`;
        const fields = {
            key: policy.fileKey,
            policy: policy.policy,
            'x-oss-signature': policy.signature,
            'x-oss-date': policy.xOssDate,
            'x-oss-credential': policy.xOssCredential,
            'x-oss-signature-version': policy.xOssSignatureVersion,
            'success_action_status': '200'
        };
        if (policy.securityToken) fields['x-oss-security-token'] = policy.securityToken;
        const prefix = Object.entries(fields).map(([key, value]) =>
            `--${boundary}\r\nContent-Disposition: form-data; name="${key}"\r\n\r\n${value}\r\n`
        ).join('');
        const fileStat = statSync(filePath);
        const filePart = `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${String(fileName || 'file').replace(/["\\]/g, '_')}"\r\nContent-Type: application/octet-stream\r\n\r\n`;
        const suffix = `\r\n--${boundary}--\r\n`;
        const prefixBuffer = Buffer.from(prefix);
        const filePartBuffer = Buffer.from(filePart);
        const suffixBuffer = Buffer.from(suffix);
        const transport = target.protocol === 'http:' ? http : https;
        const req = transport.request({
            method: 'POST',
            hostname: target.hostname,
            port: target.port || (target.protocol === 'http:' ? 80 : 443),
            path: `${target.pathname}${target.search}`,
            headers: {
                'Content-Type': `multipart/form-data; boundary=${boundary}`,
                'Content-Length': prefixBuffer.length + filePartBuffer.length + fileStat.size + suffixBuffer.length
            }
        }, response => {
            let body = '';
            response.setEncoding('utf8');
            response.on('data', chunk => { body += chunk; });
            response.on('end', () => {
                const result = {
                    status: response.statusCode,
                    headers: response.headers,
                    body
                };
                if (response.statusCode >= 200 && response.statusCode < 300) resolve(result);
                else reject(new Error(`OSS 上传失败 (${response.statusCode}): ${body.slice(0, 300)}`));
            });
        });
        req.on('error', reject);
        req.write(prefixBuffer);
        req.write(filePartBuffer);
        const stream = createReadStream(filePath);
        stream.on('error', error => req.destroy(error));
        stream.on('end', () => req.end(suffixBuffer));
        stream.pipe(req, { end: false });
    });
}

ipcMain.handle('upload-oss-file', (_event, payload) => uploadFileToOss(payload));

async function downloadExportFile(url, target) {
    if (!url) throw new Error('字幕下载地址为空');
    let response;
    try {
        response = await net.fetch(String(url), { redirect: 'follow' });
    } catch (error) {
        console.error('[字幕导出] 下载请求失败:', error);
        throw new Error(`字幕下载请求失败：${error.message || '网络错误'}`);
    }
    if (!response.ok) {
        throw new Error(`字幕下载失败（${response.status}）`);
    }
    const bytes = Buffer.from(await response.arrayBuffer());
    writeFileSync(target, bytes);
}

function resolveFontsDir(fontsDir) {
    const candidates = [
        fontsDir,
        join(app.getAppPath(), 'public', 'fonts'),
        join(process.cwd(), 'public', 'fonts'),
        join(__dirname, '../../public/fonts'),
        join(process.resourcesPath || '', 'app.asar.unpacked/public/fonts'),
        join(process.resourcesPath || '', 'public/fonts')
    ].filter(Boolean);
    const resolved = candidates.find(candidate => existsSync(candidate) && require('fs').readdirSync(candidate).some(name => /\.(ttf|otf|ttc)$/i.test(name))) || '';
    console.log('[导出] 字体目录候选:', candidates);
    console.log('[导出] 使用字体目录:', resolved || '未找到');
    return resolved;
}

ipcMain.handle('get-fonts-dir', () => resolveFontsDir(''));
function getExportOutputPath(projectId, materialName, taskId) {
    const projectDir = join(app.getPath('userData'), String(projectId));
    const exportDir = join(projectDir, 'export');
    const id = String(taskId).replace(/[^\w.-]/g, '_');
    const safeMaterialName = String(materialName || id).replace(/[\\/:*?"<>|]/g, '_').replace(/\.[^.]+$/, '') || id;
    const outputPath = join(exportDir, `${safeMaterialName}-export.mp4`);
    console.log('[导出] 输出路径:', outputPath);
    return outputPath;
}

ipcMain.handle('open-export-folder', (_event, projectId) => {
    const dir = join(app.getPath('userData'), String(projectId), 'export');
    mkdirSync(dir, { recursive: true });
    return shell.openPath(dir);
});

ipcMain.handle('check-exported-video', (_event, { taskId, projectId, materialName }) => {
    const outputPath = getExportOutputPath(projectId, materialName, taskId);
    return { exists: existsSync(outputPath), path: outputPath };
});

ipcMain.handle('export-burn-video', async (event, payload) => {
    try {
        return await exportBurnVideo(event, payload);
    } catch (error) {
        console.error('[导出] 任务失败:', { taskId: payload.taskId, materialName: payload.materialName, error });
        const owner = BrowserWindow.fromWebContents(event.sender);
        const options = {
            type: 'error',
            title: '视频导出失败',
            message: `视频导出失败：${payload.materialName || payload.taskId}`,
            detail: `${error.message || String(error)}\n\n日志文件：${logPath}`,
            buttons: ['关闭', '打开日志文件夹'],
            defaultId: 0,
            cancelId: 0,
            noLink: true
        };
        try {
            const result = owner && !owner.isDestroyed()
                ? await dialog.showMessageBox(owner, options)
                : await dialog.showMessageBox(options);
            if (result.response === 1) {
                mkdirSync(logsDir, { recursive: true });
                const openError = await shell.openPath(logsDir);
                if (openError) console.error('[日志] 打开目录失败:', openError);
            }
        } catch (dialogError) {
            console.error('[导出] 显示错误弹窗失败:', dialogError);
        }
        throw error;
    }
});

async function exportBurnVideo(event, { taskId, projectId, materialName, videoUrl, audioUrl, subtitleUrl, fontsDir }) {
    const projectDir = join(app.getPath('userData'), String(projectId));
    const dir = join(projectDir, 'downloadfiles');
    const exportDir = join(projectDir, 'export');
    mkdirSync(dir, { recursive: true });
    mkdirSync(exportDir, { recursive: true });
    const id = String(taskId).replace(/[^\w.-]/g, '_');
    const extFromUrl = (value, fallback) => {
        try {
            const pathname = new URL(value).pathname;
            const ext = extname(pathname);
            return ext && ext.length <= 6 ? ext : fallback;
        } catch (error) {
            return fallback;
        }
    };
    const videoPath = join(dir, `${id}${extFromUrl(videoUrl, '.mp4')}`);
    const audioPath = join(dir, `${id}${extFromUrl(audioUrl, '.mp3')}`);
    const subtitlePath = join(dir, `${id}${extFromUrl(subtitleUrl, '.ass')}`);
    const outputPath = getExportOutputPath(projectId, materialName, taskId);
    const temporaryOutputPath = `${outputPath}.part`;
    if (existsSync(outputPath)) {
        console.log('[导出] 已存在导出视频，直接标记成功:', outputPath);
        return { path: outputPath, alreadyExported: true };
    }
    if (!videoUrl || !audioUrl || !subtitleUrl) throw new Error('缺少 burnAssUrl、burnAudioUrl 或 burnMuteVideoUrl');
    console.log('[导出] 下载目录:', dir);
    console.log('[导出] 视频下载路径:', videoPath);
    console.log('[导出] 音频下载路径:', audioPath);
    console.log('[导出] 字幕下载路径:', subtitlePath);
    const downloads = [
        { url: videoUrl, target: videoPath, name: '视频' },
        { url: audioUrl, target: audioPath, name: '音频' },
        { url: subtitleUrl, target: subtitlePath, name: '字幕' }
    ].filter(item => {
        if (existsSync(item.target)) {
            console.log(`[导出] ${item.name}已存在，跳过下载:`, item.target);
            return false;
        }
        return true;
    });
    if (downloads.length) {
        try {
            await Promise.all(downloads.map(item => downloadExportFile(item.url, item.target)));
            console.log('[导出] 文件下载完成:', { videoPath, audioPath, subtitlePath });
        } catch (error) {
            console.error('[导出] 文件下载失败:', error && error.message);
            throw new Error('文件下载失败');
        }
    } else {
        console.log('[导出] 所有素材均已存在，直接开始压制');
    }
    event.sender.send('export-download-complete', taskId);
    const escapeFilterPath = value => String(value)
        .replace(/\\/g, '/')
        .replace(/:/g, '\\\\:')
        .replace(/ /g, '\\\\ ')
        .replace(/'/g, "\\\\'");
    const escapedSubtitle = escapeFilterPath(subtitlePath);
    const resolvedFontsDir = resolveFontsDir(fontsDir);
    const escapedFontsDir = resolvedFontsDir ? escapeFilterPath(resolvedFontsDir) : '';
    const filter = `[0:v]noise=alls=2:allf=t,eq=brightness=0.003:contrast=1.002,scale=iw+4:ih+4,crop=iw-4:ih-4:2:2,subtitles=filename=${escapedSubtitle}${escapedFontsDir ? `:fontsdir=${escapedFontsDir}` : ''}[vout]`;
    if (existsSync(temporaryOutputPath)) unlinkSync(temporaryOutputPath);
    const args = ['-hide_banner', '-v', 'info', '-stats', '-y', '-i', videoPath, '-i', audioPath, '-filter_complex', filter, '-map', '[vout]', '-c:v', 'libx264', '-crf', '22', '-preset', 'faster', '-map', '1:a', '-c:a', 'copy', '-map_metadata', '-1', '-f', 'mp4', temporaryOutputPath];
    console.log('[导出] 开始压制:', { taskId, command: ffmpegPath, args, outputPath });
    await new Promise((resolve, reject) => {
        const child = spawn(ffmpegPath, args);
        let stderr = '';
        child.stderr.on('data', chunk => { stderr += chunk.toString(); });
        child.on('error', error => {
            console.error('[导出] FFmpeg 启动失败:', error);
            reject(error);
        });
        child.on('close', code => {
            if (code === 0) {
                console.log('[导出] FFmpeg 压制完成:', outputPath);
                resolve();
            } else {
                console.error('[导出] FFmpeg 压制失败:', {
                    exitCode: code,
                    command: ffmpegPath,
                    args,
                    stderr
                });
                reject(new Error(`压制失败 (退出码 ${code})\n${stderr || 'FFmpeg 未返回错误详情'}`));
            }
        });
    });
    renameSync(temporaryOutputPath, outputPath);
    console.log('[导出] 临时文件已重命名为正式视频:', outputPath);
    return { path: outputPath };
}

// 微信扫码登录：桌面端无法读取跨域 iframe 的跳转地址，改为在主进程拦截
// 授权回调地址的跳转，把 code / state 通过 IPC 交给渲染进程完成登录。
let wechatRedirectPrefix = '';
let wechatWebRequestHooked = false;

function parseWechatCallbackUrl(url) {
    try {
        const searchParams = new URL(url).searchParams;
        const code = searchParams.get('code');
        if (!code) return null;
        return { code, state: searchParams.get('state') || '' };
    } catch {
        return null;
    }
}

function hookWechatRedirect(redirectUri) {
    wechatRedirectPrefix = redirectUri;
    if (wechatWebRequestHooked) return;
    wechatWebRequestHooked = true;
    session.defaultSession.webRequest.onBeforeRequest((details, callback) => {
        if (!wechatRedirectPrefix || !details.url.startsWith(wechatRedirectPrefix)) {
            callback({});
            return;
        }
        const payload = parseWechatCallbackUrl(details.url);
        callback({ cancel: true });
        if (!payload) return;
        BrowserWindow.getAllWindows().forEach(win => {
            if (!win.isDestroyed()) win.webContents.send('wechat-login-code', payload);
        });
    });
}

ipcMain.handle('wechat-set-redirect-uri', (_event, redirectUri) => {
    if (!redirectUri) return false;
    hookWechatRedirect(String(redirectUri));
    return true;
});

// 微信登录页有两种视图：二维码视图(qr) 与扫码后的授权视图(quick)，内容高度不同。
// 主进程可跨域读取 iframe 内容，据此通知渲染进程切换展示区域，使两者都居中/贴合。
let wechatFrameWatchTimer = null;
let wechatFrameState = 'unknown';

function stopWechatFrameWatch() {
    if (wechatFrameWatchTimer) {
        clearInterval(wechatFrameWatchTimer);
        wechatFrameWatchTimer = null;
    }
    wechatFrameState = 'unknown';
}

async function detectWechatFrameState(webContents) {
    let frames = [];
    try {
        frames = (webContents.mainFrame?.framesInSubtree || []).filter(frame => {
            try {
                return /open\.weixin\.qq\.com\/connect\/qrconnect/i.test(frame.url || '');
            } catch {
                return false;
            }
        });
    } catch {
        return 'unknown';
    }
    for (const frame of frames) {
        try {
            const state = await frame.executeJavaScript(`(() => {
                // 微信页面里存在隐藏模板(#tpl_for_page)的同名节点，必须取实际有布局高度的可见节点
                const visible = (sel) => Array.from(document.querySelectorAll(sel)).some((el) => {
                    const style = getComputedStyle(el);
                    if (style.display === 'none' || style.visibility === 'hidden') return false;
                    const rect = el.getBoundingClientRect();
                    return rect.width > 0 && rect.height > 0;
                });
                if (visible('.js_quick_login')) return 'quick';
                if (visible('.js_normal_login')) return 'qr';
                return 'qr';
            })()`);
            if (state === 'quick' || state === 'qr') return state;
        } catch {
            // 页面尚未就绪，稍后重试
        }
    }
    return 'unknown';
}

function startWechatFrameWatch(webContents) {
    stopWechatFrameWatch();
    wechatFrameWatchTimer = setInterval(async () => {
        if (!webContents || webContents.isDestroyed()) {
            stopWechatFrameWatch();
            return;
        }
        const state = await detectWechatFrameState(webContents);
        if (webContents.isDestroyed()) return;
        if (state !== wechatFrameState) {
            wechatFrameState = state;
            if (state === 'qr' || state === 'quick') {
                console.log('[微信登录] iframe 视图:', state);
                webContents.send('wechat-frame-state', state);
            }
        }
    }, 800);
}

ipcMain.handle('wechat-frame-watch', (event, enable) => {
    if (enable) {
        startWechatFrameWatch(event.sender);
    } else {
        stopWechatFrameWatch();
    }
    return true;
});

// ============ 应用更新（检查 → 下载 → 启动安装器） ============
// 简单流程：服务端返回下载地址与安装方式 → 主进程下载安装包到本地 → 校验大小 → 安装并重启。
// mac：挂载 .dmg 后退出旧应用，自动替换 /Applications 中的 .app 并启动新版本。
// win：NSIS 安装器静默安装（installMode = silent），装完自动拉起新版本并退出当前进程。
const updateDir = () => join(app.getPath('userData'), 'updates');

function sanitizeFileName(name, fallback) {
    const value = String(name || '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').trim();
    return value || fallback;
}

// 安装方式由服务端下发（installMode），缺省按平台兜底
function resolveInstallMode(requested) {
    const value = String(requested || '').trim().toLowerCase();
    if (value === 'silent' || value === 'open') return value;
    return process.platform === 'win32' ? 'silent' : 'open';
}

// 静默升级参数：
//   /S           NSIS 静默模式，不弹任何界面
//   --updated    标记为升级：保留用户数据，安装器会等待并关闭仍在运行的旧进程
//   --force-run  安装完成后自动启动新版本（assisted 安装器仅在静默 + 该参数时自动拉起）
let windowsSilentInstallerLaunched = false;

function launchWindowsSilentInstaller(installerPath) {
    if (windowsSilentInstallerLaunched) return Promise.resolve();
    windowsSilentInstallerLaunched = true;
    return new Promise((resolve, reject) => {
        const child = spawn(installerPath, ['/S', '--updated', '--force-run'], {
            detached: true,
            stdio: 'ignore'
        });
        child.once('error', error => {
            windowsSilentInstallerLaunched = false;
            reject(error);
        });
        child.once('spawn', () => {
            child.unref();
            console.log('[更新] 已启动 Windows 静默安装器:', installerPath);
            resolve();
        });
    });
}

function sendUpdateProgress(sender, payload) {
    if (!sender || sender.isDestroyed()) return;
    sender.send('app-update-progress', payload);
}

// 只允许 https，开发调试时放行本机 http
function isTrustedUpdateUrl(value) {
    try {
        const url = new URL(String(value));
        if (url.protocol === 'https:') return true;
        return url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname);
    } catch {
        return false;
    }
}

const MAC_REPLACE_SCRIPT = [
    '#!/bin/sh',
    'OLD_PID="$1"',
    'NEW_APP="$2"',
    'TARGET_APP="$3"',
    'MOUNT_POINT="$4"',
    'LOG_FILE="$5"',
    'echo "[$(date)] 等待旧版本退出 old_pid=$OLD_PID target=$TARGET_APP" >> "$LOG_FILE"',
    'i=0',
    'while kill -0 "$OLD_PID" 2>/dev/null; do',
    '  i=$((i + 1))',
    '  if [ "$i" -ge 100 ]; then break; fi',
    '  sleep 0.2',
    'done',
    'sleep 0.5',
    'BACKUP="${TARGET_APP}.old.$$"',
    'MOVE_OK=1',
    'if [ -d "$TARGET_APP" ] && ! mv "$TARGET_APP" "$BACKUP" 2>>"$LOG_FILE"; then',
    '  MOVE_OK=0',
    'fi',
    'if [ "$MOVE_OK" = "1" ] && [ -d "$NEW_APP" ]; then',
    '  ditto "$NEW_APP" "$TARGET_APP" 2>>"$LOG_FILE" || cp -R "$NEW_APP" "$TARGET_APP" 2>>"$LOG_FILE"',
    'fi',
    'if [ "$MOVE_OK" != "1" ] || [ ! -d "$TARGET_APP/Contents" ]; then',
    '  echo "替换失败，恢复旧应用并打开挂载目录供手动安装" >> "$LOG_FILE"',
    '  if [ -d "$BACKUP" ] && [ ! -d "$TARGET_APP" ]; then mv "$BACKUP" "$TARGET_APP" 2>>"$LOG_FILE"; fi',
    '  /usr/bin/open "$MOUNT_POINT" >> "$LOG_FILE" 2>&1',
    '  exit 1',
    'fi',
    'rm -rf "$BACKUP" 2>>"$LOG_FILE"',
    'hdiutil detach "$MOUNT_POINT" -force -quiet 2>>"$LOG_FILE"',
    'sleep 0.5',
    '/usr/bin/open -n "$TARGET_APP" >> "$LOG_FILE" 2>&1',
    'echo "[$(date)] 替换完成并启动新版本" >> "$LOG_FILE"',
    ''
].join('\n');

function mountMacDmg(dmgPath) {
    const existingVolumes = new Set(readdirSync('/Volumes'));
    let output = '';
    try {
        output = execFileSync('/usr/bin/hdiutil', ['attach', '-nobrowse', '-noautoopen', dmgPath], {
            encoding: 'utf8',
            timeout: 30000
        });
    } catch (error) {
        throw new Error(`无法挂载更新包：${error.message}`);
    }
    const match = output.match(/(\/Volumes\/.+)$/m);
    if (match) return match[1].trim();
    const added = readdirSync('/Volumes').find(name => !existingVolumes.has(name));
    if (added) return join('/Volumes', added);
    throw new Error('无法定位更新包挂载目录');
}

function findMacAppInVolume(mountPoint) {
    const entries = readdirSync(mountPoint);
    const direct = entries.find(name =>
        /\.app$/i.test(name) && statSync(join(mountPoint, name)).isDirectory()
    );
    if (direct) return join(mountPoint, direct);
    for (const name of entries) {
        const sub = join(mountPoint, name);
        try {
            if (!statSync(sub).isDirectory()) continue;
            const nested = readdirSync(sub).find(child =>
                /\.app$/i.test(child) && statSync(join(sub, child)).isDirectory()
            );
            if (nested) return join(sub, nested);
        } catch { /* ignore */ }
    }
    return '';
}

function resolveMacTargetAppPath() {
    const match = String(process.execPath).match(/^(.+\.app)\/Contents\/MacOS\//);
    if (match && existsSync(match[1])) return match[1];
    return `/Applications/${appName}.app`;
}

function startMacReplaceAndRelaunch({ mountPoint, newAppPath, targetAppPath }) {
    const dir = updateDir();
    mkdirSync(dir, { recursive: true });
    const scriptPath = join(dir, 'mac-replace.sh');
    const logFile = join(dir, 'mac-replace.log');
    writeFileSync(scriptPath, MAC_REPLACE_SCRIPT, { mode: 0o755 });
    const child = spawn('/bin/sh', [
        scriptPath,
        String(process.pid),
        newAppPath,
        targetAppPath,
        mountPoint,
        logFile
    ], { detached: true, stdio: 'ignore' });
    child.unref();
    console.log('[更新] 已安排 macOS 自动替换并重启:', { newAppPath, targetAppPath, mountPoint, logFile });
}

async function downloadAndInstall(event, payload) {
    const { url, fileName, size, installMode } = payload || {};
    if (!url) throw new Error('更新包地址为空');
    if (!isTrustedUpdateUrl(url)) throw new Error('更新包地址不合法');

    const dir = updateDir();
    mkdirSync(dir, { recursive: true });
    const fallbackName = process.platform === 'darwin' ? 'qianyin-update.dmg' : 'qianyin-update.exe';
    const target = join(dir, sanitizeFileName(fileName, fallbackName));
    const partFile = `${target}.part`;
    const fsPromises = require('fs').promises;

    let received = 0;
    let fileStream = null;
    try {
        const response = await net.fetch(String(url), { redirect: 'follow' });
        if (!response.ok) throw new Error(`更新包下载失败（${response.status}）`);
        if (!response.body) throw new Error('更新包内容为空');

        const total = Number(size) || Number(response.headers.get('content-length')) || 0;
        fileStream = createWriteStream(partFile);
        const reader = response.body.getReader();
        let lastReport = 0;

        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            const chunk = Buffer.from(value);
            received += chunk.length;
            if (!fileStream.write(chunk)) {
                await new Promise(resolve => fileStream.once('drain', resolve));
            }
            const now = Date.now();
            if (now - lastReport > 200) {
                lastReport = now;
                sendUpdateProgress(event.sender, {
                    received,
                    total,
                    percent: total > 0 ? Math.min(99, Math.round((received / total) * 100)) : 0
                });
            }
        }
        await new Promise(resolve => fileStream.end(resolve));
        fileStream = null;

        // 完整性校验：实际收到的字节数必须与预期大小完全一致（过大说明文件不匹配，过小说明下载被截断）
        if (total > 0 && received !== total) throw new Error('更新包下载不完整，请重试');

        await fsPromises.rm(target, { force: true }).catch(() => {});
        await fsPromises.rename(partFile, target);
        sendUpdateProgress(event.sender, { received, total: received, percent: 100 });
        console.log('[更新] 下载完成:', target);

        const mode = resolveInstallMode(installMode);
        if (process.platform === 'darwin' && app.isPackaged) {
            const mountPoint = mountMacDmg(target);
            try {
                const newAppPath = findMacAppInVolume(mountPoint);
                if (!newAppPath) throw new Error('更新包中未找到应用程序');
                const targetAppPath = resolveMacTargetAppPath();
                startMacReplaceAndRelaunch({ mountPoint, newAppPath, targetAppPath });
                // 给 IPC 回包留出时间后退出；独立脚本等待旧进程结束后替换并启动新版本
                setTimeout(() => app.quit(), 800);
                return { installed: true, mode, restarting: true };
            } catch (error) {
                try { execFileSync('/usr/bin/hdiutil', ['detach', mountPoint, '-quiet']); } catch { /* ignore */ }
                throw error;
            }
        }

        if (mode === 'silent' && process.platform === 'win32') {
            await launchWindowsSilentInstaller(target);
            // 给 IPC 回包留出时间后退出；安装器会接管进程关闭与文件替换，装完自动拉起新版本
            setTimeout(() => app.quit(), 800);
            return { installed: true, mode };
        }

        const openError = await shell.openPath(target);
        if (openError) throw new Error(`无法打开安装包：${openError}`);
        return { installed: true, mode };
    } catch (error) {
        if (fileStream) {
            try { fileStream.destroy(); } catch { /* ignore */ }
        }
        await fsPromises.rm(partFile, { force: true }).catch(() => {});
        console.error('[更新] 下载安装失败:', { url, error });
        throw error;
    }
}

ipcMain.handle('app-get-update-runtime', () => ({
    version: app.getVersion(),
    platform: process.platform,
    arch: process.arch,
    packaged: app.isPackaged,
    locale: app.getLocale()
}));

ipcMain.handle('app-download-and-install', (event, payload) => downloadAndInstall(event, payload));

// 应用菜单只保留一个「偏好设置」，其中仅提供「检查更新」
function buildAppMenu() {
    // Electron 就绪时会用默认进程名覆盖之前设置的 app.name，这里重新设置，
    // 使 macOS 菜单栏左上角显示「千音传译」而不是 Electron
    app.setName(appName);
    // 菜单栏仅在 macOS 系统顶栏显示；Windows 下移除应用菜单，避免菜单项出现在窗口内容顶部
    if (process.platform !== 'darwin') {
        Menu.setApplicationMenu(null);
        return;
    }
    const template = [
        {
            label: appName,
            submenu: [
                {
                    label: '检查更新',
                    click: () => {
                        BrowserWindow.getAllWindows().forEach(win => {
                            if (!win.isDestroyed()) win.webContents.send('app-check-update', { manual: true, source: 'menu' });
                        });
                    }
                }
            ]
        },
        {
            label: '编辑',
            submenu: [
                { role: 'undo' },
                { role: 'redo' },
                { type: 'separator' },
                { role: 'cut' },
                { role: 'copy' },
                { role: 'paste' },
                { role: 'pasteAndMatchStyle' },
                { role: 'delete' },
                { role: 'selectAll' }
            ]
        }
    ];
    Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createWindow() {
    const mainWindow = new BrowserWindow({
        width: 1600,
        height: 1200,
        title: appName,
        icon: appIconPath,
        autoHideMenuBar: process.platform !== 'darwin',
        webPreferences: {
            preload: join(__dirname, '../preload/index.js'),
            nodeIntegration: true,
            contextIsolation: true,
        },
    });

    // Keep the native window title branded in both packaged and development builds.
    mainWindow.on('page-title-updated', (event) => {
        event.preventDefault();
        mainWindow.setTitle(appName);
    });
    mainWindow.setTitle(appName);

    // 右键上下文菜单：剪切/复制/粘贴/全选，使窗口内容支持复制
    const contextMenu = Menu.buildFromTemplate([
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
        { type: 'separator' },
        { role: 'reload' },
        {
            label: '开发者工具',
            accelerator: process.platform === 'darwin' ? 'Alt+Command+I' : 'F12',
            click: () => mainWindow.webContents.toggleDevTools()
        }
    ]);
    mainWindow.webContents.on('context-menu', (event) => {
        event.preventDefault();
        contextMenu.popup({ window: mainWindow });
    });

    mainWindow.webContents.on('preload-error', (_event, preloadPath, error) => {
        console.error('[窗口] 预加载脚本失败:', { preloadPath, error });
    });
    mainWindow.webContents.on('did-fail-load', (_event, code, description, url) => {
        console.error('[窗口] 页面加载失败:', { code, description, url });
    });
    mainWindow.webContents.on('render-process-gone', (_event, details) => {
        console.error('[窗口] 渲染进程退出:', details);
    });
    mainWindow.webContents.once('did-finish-load', () => {
        // 启动后静默检查一次更新，避免和页面加载抢带宽
        setTimeout(() => {
            mainWindow.webContents.send('app-check-update', { manual: false, source: 'startup' });
        }, 5000);
    });
    // 菜单精简后不再有系统默认项，这里补齐常用快捷键
    mainWindow.webContents.on('before-input-event', (event, input) => {
        if (input.type !== 'keyDown' || input.alt) return;
        const hasCmdKey = process.platform === 'darwin' ? input.meta : input.control;
        if (!hasCmdKey) return;
        const key = (input.key || '').toLowerCase();
        if (key === 'q') {
            event.preventDefault();
            app.quit();
        } else if (key === 'w') {
            event.preventDefault();
            mainWindow.close();
        }
    });
    if (process.env.NODE_ENV === 'development') {
        mainWindow.loadURL('http://localhost:8080');
        mainWindow.webContents.openDevTools();
    } else {
        mainWindow.loadFile(join(__dirname, '../../dist/index.html'));
    }
}

if (hasSingleInstanceLock) {
    app.whenReady().then(() => {
        if (process.platform === 'darwin' && app.dock) {
            app.dock.setIcon(appIconPath);
        }
        createWindow();
        buildAppMenu();
    });
    app.on('window-all-closed', () => {
        if (process.platform !== 'darwin') app.quit();
    });
    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
}

ipcMain.handle('get-app-version', () => app.getVersion());
ipcMain.handle('get-video-codec', async (_event, filePath) => {
    if (!filePath || !existsSync(filePath)) throw new Error('找不到视频文件');
    return new Promise((resolve, reject) => {
        const process = spawn(ffmpegPath, ['-hide_banner', '-i', filePath, '-map', '0:v:0', '-c:v', 'copy', '-f', 'null', '-']);
        let output = '';
        process.stderr.on('data', chunk => { output += chunk.toString(); });
        process.on('error', reject);
        process.on('close', () => {
            const match = output.match(/Video:\s*([^,\s]+)/i);
            if (match) return resolve(match[1].toLowerCase());
            reject(new Error(`无法识别视频编码: ${output.slice(-500)}`));
        });
    });
});

// 将上传的视频复制到应用专属目录，而不是只保存短暂的 blob URL。
ipcMain.handle('cache-video', async (_event, { id, name, size, duration, sourcePath, bytes, thumbnail }) => {
    const dir = cacheDir();
    mkdirSync(dir, { recursive: true });
    const safeName = `${id}-${String(name || 'video').replace(/[^\w.\-\u4e00-\u9fa5]/g, '_')}`;
    const target = join(dir, safeName);

    if (sourcePath) {
        await new Promise((resolve, reject) => copyFile(sourcePath, target, error => error ? reject(error) : resolve()));
    } else if (bytes) {
        writeFileSync(target, Buffer.from(bytes));
    } else {
        throw new Error('无法读取视频文件');
    }

    const item = { id, name, size, duration, path: target, thumbnail: thumbnail || '' };
    const items = readCacheIndex().filter(video => video.id !== id);
    items.push(item);
    saveCacheIndex(items);
    return { ...item, fileUrl: pathToFileURL(target).href };
});

ipcMain.handle('get-cached-videos', () => readCacheIndex()
    .filter(video => existsSync(video.path))
    .map(video => ({ ...video, fileUrl: pathToFileURL(video.path).href })));

ipcMain.handle('split-video-audio', async (_event, { sourcePath, id, extension }) => {
    if (!sourcePath || !existsSync(sourcePath)) throw new Error('找不到待处理的视频文件');
    const dir = join(app.getPath('temp'), 'qianyin-media', String(id));
    mkdirSync(dir, { recursive: true });
    const mutePath = join(dir, 'video-mute.mp4');
    const audioPath = join(dir, 'audio.m4a');

    await new Promise((resolve, reject) => {
        const process = spawn(ffmpegPath, [
            '-y', '-i', sourcePath,
            '-map', '0:v:0', '-an', '-c:v', 'copy', mutePath,
            '-map', '0:a:0?', '-vn', '-c:a', 'aac', '-b:a', '192k', '-ac', '1', audioPath
        ]);
        let error = '';
        process.stderr.on('data', chunk => { error += chunk.toString(); });
        process.on('error', reject);
        process.on('close', code => code === 0 ? resolve() : reject(new Error(`FFmpeg 处理失败: ${error.slice(-500)}`)));
    });

    return { mutePath, audioPath };
});

ipcMain.handle('remove-cached-video', (_event, id) => {
    const items = readCacheIndex();
    const target = items.find(video => video.id === id);
    if (target?.path && existsSync(target.path)) {
        try { rmSync(target.path, { force: true }); } catch (error) { console.error('删除视频缓存文件失败', error); }
    }
    saveCacheIndex(items.filter(video => video.id !== id));
    return true;
});

ipcMain.handle('write-temp-file', (_event, { fileName, bytes }) => {
    const dir = join(app.getPath('temp'), 'qianyin-media', 'thumbnails');
    mkdirSync(dir, { recursive: true });
    const safeName = String(fileName || 'thumbnail.jpg').replace(/[^\\w.\\-]/g, '_');
    const filePath = join(dir, `${Date.now()}-${Math.random().toString(36).slice(2)}-${safeName}`);
    writeFileSync(filePath, Buffer.from(bytes));
    return filePath;
});

const subtitleFolder = () => join(app.getPath('userData'), '字幕提取与翻译');

ipcMain.handle('save-erase-video', async (_event, { fileName, url }) => {
    if (!url) throw new Error('视频下载地址为空');
    const dir = join(app.getPath('userData'), '字幕与水印擦除');
    mkdirSync(dir, { recursive: true });
    const safeName = String(fileName || '未命名_擦除后.mp4')
        .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_');
    const filePath = join(dir, safeName);
    const tempPath = `${filePath}.${require('crypto').randomUUID()}.part`;
    const { Readable } = require('stream');
    const { pipeline } = require('stream/promises');
    const { createWriteStream, promises: fs } = require('fs');
    try {
        const response = await net.fetch(String(url), { redirect: 'follow' });
        if (!response.ok) throw new Error(`视频下载失败（${response.status}）`);
        if (!response.body) throw new Error('视频下载内容为空');
        await pipeline(Readable.fromWeb(response.body), createWriteStream(tempPath));
        await fs.rename(tempPath, filePath);
        return { filePath, folderPath: dir };
    } catch (error) {
        await fs.rm(tempPath, { force: true }).catch(() => {});
        console.error('[擦除视频导出] 下载失败:', error);
        throw new Error(`视频导出失败：${error.message || '网络错误'}`);
    }
});

ipcMain.handle('save-audio-remove-video', async (_event, { fileName, url }) => {
    if (!url) throw new Error('视频下载地址为空');
    const dir = join(app.getPath('userData'), '视频去背景音');
    mkdirSync(dir, { recursive: true });
    const safeName = String(fileName || '未命名_去背景音.mp4')
        .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_');
    const filePath = join(dir, safeName);
    const tempPath = `${filePath}.${require('crypto').randomUUID()}.part`;
    const { Readable } = require('stream');
    const { pipeline } = require('stream/promises');
    const { createWriteStream, promises: fs } = require('fs');
    try {
        const response = await net.fetch(String(url), { redirect: 'follow' });
        if (!response.ok) throw new Error(`视频下载失败（${response.status}）`);
        if (!response.body) throw new Error('视频下载内容为空');
        await pipeline(Readable.fromWeb(response.body), createWriteStream(tempPath));
        await fs.rename(tempPath, filePath);
        return { filePath, folderPath: dir };
    } catch (error) {
        await fs.rm(tempPath, { force: true }).catch(() => {});
        console.error('[去背景音视频导出] 下载失败:', error);
        throw new Error(`视频导出失败：${error.message || '网络错误'}`);
    }
});

ipcMain.handle('save-subtitle-file', async (_event, { fileName, url, bytes }) => {
    const dir = subtitleFolder();
    mkdirSync(dir, { recursive: true });
    const safeName = String(fileName || 'subtitle.srt')
        .split('')
        .map(char => '<>:"/\\\\|?*'.includes(char) || char.charCodeAt(0) < 32 ? '_' : char)
        .join('');
    const filePath = join(dir, safeName);
    if (url) {
        await downloadExportFile(url, filePath);
    } else {
        writeFileSync(filePath, Buffer.from(bytes || []));
    }
    return { filePath, folderPath: dir };
});

ipcMain.handle('open-subtitle-folder', () => {
    const dir = subtitleFolder();
    mkdirSync(dir, { recursive: true });
    return shell.openPath(dir);
});

ipcMain.handle('open-subtitle-files', (_event, filePaths) => {
    const paths = Array.isArray(filePaths) ? filePaths.filter(filePath => filePath && existsSync(filePath)) : [];
    paths.forEach(filePath => shell.showItemInFolder(filePath));
    return paths;
});

// 用系统默认浏览器打开外部链接（公告/教程/API 文档跳转）
ipcMain.handle('open-external', async (_event, url) => {
    const target = typeof url === 'string' ? url.trim() : '';
    if (!/^https?:\/\//i.test(target)) throw new Error('链接地址不合法');
    await shell.openExternal(target);
    return true;
});

ipcMain.handle('read-temp-file', (_event, filePath) => {
    if (!filePath || !existsSync(filePath)) throw new Error('找不到处理后的文件');
    return new Uint8Array(readFileSync(filePath));
});

ipcMain.handle('read-file-bytes', (_event, filePath) => {
    if (!filePath || !existsSync(filePath)) throw new Error('找不到缓存视频文件');
    return new Uint8Array(readFileSync(filePath));
});

ipcMain.handle('remove-temp-files', (_event, paths) => {
    (paths || []).forEach(filePath => {
        if (filePath && existsSync(filePath)) rmSync(filePath, { force: true });
    });
    return true;
});

