#!/usr/bin/env node
/**
 * 下载 Windows x64 版 ffmpeg.exe 到 build/ffmpeg/win-x64/ffmpeg.exe。
 * electron-builder 通过 build.win.extraResources 把它放进安装包的 resources/ffmpeg/ 目录。
 *
 * 之所以单独准备一份：ffmpeg-static 在 npm install 时按当前机器的平台下载二进制，
 * 在 macOS 上执行 Windows 打包时 node_modules 里只有 mach-o 版本，装进 Windows 包会无法执行。
 *
 * 用法: node scripts/fetch-ffmpeg-win.js [--force]
 */
const fs = require('fs');
const path = require('path');
const https = require('https');
const { createGunzip } = require('zlib');
const { pipeline } = require('stream');

const RELEASE_TAG = 'b6.1.1';
const DOWNLOAD_URL = `https://github.com/eugeneware/ffmpeg-static/releases/download/${RELEASE_TAG}/ffmpeg-win32-x64.gz`;
const destDir = path.join(__dirname, '..', 'build', 'ffmpeg', 'win-x64');
const destFile = path.join(destDir, 'ffmpeg.exe');
const MIN_SIZE = 40 * 1024 * 1024;
const force = process.argv.includes('--force');

function request(url, redirects = 0) {
    return new Promise((resolve, reject) => {
        const req = https.get(url, { headers: { 'user-agent': 'electron-ffmpeg-fetcher' } }, res => {
            const { statusCode, headers } = res;
            if (statusCode >= 300 && statusCode < 400 && headers.location) {
                res.resume();
                if (redirects >= 6) return reject(new Error(`重定向次数过多: ${url}`));
                return resolve(request(new URL(headers.location, url).href, redirects + 1));
            }
            if (statusCode !== 200) {
                res.resume();
                return reject(new Error(`下载失败 HTTP ${statusCode}: ${url}`));
            }
            resolve(res);
        });
        req.on('error', reject);
        req.setTimeout(60 * 1000, () => req.destroy(new Error('下载超时')));
    });
}

function isValidPe(file) {
    try {
        if (fs.statSync(file).size < MIN_SIZE) return false;
        const fd = fs.openSync(file, 'r');
        const magic = Buffer.alloc(2);
        fs.readSync(fd, magic, 0, 2, 0);
        fs.closeSync(fd);
        return magic.toString('ascii') === 'MZ';
    } catch (err) {
        return false;
    }
}

async function main() {
    if (!force && isValidPe(destFile)) {
        console.log(`[fetch-ffmpeg-win] 已存在，跳过: ${destFile}`);
        return;
    }
    fs.mkdirSync(destDir, { recursive: true });
    console.log(`[fetch-ffmpeg-win] 下载 ${DOWNLOAD_URL}`);
    const res = await request(DOWNLOAD_URL);
    const tmpFile = `${destFile}.tmp`;
    await new Promise((resolve, reject) => {
        pipeline(res, createGunzip(), fs.createWriteStream(tmpFile), err => err ? reject(err) : resolve());
    });
    if (!isValidPe(tmpFile)) {
        fs.rmSync(tmpFile, { force: true });
        throw new Error('下载内容不是有效的 Windows 可执行文件');
    }
    fs.renameSync(tmpFile, destFile);
    console.log(`[fetch-ffmpeg-win] 完成: ${destFile} (${(fs.statSync(destFile).size / 1024 / 1024).toFixed(1)} MB)`);
}

main().catch(err => {
    console.error('[fetch-ffmpeg-win] 失败:', err.message);
    process.exit(1);
});
