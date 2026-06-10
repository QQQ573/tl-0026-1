import { useState, useEffect } from 'react';
import { statusLabels, statusFlow, statusActionLabels, getOrderPayments, addPayment, paymentMethodLabels } from '../api';

export default function OrderCard({ order, onStatusChange, onPaymentAdded, isOverdue = false, overdueHours = 0 }) {
  const availableActions = statusFlow[order.status] || [];
  const [showPayments, setShowPayments] = useState(false);
  const [payments, setPayments] = useState([]);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentForm, setPaymentForm] = useState({ amount: '', method: 'wechat', note: '' });
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [paymentError, setPaymentError] = useState('');

  const formatDate = (dateStr) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
  };

  const formatDateTime = (dateStr) => {
    const d = new Date(dateStr);
    return d.toLocaleString('zh-CN', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const loadPayments = async () => {
    try {
      const data = await getOrderPayments(order.id);
      setPayments(data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    if (showPayments) {
      loadPayments();
    }
  }, [showPayments, order.id]);

  const handleAddPayment = async (e) => {
    e.preventDefault();
    setPaymentError('');
    const amount = parseFloat(paymentForm.amount);
    if (isNaN(amount) || amount <= 0) {
      setPaymentError('请输入有效的收款金额');
      return;
    }
    setPaymentLoading(true);
    try {
      await addPayment(order.id, {
        amount,
        method: paymentForm.method,
        note: paymentForm.note,
      });
      setShowPaymentModal(false);
      setPaymentForm({ amount: '', method: 'wechat', note: '' });
      loadPayments();
      if (onPaymentAdded) onPaymentAdded();
    } catch (err) {
      setPaymentError(err.message);
    } finally {
      setPaymentLoading(false);
    }
  };

  const hasInscription = order.inscription_text || order.inscription_color || order.inscription_position;
  const canAddPayment = order.status !== 'cancelled' && order.status !== 'picked_up' && order.balance > 0;

  return (
    <div className={`order-card ${isOverdue ? 'overdue' : ''}`}>
      <div className="order-header">
        <div>
          <span className="order-title">{order.customer_name}</span>
          <span className="order-id">#{order.id}</span>
          {isOverdue && (
            <span className="overdue-badge">逾期 {overdueHours} 小时</span>
          )}
        </div>
        <span className={`status-badge status-${order.status}`}>
          {statusLabels[order.status]}
        </span>
      </div>

      <div className="order-details">
        <div className="detail-item">
          <div className="detail-label">联系电话</div>
          <div className="detail-value">{order.customer_phone}</div>
        </div>
        <div className="detail-item">
          <div className="detail-label">蛋糕尺寸</div>
          <div className="detail-value">{order.cake_size}</div>
        </div>
        <div className="detail-item">
          <div className="detail-label">蛋糕口味</div>
          <div className="detail-value">{order.cake_flavor}</div>
        </div>
        <div className="detail-item">
          <div className="detail-label">蛋糕形状</div>
          <div className="detail-value">{order.cake_shape}</div>
        </div>
        <div className="detail-item">
          <div className="detail-label">取货日期</div>
          <div className="detail-value">{formatDate(order.pickup_date)}</div>
        </div>
        <div className="detail-item">
          <div className="detail-label">取货时段</div>
          <div className="detail-value">{order.pickup_time_slot}</div>
        </div>
        <div className="detail-item">
          <div className="detail-label">总价</div>
          <div className="detail-value">¥{order.total_price}</div>
        </div>
        <div className="detail-item">
          <div className="detail-label">已收定金</div>
          <div className="detail-value">¥{order.deposit}</div>
        </div>
        <div className="detail-item">
          <div className="detail-label">待收尾款</div>
          <div className={`detail-value ${order.balance > 0 ? 'balance-pending' : 'balance-cleared'}`}>
            ¥{order.balance.toFixed(2)}
          </div>
        </div>
      </div>

      <div className="payment-actions-bar">
        <button
          className="action-btn btn-secondary"
          onClick={() => setShowPayments(!showPayments)}
        >
          {showPayments ? '收起收款记录' : `查看收款记录${payments.length > 0 ? `(${payments.length})` : ''}`}
        </button>
        {canAddPayment && (
          <button
            className="action-btn btn-payment"
            onClick={() => setShowPaymentModal(true)}
          >
            💰 录入补款
          </button>
        )}
      </div>

      {showPayments && (
        <div className="payment-timeline">
          <div className="payment-timeline-title">💳 收款流水</div>
          <div className="payment-deposit-row">
            <div className="payment-timeline-dot deposit-dot"></div>
            <div className="payment-timeline-content">
              <div className="payment-timeline-label">定金 ¥{order.deposit}</div>
              <div className="payment-timeline-time">下单时收取</div>
            </div>
          </div>
          {payments.map((p) => (
            <div key={p.id} className="payment-timeline-row">
              <div className="payment-timeline-dot"></div>
              <div className="payment-timeline-content">
                <div className="payment-timeline-label">
                  补款 ¥{p.amount}
                  <span className="payment-method-tag">{paymentMethodLabels[p.method] || p.method}</span>
                  {p.note && <span className="payment-note-tag">{p.note}</span>}
                </div>
                <div className="payment-timeline-time">{formatDateTime(p.paid_at)}</div>
              </div>
            </div>
          ))}
          {order.balance <= 0 && (
            <div className="payment-timeline-row">
              <div className="payment-timeline-dot cleared-dot"></div>
              <div className="payment-timeline-content">
                <div className="payment-timeline-label balance-cleared-label">✅ 尾款已结清</div>
              </div>
            </div>
          )}
        </div>
      )}

      {hasInscription && (
        <div className="inscription-box">
          <div className="inscription-title">✏️ 裱字信息</div>
          <div className="inscription-row">
            {order.inscription_text && (
              <span className="inscription-item">
                <strong>正文：</strong>{order.inscription_text}
              </span>
            )}
            {order.inscription_color && (
              <span className="inscription-item">
                <strong>色号：</strong>
                <span
                  className="color-dot"
                  style={{ backgroundColor: order.inscription_color.startsWith('#') ? order.inscription_color : '#f472b6' }}
                ></span>
                {order.inscription_color}
              </span>
            )}
            {order.inscription_position && (
              <span className="inscription-item">
                <strong>位置：</strong>{order.inscription_position}
              </span>
            )}
          </div>
        </div>
      )}

      {order.greeting_message && (
        <div className="greeting-box">
          🎂 贺卡赠言：{order.greeting_message}
        </div>
      )}

      {order.special_notes && (
        <div className="greeting-box" style={{ background: '#fff7ed', color: '#92400e' }}>
          📝 特殊备注：{order.special_notes}
        </div>
      )}

      {availableActions.length > 0 && (
        <div className="order-actions">
          {availableActions.map((action) => (
            <button
              key={action}
              className={`action-btn ${
                action === 'picked_up' ? 'btn-success' :
                action === 'cancelled' ? 'btn-danger' :
                action === 'ready' ? 'btn-warning' : 'btn-secondary'
              }`}
              onClick={() => onStatusChange(order.id, action)}
            >
              {statusActionLabels[action]}
            </button>
          ))}
        </div>
      )}

      {showPaymentModal && (
        <div className="modal-overlay" onClick={() => setShowPaymentModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>💰 录入补款</h2>
            <div className="payment-modal-info">
              <span>订单 #{order.id} · {order.customer_name}</span>
              <span className="payment-modal-balance">待收尾款：¥{order.balance.toFixed(2)}</span>
            </div>
            {paymentError && (
              <div className="error-alert">{paymentError}</div>
            )}
            <form onSubmit={handleAddPayment}>
              <div className="form-group">
                <label>收款金额 (¥) *</label>
                <input
                  type="number"
                  value={paymentForm.amount}
                  onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })}
                  min="0.01"
                  step="0.01"
                  max={order.balance}
                  placeholder={`最多可收 ¥${order.balance.toFixed(2)}`}
                  required
                />
              </div>
              <div className="form-group">
                <label>收款方式 *</label>
                <select
                  value={paymentForm.method}
                  onChange={(e) => setPaymentForm({ ...paymentForm, method: e.target.value })}
                >
                  <option value="wechat">微信</option>
                  <option value="alipay">支付宝</option>
                  <option value="cash">现金</option>
                </select>
              </div>
              <div className="form-group">
                <label>经办人备注</label>
                <input
                  type="text"
                  value={paymentForm.note}
                  onChange={(e) => setPaymentForm({ ...paymentForm, note: e.target.value })}
                  placeholder="可选，如：第二次补款"
                />
              </div>
              <div className="modal-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setShowPaymentModal(false)}>
                  取消
                </button>
                <button type="submit" className="btn btn-primary" disabled={paymentLoading}>
                  {paymentLoading ? '提交中...' : '确认收款'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
