/**
 * 预生成 JASSUB 的静态资源：
 * 1. 把 wasm 和 emscripten 胶水脚本原样复制到 public/jassub/wasm；
 * 2. 把 JASSUB 的 worker 入口单独打成一个自包含的单文件 worker。
 *
 * 不能直接用 JASSUB 默认的 `new Worker(new URL(...))`：在 Vue CLI 开发模式下
 * webpack 会把 worker 的依赖拆成额外 chunk，worker 内部再用 importScripts 加载时
 * 会把 publicPath（js/）和 chunk 路径里的 js/ 拼成 /js/js/... 导致 NetworkError。
 */
const path = require('path')
const fs = require('fs')
const webpack = require('webpack')

const projectRoot = path.resolve(__dirname, '..')
const jassubDist = path.join(projectRoot, 'node_modules', 'jassub', 'dist')
const publicDir = path.join(projectRoot, 'public', 'jassub')
const wasmDir = path.join(publicDir, 'wasm')

function copyWasmAssets() {
    fs.mkdirSync(wasmDir, { recursive: true })
    const files = [
        'jassub-worker.wasm',
        'jassub-worker-modern.wasm',
        'jassub-worker.js',
        'jassub-worker-modern.js'
    ]
    for (const file of files) {
        const source = path.join(jassubDist, 'wasm', file)
        if (!fs.existsSync(source)) {
            throw new Error(`JASSUB 资源不存在，请先安装依赖: ${source}`)
        }
        fs.copyFileSync(source, path.join(wasmDir, file))
    }
}

function buildWorker() {
    const entry = path.join(jassubDist, 'worker', 'worker.js')
    if (!fs.existsSync(entry)) {
        throw new Error(`JASSUB worker 入口不存在，请先安装依赖: ${entry}`)
    }
    // 清理上一次构建可能留下的异步 chunk。
    for (const file of fs.readdirSync(publicDir)) {
        if (/\.worker\.js$/.test(file)) fs.unlinkSync(path.join(publicDir, file))
    }
    const config = {
        mode: 'production',
        target: 'webworker',
        devtool: false,
        entry,
        output: {
            path: publicDir,
            filename: 'worker.js',
            globalObject: 'self',
            publicPath: ''
        },
        resolve: {
            modules: [path.join(projectRoot, 'node_modules'), 'node_modules']
        },
        module: {
            rules: [
                { test: /\.m?js$/, resolve: { fullySpecified: false } }
            ]
        },
        optimization: {
            minimize: true,
            splitChunks: false,
            runtimeChunk: false
        },
        plugins: [
            // 把 lfa-ponyfill 动态 import 的字体 JSON 也合进同一个 worker，
            // 保证运行时不再有额外 chunk / importScripts。
            new webpack.optimize.LimitChunkCountPlugin({ maxChunks: 1 })
        ],
        performance: { hints: false }
    }

    return new Promise((resolve, reject) => {
        webpack(config, (error, stats) => {
            if (error) return reject(error)
            if (stats.hasErrors()) {
                const info = stats.toJson({ errors: true, errorDetails: true })
                const message = (info.errors || []).map(item => item.message || item).join('\n\n')
                return reject(new Error(message))
            }
            const size = fs.statSync(path.join(publicDir, 'worker.js')).size
            console.log(`[JASSUB] worker.js 已生成 (${(size / 1024).toFixed(1)} KiB)`)
            resolve()
        })
    })
}

async function main() {
    copyWasmAssets()
    await buildWorker()
    console.log('[JASSUB] wasm/worker 资源已就绪:', publicDir)
}

main().catch(error => {
    console.error('[JASSUB] 生成资源失败:', error)
    process.exitCode = 1
})
