import { useState } from 'react';
import { statusLabels, statusFlow, statusActionLabels } from '../api';

export default function OrderCard({ order, onStatusChange, isOverdue = false, overdueHours = 0 }) {
  const availableActions = statusFlow[order.status] || [];

  const formatDate = (dateStr) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
  };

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
          <div className="detail-label">尾款</div>
          <div className="detail-value">¥{order.balance}</div>
        </div>
      </div>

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
    </div>
  );
}
