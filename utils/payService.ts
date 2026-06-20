/**
 * 支付服务模块 —— 对接参考项目 (fedcampminiprogram) 的支付 API
 * API Base URL: https://api.bigfedcamp.com
 */

const PAY_API_BASE_URL = 'https://api.bigfedcamp.com'

// ── 简历优化高级版服务配置 ──

export const PREMIUM_SERVICE = {
  serviceId: 'resume-optimizer-premium',
  serviceName: '简历优化高级版',
  price: 19.9,
} as const

// ── 类型定义 ──

export type CreateOrderParams = {
  serviceId: string
  serviceName: string
  price: number
}

export type CreateOrderResult = {
  orderId: string
  outTradeNo: string
}

export type PayCodeResult = {
  codeUrl: string
}

export type OrderStatus = 'pending' | 'success' | 'failed'

export type OrderDetail = {
  orderId: string
  outTradeNo: string
  serviceName: string
  price: number
  status: OrderStatus
  createdAt: string
  paidAt?: string
}

// ── API 调用 ──

const buildUrl = (path: string): string => `${PAY_API_BASE_URL}${path}`

/** 创建订单 */
export const createOrder = async (params: CreateOrderParams): Promise<CreateOrderResult> => {
  const res = await fetch(buildUrl('/api/orders'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...params, source: 'web' }),
  })
  const json = await res.json()
  if (json.code !== 200) throw new Error(json.message || '创建订单失败')
  return json.data
}

/** 获取支付二维码 (Native 支付，返回 codeUrl) */
export const getPayCode = async (orderId: string): Promise<PayCodeResult> => {
  const res = await fetch(buildUrl('/api/pay/create'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ orderId, source: 'web' }),
  })
  const json = await res.json()
  if (json.code !== 200) throw new Error(json.message || '获取支付参数失败')
  return json.data
}

/** 查询订单支付状态 */
export const queryOrderStatus = async (orderId: string): Promise<OrderDetail> => {
  const res = await fetch(buildUrl(`/api/pay/query/${orderId}`), {
    method: 'GET',
  })
  const json = await res.json()
  if (json.code !== 200) throw new Error(json.message || '查询订单失败')
  return json.data
}
