/**
 * 鉴权服务模块 —— 对接参考项目 (fedcampminiprogram) 的 Auth API
 * API Base URL: https://api.bigfedcamp.com
 */

const AUTH_API_BASE_URL = 'https://api.bigfedcamp.com'

const LS_AUTH_SESSION = 'ro_auth_session'
const LS_AUTH_USER = 'ro_auth_user'

// ── 类型定义 ──

export type AuthUser = {
  name: string
  nickname: string
  image?: string
}

export type AuthSession = {
  token: string
  expiresAt: string
}

export type LoginResult = {
  user: AuthUser
  session: AuthSession
  isPremium: boolean
}

// ── 本地存储操作 ──

/** 保存登录态 */
export function saveLoginState(user: AuthUser, token: string, expiresAt: string) {
  if (typeof window === 'undefined') return
  localStorage.setItem(LS_AUTH_SESSION, JSON.stringify({ token, expiresAt }))
  localStorage.setItem(LS_AUTH_USER, JSON.stringify(user))
}

/** 恢复登录态 */
export function restoreLoginState(): { user: AuthUser; session: AuthSession } | null {
  if (typeof window === 'undefined') return null
  try {
    const rawSession = localStorage.getItem(LS_AUTH_SESSION)
    const rawUser = localStorage.getItem(LS_AUTH_USER)
    if (!rawSession || !rawUser) return null

    const session: AuthSession = JSON.parse(rawSession)
    const user: AuthUser = JSON.parse(rawUser)

    // 检查是否过期
    if (session.expiresAt && new Date(session.expiresAt) < new Date()) {
      clearLoginState()
      return null
    }

    return { user, session }
  } catch {
    clearLoginState()
    return null
  }
}

/** 获取 auth token */
export function getAuthToken(): string | null {
  const state = restoreLoginState()
  return state?.session.token ?? null
}

/** 获取鉴权请求头 */
export function getAuthHeaders(): Record<string, string> {
  const token = getAuthToken()
  return token ? { Authorization: `Bearer ${token}` } : {}
}

/** 检查是否已登录 */
export function checkLoggedIn(): boolean {
  return restoreLoginState() !== null
}

/** 清除登录态 */
export function clearLoginState() {
  if (typeof window === 'undefined') return
  localStorage.removeItem(LS_AUTH_SESSION)
  localStorage.removeItem(LS_AUTH_USER)
}

// ── API 调用 ──

const buildUrl = (path: string): string => `${AUTH_API_BASE_URL}${path}`

/** 邮箱密码登录 */
export async function login(email: string, password: string): Promise<LoginResult> {
  const res = await fetch(buildUrl('/api/auth/mini-login'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })

  if (res.status === 401) {
    throw new Error('用户未登录或未绑定微信，请检查邮箱密码是否正确')
  }
  if (res.status === 403) throw new Error('账号已被禁用')
  if (res.status === 404) throw new Error('登录服务暂未开放')
  if (!res.ok) throw new Error('登录失败，请稍后重试')

  const json = await res.json()
  if (json.code !== 200) throw new Error(json.message || '登录失败')

  const { user, session, token: jwtToken } = json.data
  const token = jwtToken || session?.token || ''
  const expiresAt = session?.expiresAt || ''

  // 保存登录态到本地
  saveLoginState(
    { name: user?.name || '', nickname: user?.nickname || '', image: user?.image },
    token,
    expiresAt
  )

  return {
    user: { name: user?.name || '', nickname: user?.nickname || '', image: user?.image },
    session: { token, expiresAt },
    isPremium: user?.isPremium ?? false,
  }
}

/** 发送邮箱验证码 */
export async function sendOtp(email: string): Promise<void> {
  const res = await fetch(buildUrl('/api/auth/send-otp'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  })
  if (!res.ok) {
    const json = await res.json().catch(() => ({}))
    throw new Error((json as any).error || '验证码发送失败')
  }
}

/** 邮箱注册 */
export async function register(email: string, password: string, name: string, otp: string): Promise<LoginResult> {
  const res = await fetch(buildUrl('/api/auth/sign-up/email'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, name, otp }),
  })

  if (!res.ok) {
    const json = await res.json().catch(() => ({}))
    throw new Error((json as any).message || (json as any).error || '注册失败')
  }

  // sign-up/email 成功后，需要再登录一次获取 token
  return login(email, password)
}

/** 绑定订单到当前登录用户 */
export async function bindOrder(orderId: string): Promise<{ isPremium: boolean }> {
  const res = await fetch(buildUrl('/api/pay/bind-order'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
    body: JSON.stringify({ orderId }),
  })
  const json = await res.json()
  if (json.code !== 200) throw new Error(json.message || '绑定订单失败')
  return json.data
}
