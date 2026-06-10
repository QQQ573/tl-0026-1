const API_BASE = import.meta.env.VITE_API_URL || '/api';

export const getOrders = async (params = {}) => {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value) query.append(key, value);
  });
  const res = await fetch(`${API_BASE}/orders/?${query}`);
  if (!res.ok) {
    if (res.status === 409) {
      const err = await res.json();
      throw new Error(err.detail?.detail || '订单创建失败');
    }
    throw new Error('获取订单失败');
  }
  return res.json();
};

export const createOrder = async (order) => {
  const res = await fetch(`${API_BASE}/orders/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(order),
  });
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    if (res.status === 409) {
      const err = new Error(errData.detail?.detail || '该时段订单已满');
      err.conflict = errData.detail;
      throw err;
    }
    throw new Error(errData.detail || '创建订单失败');
  }
  return res.json();
};

export const updateOrderStatus = async (id, status) => {
  const res = await fetch(`${API_BASE}/orders/${id}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.detail || '更新状态失败');
  }
  return res.json();
};

export const getOverdueOrders = async (hours = 2) => {
  const res = await fetch(`${API_BASE}/orders/overdue/list?overdue_hours=${hours}`);
  if (!res.ok) throw new Error('获取逾期订单失败');
  return res.json();
};

export const getStats = async () => {
  const res = await fetch(`${API_BASE}/stats/summary`);
  if (!res.ok) throw new Error('获取统计失败');
  return res.json();
};

export const exportDecorationList = async (date) => {
  const url = date
    ? `${API_BASE}/orders/decoration/export?target_date=${date}`
    : `${API_BASE}/orders/decoration/export`;
  window.open(url, '_blank');
};

export const statusLabels = {
  pending: '待确认',
  to_decorate: '待裱花',
  decorating: '裱花中',
  chilling: '冷藏中',
  ready: '待取货',
  picked_up: '已取货',
  cancelled: '已取消',
};

export const statusFlow = {
  pending: ['to_decorate', 'cancelled'],
  to_decorate: ['decorating', 'cancelled'],
  decorating: ['chilling', 'cancelled'],
  chilling: ['ready', 'cancelled'],
  ready: ['picked_up', 'cancelled'],
  picked_up: [],
  cancelled: [],
};

export const statusActionLabels = {
  to_decorate: '待裱花',
  decorating: '开始裱花',
  chilling: '送入冷藏',
  ready: '待取货',
  picked_up: '已取货',
  cancelled: '取消订单',
};

export const getDecorationTemplates = async (onlyActive = true) => {
  const res = await fetch(`${API_BASE}/decoration-templates/?only_active=${onlyActive}`);
  if (!res.ok) throw new Error('获取裱字样板失败');
  return res.json();
};

export const getDecorationTemplate = async (id) => {
  const res = await fetch(`${API_BASE}/decoration-templates/${id}`);
  if (!res.ok) throw new Error('获取裱字样板失败');
  return res.json();
};

export const createDecorationTemplate = async (template) => {
  const res = await fetch(`${API_BASE}/decoration-templates/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(template),
  });
  if (!res.ok) throw new Error('创建裱字样板失败');
  return res.json();
};

export const updateDecorationTemplate = async (id, template) => {
  const res = await fetch(`${API_BASE}/decoration-templates/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(template),
  });
  if (!res.ok) throw new Error('更新裱字样板失败');
  return res.json();
};

export const deleteDecorationTemplate = async (id) => {
  const res = await fetch(`${API_BASE}/decoration-templates/${id}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error('删除裱字样板失败');
  return true;
};

export const getDayCapacity = async (date = null) => {
  const url = date
    ? `${API_BASE}/capacity/day?target_date=${date}`
    : `${API_BASE}/capacity/day`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('获取日产能失败');
  return res.json();
};

export const getWeekCapacity = async (startDate = null) => {
  const url = startDate
    ? `${API_BASE}/capacity/week?start_date=${startDate}`
    : `${API_BASE}/capacity/week`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('获取周产能失败');
  return res.json();
};

export const setSlotCapacity = async (date, slot, maxOrders) => {
  const res = await fetch(
    `${API_BASE}/capacity/day/slot?target_date=${date}&slot=${slot}&max_orders=${maxOrders}`,
    { method: 'PUT' }
  );
  if (!res.ok) throw new Error('设置产能失败');
  return res.json();
};

export const batchSetCapacity = async (capacities) => {
  const res = await fetch(`${API_BASE}/capacity/batch`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(capacities),
  });
  if (!res.ok) throw new Error('批量设置产能失败');
  return res.json();
};

export const getSlotInfo = async () => {
  const res = await fetch(`${API_BASE}/capacity/slots`);
  if (!res.ok) throw new Error('获取时段信息失败');
  return res.json();
};

export const timeSlotLabels = {
  morning: '早档',
  afternoon: '午档',
  evening: '晚档',
};

export const colorPresets = [
  { name: '粉色', value: '#FF69B4' },
  { name: '玫红色', value: '#FF1493' },
  { name: '红色', value: '#DC143C' },
  { name: '深红色', value: '#8B0000' },
  { name: '白色', value: '#FFFFFF' },
  { name: '黑色', value: '#000000' },
  { name: '金色', value: '#FFD700' },
  { name: '银色', value: '#C0C0C0' },
  { name: '紫色', value: '#9932CC' },
  { name: '蓝色', value: '#4169E1' },
  { name: '绿色', value: '#228B22' },
  { name: '橙色', value: '#FF8C00' },
  { name: '黄色', value: '#FFD700' },
  { name: '咖啡色', value: '#8B4513' },
  { name: '抹茶绿', value: '#9ACD32' },
  { name: '蒂芙尼蓝', value: '#0ABAB5' },
];

export const paymentMethodLabels = {
  cash: '现金',
  wechat: '微信',
  alipay: '支付宝',
};

export const getOrderPayments = async (orderId) => {
  const res = await fetch(`${API_BASE}/orders/${orderId}/payments`);
  if (!res.ok) throw new Error('获取收款记录失败');
  return res.json();
};

export const addPayment = async (orderId, payment) => {
  const res = await fetch(`${API_BASE}/orders/${orderId}/payments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payment),
  });
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.detail || '录入收款失败');
  }
  return res.json();
};

export const getPaymentSummary = async () => {
  const res = await fetch(`${API_BASE}/stats/payment-summary`);
  if (!res.ok) throw new Error('获取收款统计失败');
  return res.json();
};
