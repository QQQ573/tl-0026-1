import { useState, useEffect } from 'react';
import { createOrder, getDecorationTemplates, colorPresets } from '../api';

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
    inscription_text: '',
    inscription_color: '',
    inscription_position: '',
  });
  const [templates, setTemplates] = useState([]);
  const [selectedTemplate, setSelectedTemplate] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [showColorPicker, setShowColorPicker] = useState(false);

  useEffect(() => {
    if (isOpen) {
      loadTemplates();
      setErrorMsg('');
    }
  }, [isOpen]);

  const loadTemplates = async () => {
    try {
      const data = await getDecorationTemplates(true);
      setTemplates(data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleTemplateChange = (e) => {
    const templateId = e.target.value;
    setSelectedTemplate(templateId);
    if (templateId) {
      const template = templates.find((t) => t.id === parseInt(templateId));
      if (template) {
        setForm((prev) => ({
          ...prev,
          inscription_text: template.inscription_text || prev.inscription_text,
          inscription_color: template.inscription_color || prev.inscription_color,
          inscription_position: template.inscription_position || prev.inscription_position,
        }));
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!form.customer_name?.trim()) {
      setErrorMsg('请填写客户姓名');
      return;
    }
    if (!form.customer_phone?.trim()) {
      setErrorMsg('请填写联系电话');
      return;
    }
    if (!form.pickup_date) {
      setErrorMsg('请选择取货日期');
      return;
    }
    const totalPrice = parseFloat(form.total_price);
    if (isNaN(totalPrice) || totalPrice <= 0) {
      setErrorMsg('请填写有效的订单总价');
      return;
    }
    setLoading(true);
    try {
      const pickupDate = new Date(form.pickup_date);
      if (isNaN(pickupDate.getTime())) {
        throw new Error('取货日期格式不正确');
      }
      await createOrder({
        ...form,
        deposit: parseFloat(form.deposit) || 0,
        total_price: totalPrice,
        pickup_date: pickupDate.toISOString(),
      });
      onSuccess?.();
      onClose();
      resetForm();
    } catch (err) {
      console.error('创建订单失败:', err);
      if (err.conflict) {
        const c = err.conflict;
        setErrorMsg(`${c.detail}\n已满档位：${c.full_slots?.join('、') || ''}\n空余档位：${c.available_slots?.join('、') || ''}`);
      } else if (err.message === 'Failed to fetch') {
        setErrorMsg('网络连接失败，请检查后端服务是否启动');
      } else {
        setErrorMsg(err.message || '创建订单失败，请重试');
      }
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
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
      inscription_text: '',
      inscription_color: '',
      inscription_position: '',
    });
    setSelectedTemplate('');
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>📝 新建蛋糕订单</h2>
        {errorMsg && (
          <div className="error-alert">
            {errorMsg.split('\n').map((line, i) => (
              <div key={i}>{line}</div>
            ))}
          </div>
        )}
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
            <label>🎨 裱字样板</label>
            <select value={selectedTemplate} onChange={handleTemplateChange}>
              <option value="">-- 选择样板（可选）--</option>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>裱字正文</label>
              <input
                type="text"
                name="inscription_text"
                value={form.inscription_text}
                onChange={handleChange}
                placeholder="如：生日快乐、情人节快乐"
              />
            </div>
            <div className="form-group">
              <label>裱字色号</label>
              <div className="color-select-wrapper">
                <div
                  className="color-select-trigger"
                  onClick={() => setShowColorPicker(!showColorPicker)}
                >
                  <span
                    className="color-dot"
                    style={{ backgroundColor: form.inscription_color?.startsWith('#') ? form.inscription_color : '#e5e7eb' }}
                  ></span>
                  <span className="color-select-value">
                    {form.inscription_color || '请选择颜色'}
                  </span>
                  <span className="color-select-arrow">▼</span>
                </div>
                {showColorPicker && (
                  <div className="color-dropdown">
                    {colorPresets.map((color) => (
                      <div
                        key={color.value}
                        className={`color-option ${form.inscription_color === color.value ? 'selected' : ''}`}
                        onClick={() => {
                          setForm((prev) => ({ ...prev, inscription_color: color.value }));
                          setShowColorPicker(false);
                        }}
                      >
                        <span
                          className="color-dot"
                          style={{ backgroundColor: color.value }}
                        ></span>
                        <span className="color-option-name">{color.name}</span>
                        <span className="color-option-value">{color.value}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="form-group">
            <label>裱字摆放方位</label>
            <input
              type="text"
              name="inscription_position"
              value={form.inscription_position}
              onChange={handleChange}
              placeholder="如：居中、左上角、右下角"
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
