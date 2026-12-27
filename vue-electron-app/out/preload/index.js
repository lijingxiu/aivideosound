<!--created by lq 2026/7/22-->
const { contextBridge, ipcRenderer, webUtils } = require('electron')

contextBridge.exposeInMainWorld('electronAPI', {
    getVersion: () => ipcRenderer.invoke('get-app-version'),
    getUpdateRuntime: () => ipcRenderer.invoke('app-get-update-runtime'),
    downloadAndInstall: (data) => ipcRenderer.invoke('app-download-and-install', data),
    onUpdateProgress: (callback) => {
        const listener = (_event, payload) => callback(payload)
        ipcRenderer.on('app-update-progress', listener)
        return () => ipcRenderer.removeListener('app-update-progress', listener)
    },
    getVideoCodec: (filePath) => ipcRenderer.invoke('get-video-codec', filePath),
    minimize: () => ipcRenderer.send('window-minimize'),
    maximize: () => ipcRenderer.send('window-maximize'),
    close: () => ipcRenderer.send('window-close'),
    getFilePath: (file) => webUtils.getPathForFile(file),
    cacheVideo: (data) => ipcRenderer.invoke('cache-video', data),
    getCachedVideos: () => ipcRenderer.invoke('get-cached-videos'),
    removeCachedVideo: (id) => ipcRenderer.invoke('remove-cached-video', id),
    splitVideoAudio: (data) => ipcRenderer.invoke('split-video-audio', data),
    readTempFile: (filePath) => ipcRenderer.invoke('read-temp-file', filePath),
    writeTempFile: (data) => ipcRenderer.invoke('write-temp-file', data),
    saveSubtitleFile: (data) => ipcRenderer.invoke('save-subtitle-file', data),
    saveEraseVideo: (data) => ipcRenderer.invoke('save-erase-video', data),
    saveAudioRemoveVideo: (data) => ipcRenderer.invoke('save-audio-remove-video', data),
    openSubtitleFolder: () => ipcRenderer.invoke('open-subtitle-folder'),
    openSubtitleFiles: (filePaths) => ipcRenderer.invoke('open-subtitle-files', filePaths),
    readFileBytes: (filePath) => ipcRenderer.invoke('read-file-bytes', filePath),
    removeTempFiles: (paths) => ipcRenderer.invoke('remove-temp-files', paths),
    uploadOssFile: (data) => ipcRenderer.invoke('upload-oss-file', data),
    setWechatRedirectUri: (redirectUri) => ipcRenderer.invoke('wechat-set-redirect-uri', redirectUri),
    watchWechatFrame: (enable) => ipcRenderer.invoke('wechat-frame-watch', enable),
    onWechatFrameState: (callback) => {
        const listener = (_event, state) => callback(state)
        ipcRenderer.on('wechat-frame-state', listener)
        return () => ipcRenderer.removeListener('wechat-frame-state', listener)
    },
    onCheckUpdate: (callback) => {
        const listener = (_event, payload) => callback(payload || { manual: true })
        ipcRenderer.on('app-check-update', listener)
        return () => ipcRenderer.removeListener('app-check-update', listener)
    },
    onWechatLoginCode: (callback) => {
        const listener = (_event, payload) => callback(payload)
        ipcRenderer.on('wechat-login-code', listener)
        return () => ipcRenderer.removeListener('wechat-login-code', listener)
    },
    getFontsDir: () => ipcRenderer.invoke('get-fonts-dir'),
    openExportFolder: (projectId) => ipcRenderer.invoke('open-export-folder', projectId),
    checkExportedVideo: (data) => ipcRenderer.invoke('check-exported-video', data),
    openExternal: (url) => ipcRenderer.invoke('open-external', url),
    exportBurnVideo: (data, onDownloaded) => {
        const listener = (_event, taskId) => {
            if (String(taskId) === String(data.taskId)) {
                ipcRenderer.removeListener('export-download-complete', listener)
                onDownloaded?.()
            }
        }
        ipcRenderer.on('export-download-complete', listener)
        return ipcRenderer.invoke('export-burn-video', data).finally(() => ipcRenderer.removeListener('export-download-complete', listener))
    }
})