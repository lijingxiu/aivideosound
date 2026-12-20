import Vue from 'vue'
import Vuex from 'vuex'

Vue.use(Vuex)

const AUTH_KEY = 'qianyin_auth'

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

export default new Vuex.Store({
  state: {
    user: loadAuth(),
    // 积分明细 / 购买积分弹窗挂在 AppLayout，任意页面都能就地打开，不跳转路由
    pointsDialog: false,
    purchaseDialog: false
  },
  getters: {
    isLoggedIn: state => isValidToken(state.user?.token),
    token: state => state.user?.token || '',
    pointLeft: state => Number(state.user?.pointLeft ?? state.user?.points ?? 0),
    pointExpireDate: state => state.user?.pointExpireDate || ''
  },
  mutations: {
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
