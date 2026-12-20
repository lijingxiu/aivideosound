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
    user: loadAuth()
  },
  getters: {
    isLoggedIn: state => isValidToken(state.user?.token),
    token: state => state.user?.token || ''
  },
  mutations: {
    SET_USER(state, user) {
      state.user = user
      if (user) {
        localStorage.setItem(AUTH_KEY, JSON.stringify(user))
      } else {
        localStorage.removeItem(AUTH_KEY)
      }
    }
  },
  actions: {
    login({ commit }, user) {
      commit('SET_USER', user)
    },
    logout({ commit }) {
      commit('SET_USER', null)
    }
  }
})
