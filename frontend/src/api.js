const API_BASE = import.meta.env.VITE_API_URL || '/api';

export const getOrders = async (params = {}) => {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value) query.append(key, value);
  });
  const res = await fetch(`${API_BASE}/orders/?${query}`);
  if (!res.ok) throw new Error('获取订单失败');
  return res.json();
};

export const createOrder = async (order) => {
  const res = await fetch(`${API_BASE}/orders/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(order),
  });
  if (!res.ok) throw new Error('创建订单失败');
  return res.json();
};

export const updateOrderStatus = async (id, status) => {
  const res = await fetch(`${API_BASE}/orders/${id}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });
  if (!res.ok) throw new Error('更新状态失败');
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
