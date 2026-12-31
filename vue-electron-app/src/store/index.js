import Vue from 'vue'
import Vuex from 'vuex'
import { fetchHomeInfo as fetchHomeInfoApi } from '@/api/home'

Vue.use(Vuex)

const AUTH_KEY = 'qianyin_auth'
// 公告每次成功获取首页信息后重新显示，不按公告内容记录关闭状态
const HOME_NOTICE_CLOSED_KEY = 'qianyin_home_notice_closed'

function loadClosedNotice() {
  try {
    return localStorage.getItem(HOME_NOTICE_CLOSED_KEY) || ''
  } catch {
    return ''
  }
}

function normalizeHomeInfo(info) {
  const data = info || {}
  const text = value => (typeof value === 'string' ? value.trim() : '')
  return {
    notice: text(data.notice),
    introUrl: text(data.introUrl),
    apiDocUrl: text(data.apiDocUrl)
  }
}

// 早期版本写入过模拟 token，读取时直接丢弃，避免把假 token 带去接口
const LEGACY_TOKEN_PREFIXES = ['mock-token-', 'test-token-']

function isValidToken(token) {
  if (!token || typeof token !== 'string') return false
  return !LEGACY_TOKEN_PREFIXES.some(prefix => token.startsWith(prefix))
}

function loadAuth() {
  try {
    const raw = localStorage.getItem(AUTH_KEY)
    if (!raw) return null
    const auth = JSON.parse(raw)
    if (!auth || !isValidToken(auth.token)) {
      localStorage.removeItem(AUTH_KEY)
      return null
    }
    return auth
  } catch {
    return null
  }
}

// 首页信息并发保护：路由快速切换时避免重复请求
let homeInfoRequesting = false

export default new Vuex.Store({
  state: {
    user: loadAuth(),
    // 积分明细 / 购买积分弹窗挂在 AppLayout，任意页面都能就地打开，不跳转路由
    pointsDialog: false,
    purchaseDialog: false,
    // 系统-首页信息（公告 / 使用教程 / API 文档地址），进入首页时拉取
    homeInfo: normalizeHomeInfo(null),
    homeInfoLoaded: false,
    noticeClosed: loadClosedNotice()
  },
  getters: {
    isLoggedIn: state => isValidToken(state.user?.token),
    token: state => state.user?.token || '',
    pointLeft: state => Number(state.user?.pointLeft ?? state.user?.points ?? 0),
    pointExpireDate: state => state.user?.pointExpireDate || '',
    homeInfo: state => state.homeInfo,
    introUrl: state => state.homeInfo.introUrl,
    apiDocUrl: state => state.homeInfo.apiDocUrl,
    notice: state => state.homeInfo.notice,
    noticeVisible: state => Boolean(state.homeInfo.notice) && state.noticeClosed !== state.homeInfo.notice
  },
  mutations: {
    SET_HOME_INFO(state, info) {
      state.homeInfo = normalizeHomeInfo(info)
      state.homeInfoLoaded = true
      state.noticeClosed = ''
      try {
        localStorage.removeItem(HOME_NOTICE_CLOSED_KEY)
      } catch (error) {
        // ignore
      }
    },
    // 拉取失败也标记为已请求，避免每次切页面都重复打接口
    SET_HOME_INFO_FAILED(state) {
      state.homeInfoLoaded = true
    },
    SET_NOTICE_CLOSED(state, notice) {
      state.noticeClosed = notice || ''
      try {
        if (notice) localStorage.setItem(HOME_NOTICE_CLOSED_KEY, notice)
        else localStorage.removeItem(HOME_NOTICE_CLOSED_KEY)
      } catch (error) {
        // ignore
      }
    },
    SET_POINTS_DIALOG(state, visible) {
      state.pointsDialog = !!visible
    },
    SET_PURCHASE_DIALOG(state, visible) {
      state.purchaseDialog = !!visible
    },
    SET_USER(state, user) {
      state.user = user
      if (user) {
        localStorage.setItem(AUTH_KEY, JSON.stringify(user))
      } else {
        localStorage.removeItem(AUTH_KEY)
      }
    },
    // 保留已有登录态（token 等），用最新拉取的用户信息增量更新
    UPDATE_USER(state, patch) {
      if (!state.user || !patch) return
      const next = { ...state.user, ...patch }
      state.user = next
      localStorage.setItem(AUTH_KEY, JSON.stringify(next))
    }
  },
  actions: {
    // 进入首页时调用（无需登录）。force=true 时忽略已加载标记，重新拉取最新公告。
    async fetchHomeInfo({ commit, state }, { force = false } = {}) {
      if (!force && state.homeInfoLoaded) return
      if (homeInfoRequesting) return
      homeInfoRequesting = true
      try {
        commit('SET_HOME_INFO', await fetchHomeInfoApi())
      } catch (error) {
        commit('SET_HOME_INFO_FAILED')
        console.warn('[首页信息] 获取失败:', error?.message || error)
      } finally {
        homeInfoRequesting = false
      }
    },
    login({ commit }, user) {
      commit('SET_USER', user)
    },
    updateUser({ commit }, patch) {
      commit('UPDATE_USER', patch)
    },
    logout({ commit }) {
      commit('SET_USER', null)
    }
  }
})
