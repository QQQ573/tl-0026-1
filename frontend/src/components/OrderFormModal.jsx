import { useState } from 'react';
import { createOrder } from '../api';

export default function OrderFormModal({ isOpen, onClose, onSuccess }) {
  const [form, setForm] = useState({
    customer_name: '',
    customer_phone: '',
    cake_size: '6寸',
    cake_flavor: '巧克力',
    cake_shape: '圆形',
    pickup_date: '',
    pickup_time_slot: '上午 10:00-12:00',
    deposit: 0,
    total_price: 0,
    greeting_message: '',
    special_notes: '',
  });
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.customer_name || !form.customer_phone || !form.pickup_date || form.total_price <= 0) {
      alert('请填写完整订单信息');
      return;
    }
    setLoading(true);
    try {
      await createOrder({
        ...form,
        deposit: parseFloat(form.deposit) || 0,
        total_price: parseFloat(form.total_price) || 0,
        pickup_date: new Date(form.pickup_date).toISOString(),
      });
      onSuccess?.();
      onClose();
      setForm({
        customer_name: '',
        customer_phone: '',
        cake_size: '6寸',
        cake_flavor: '巧克力',
        cake_shape: '圆形',
        pickup_date: '',
        pickup_time_slot: '上午 10:00-12:00',
        deposit: 0,
        total_price: 0,
        greeting_message: '',
        special_notes: '',
      });
    } catch (err) {
      alert(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>📝 新建蛋糕订单</h2>
        <form onSubmit={handleSubmit}>
          <div className="form-row">
            <div className="form-group">
              <label>客户姓名 *</label>
              <input
                type="text"
                name="customer_name"
                value={form.customer_name}
                onChange={handleChange}
                placeholder="请输入客户姓名"
                required
              />
            </div>
            <div className="form-group">
              <label>联系电话 *</label>
              <input
                type="tel"
                name="customer_phone"
                value={form.customer_phone}
                onChange={handleChange}
                placeholder="请输入联系电话"
                required
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>蛋糕尺寸</label>
              <select name="cake_size" value={form.cake_size} onChange={handleChange}>
                <option value="4寸">4寸</option>
                <option value="6寸">6寸</option>
                <option value="8寸">8寸</option>
                <option value="10寸">10寸</option>
                <option value="12寸">12寸</option>
              </select>
            </div>
            <div className="form-group">
              <label>蛋糕口味</label>
              <select name="cake_flavor" value={form.cake_flavor} onChange={handleChange}>
                <option value="巧克力">巧克力</option>
                <option value="香草">香草</option>
                <option value="草莓">草莓</option>
                <option value="芒果">芒果</option>
                <option value="抹茶">抹茶</option>
                <option value="红丝绒">红丝绒</option>
                <option value="提拉米苏">提拉米苏</option>
                <option value="慕斯">慕斯</option>
              </select>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>蛋糕形状</label>
              <select name="cake_shape" value={form.cake_shape} onChange={handleChange}>
                <option value="圆形">圆形</option>
                <option value="方形">方形</option>
                <option value="心形">心形</option>
                <option value="双层">双层</option>
              </select>
            </div>
            <div className="form-group">
              <label>取货时段</label>
              <select name="pickup_time_slot" value={form.pickup_time_slot} onChange={handleChange}>
                <option value="上午 09:00-11:00">上午 09:00-11:00</option>
                <option value="上午 10:00-12:00">上午 10:00-12:00</option>
                <option value="下午 14:00-16:00">下午 14:00-16:00</option>
                <option value="下午 15:00-17:00">下午 15:00-17:00</option>
                <option value="傍晚 17:00-19:00">傍晚 17:00-19:00</option>
                <option value="晚间 19:00-21:00">晚间 19:00-21:00</option>
              </select>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>取货日期 *</label>
              <input
                type="date"
                name="pickup_date"
                value={form.pickup_date}
                onChange={handleChange}
                required
              />
            </div>
            <div className="form-group">
              <label>总价 (¥) *</label>
              <input
                type="number"
                name="total_price"
                value={form.total_price}
                onChange={handleChange}
                min="0"
                step="0.01"
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label>已收定金 (¥)</label>
            <input
              type="number"
              name="deposit"
              value={form.deposit}
              onChange={handleChange}
              min="0"
              step="0.01"
            />
          </div>

          <div className="form-group">
            <label>贺卡赠言</label>
            <textarea
              name="greeting_message"
              value={form.greeting_message}
              onChange={handleChange}
              rows="2"
              placeholder="请输入贺卡上的祝福语"
            />
          </div>

          <div className="form-group">
            <label>特殊备注</label>
            <textarea
              name="special_notes"
              value={form.special_notes}
              onChange={handleChange}
              rows="2"
              placeholder="如有特殊要求请备注"
            />
          </div>

          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              取消
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? '提交中...' : '创建订单'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
