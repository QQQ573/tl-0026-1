import { useState, useEffect } from 'react';
import {
  getDecorationTemplates,
  createDecorationTemplate,
  updateDecorationTemplate,
  deleteDecorationTemplate,
  getWeekCapacity,
  setSlotCapacity,
  timeSlotLabels,
  colorPresets,
} from '../api';

export default function AdminPage() {
  const [activeTab, setActiveTab] = useState('templates');
  const [templates, setTemplates] = useState([]);
  const [weekCapacity, setWeekCapacity] = useState(null);
  const [weekStart, setWeekStart] = useState('');
  const [editingTemplate, setEditingTemplate] = useState(null);
  const [showTemplateForm, setShowTemplateForm] = useState(false);
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [templateForm, setTemplateForm] = useState({
    name: '',
    inscription_text: '',
    inscription_color: '',
    inscription_position: '',
    description: '',
    sort_order: 0,
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (activeTab === 'templates') {
      loadTemplates();
    } else if (activeTab === 'capacity') {
      loadWeekCapacity();
    }
  }, [activeTab]);

  const loadTemplates = async () => {
    try {
      const data = await getDecorationTemplates(false);
      setTemplates(data);
    } catch (err) {
      alert(err.message);
    }
  };

  const loadWeekCapacity = async (startDate = null) => {
    try {
      const data = await getWeekCapacity(startDate);
      setWeekCapacity(data);
      setWeekStart(data.week_start);
    } catch (err) {
      alert(err.message);
    }
  };

  const handlePrevWeek = () => {
    if (weekCapacity) {
      const d = new Date(weekCapacity.week_start);
      d.setDate(d.getDate() - 7);
      loadWeekCapacity(d.toISOString().split('T')[0]);
    }
  };

  const handleNextWeek = () => {
    if (weekCapacity) {
      const d = new Date(weekCapacity.week_start);
      d.setDate(d.getDate() + 7);
      loadWeekCapacity(d.toISOString().split('T')[0]);
    }
  };

  const handleToday = () => {
    loadWeekCapacity();
  };

  const getSaturationColor = (saturation) => {
    if (saturation >= 1) return 'saturation-full';
    if (saturation >= 0.7) return 'saturation-high';
    if (saturation >= 0.4) return 'saturation-medium';
    return 'saturation-low';
  };

  const handleSlotCapacityClick = async (date, slot) => {
    const current = weekCapacity.days.find((d) => d.date === date);
    const slotData = current?.slots.find((s) => s.slot === slot);
    const currentMax = slotData?.max_orders || 3;
    const newValue = prompt(`设置 ${date} ${timeSlotLabels[slot]} 的接单上限：`, currentMax);
    if (newValue === null) return;
    const num = parseInt(newValue);
    if (isNaN(num) || num < 0 || num > 50) {
      alert('请输入 0-50 之间的数字');
      return;
    }
    try {
      await setSlotCapacity(date, slot, num);
      loadWeekCapacity(weekCapacity.week_start);
    } catch (err) {
      alert(err.message);
    }
  };

  const handleAddTemplate = () => {
    setEditingTemplate(null);
    setTemplateForm({
      name: '',
      inscription_text: '',
      inscription_color: '',
      inscription_position: '',
      description: '',
      sort_order: 0,
    });
    setShowTemplateForm(true);
  };

  const handleEditTemplate = (template) => {
    setEditingTemplate(template);
    setTemplateForm({
      name: template.name,
      inscription_text: template.inscription_text || '',
      inscription_color: template.inscription_color || '',
      inscription_position: template.inscription_position || '',
      description: template.description || '',
      sort_order: template.sort_order || 0,
    });
    setShowTemplateForm(true);
  };

  const handleSaveTemplate = async () => {
    if (!templateForm.name.trim()) {
      alert('请输入样板名称');
      return;
    }
    setLoading(true);
    try {
      if (editingTemplate) {
        await updateDecorationTemplate(editingTemplate.id, templateForm);
      } else {
        await createDecorationTemplate(templateForm);
      }
      setShowTemplateForm(false);
      loadTemplates();
    } catch (err) {
      alert(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteTemplate = async (id) => {
    if (!confirm('确认删除该裱字样板吗？')) return;
    try {
      await deleteDecorationTemplate(id);
      loadTemplates();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleToggleActive = async (template) => {
    try {
      await updateDecorationTemplate(template.id, {
        is_active: template.is_active ? 0 : 1,
      });
      loadTemplates();
    } catch (err) {
      alert(err.message);
    }
  };

  const formatDateLabel = (dateStr) => {
    const d = new Date(dateStr);
    const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    return `${d.getMonth() + 1}/${d.getDate()} ${weekdays[d.getDay()]}`;
  };

  return (
    <div className="admin-page">
      <div className="admin-header">
        <h2>⚙️ 店长后台</h2>
        <div className="admin-tabs">
          <button
            className={`admin-tab-btn ${activeTab === 'templates' ? 'active' : ''}`}
            onClick={() => setActiveTab('templates')}
          >
            🎨 裱字样板管理
          </button>
          <button
            className={`admin-tab-btn ${activeTab === 'capacity' ? 'active' : ''}`}
            onClick={() => setActiveTab('capacity')}
          >
            📅 取货产能管控
          </button>
        </div>
      </div>

      {activeTab === 'templates' && (
        <div className="templates-section">
          <div className="section-header">
            <h3>裱字样板库（最多 12 条）</h3>
            <button className="btn btn-primary" onClick={handleAddTemplate}>
              ➕ 新增样板
            </button>
          </div>
          <div className="templates-grid">
            {templates.map((t) => (
              <div key={t.id} className={`template-card ${!t.is_active ? 'inactive' : ''}`}>
                <div className="template-header">
                  <h4>{t.name}</h4>
                  <span className={`template-status ${t.is_active ? 'active' : 'inactive'}`}>
                    {t.is_active ? '启用' : '停用'}
                  </span>
                </div>
                {t.description && (
                  <p className="template-desc">{t.description}</p>
                )}
                <div className="template-fields">
                  {t.inscription_text && (
                    <div className="template-field">
                      <span className="field-label">正文：</span>
                      <span>{t.inscription_text}</span>
                    </div>
                  )}
                  {t.inscription_color && (
                    <div className="template-field">
                      <span className="field-label">色号：</span>
                      <span
                        className="color-dot"
                        style={{ backgroundColor: t.inscription_color.startsWith('#') ? t.inscription_color : '#f472b6' }}
                      ></span>
                      <span>{t.inscription_color}</span>
                    </div>
                  )}
                  {t.inscription_position && (
                    <div className="template-field">
                      <span className="field-label">位置：</span>
                      <span>{t.inscription_position}</span>
                    </div>
                  )}
                </div>
                <div className="template-actions">
                  <button
                    className="action-btn btn-secondary"
                    onClick={() => handleToggleActive(t)}
                  >
                    {t.is_active ? '停用' : '启用'}
                  </button>
                  <button
                    className="action-btn btn-secondary"
                    onClick={() => handleEditTemplate(t)}
                  >
                    编辑
                  </button>
                  <button
                    className="action-btn btn-danger"
                    onClick={() => handleDeleteTemplate(t.id)}
                  >
                    删除
                  </button>
                </div>
              </div>
            ))}
          </div>
          {templates.length === 0 && (
            <div className="empty-state">
              <p>暂无裱字样板，点击「新增样板」开始创建</p>
            </div>
          )}
        </div>
      )}

      {activeTab === 'capacity' && weekCapacity && (
        <div className="capacity-section">
          <div className="section-header">
            <h3>周产能视图</h3>
            <div className="week-nav">
              <button className="btn btn-secondary" onClick={handlePrevWeek}>← 上周</button>
              <button className="btn btn-secondary" onClick={handleToday}>本周</button>
              <button className="btn btn-secondary" onClick={handleNextWeek}>下周 →</button>
            </div>
          </div>
          <div className="week-date-range">
            {weekCapacity.week_start} ~ {weekCapacity.week_end}
          </div>
          <div className="capacity-legend">
            <span className="legend-item"><span className="legend-color saturation-low"></span>空闲</span>
            <span className="legend-item"><span className="legend-color saturation-medium"></span>适中</span>
            <span className="legend-item"><span className="legend-color saturation-high"></span>紧张</span>
            <span className="legend-item"><span className="legend-color saturation-full"></span>已满</span>
          </div>
          <div className="week-calendar">
            {weekCapacity.days.map((day) => (
              <div key={day.date} className="day-column">
                <div className="day-header">{formatDateLabel(day.date)}</div>
                <div className="day-slots">
                  {day.slots.map((slot) => (
                    <div
                      key={slot.slot}
                      className={`slot-cell ${getSaturationColor(slot.saturation)}`}
                      onClick={() => handleSlotCapacityClick(day.date, slot.slot)}
                      title={`点击修改 ${timeSlotLabels[slot.slot]} 产能（当前上限 ${slot.max_orders}）`}
                    >
                      <div className="slot-name">{slot.slot_label}</div>
                      <div className="slot-count">
                        {slot.current} / {slot.max_orders}
                      </div>
                      <div className="slot-bar">
                        <div
                          className="slot-bar-fill"
                          style={{ width: `${Math.min(slot.saturation * 100, 100)}%` }}
                        ></div>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="day-total">
                  合计：{day.total_current} / {day.total_max}
                </div>
              </div>
            ))}
          </div>
          <p className="capacity-tip">
            💡 提示：点击每个时段可修改当日该档位的接单上限（默认 3 单/档）
          </p>
        </div>
      )}

      {showTemplateForm && (
        <div className="modal-overlay" onClick={() => setShowTemplateForm(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>{editingTemplate ? '编辑裱字样板' : '新增裱字样板'}</h2>
            <div className="form-group">
              <label>样板名称 *</label>
              <input
                type="text"
                value={templateForm.name}
                onChange={(e) => setTemplateForm({ ...templateForm, name: e.target.value })}
                placeholder="如：情人节经典款"
              />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>裱字正文</label>
                <input
                  type="text"
                  value={templateForm.inscription_text}
                  onChange={(e) => setTemplateForm({ ...templateForm, inscription_text: e.target.value })}
                  placeholder="如：情人节快乐"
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
                      style={{ backgroundColor: templateForm.inscription_color?.startsWith('#') ? templateForm.inscription_color : '#e5e7eb' }}
                    ></span>
                    <span className="color-select-value">
                      {templateForm.inscription_color || '请选择颜色'}
                    </span>
                    <span className="color-select-arrow">▼</span>
                  </div>
                  {showColorPicker && (
                    <div className="color-dropdown">
                      {colorPresets.map((color) => (
                        <div
                          key={color.value}
                          className={`color-option ${templateForm.inscription_color === color.value ? 'selected' : ''}`}
                          onClick={() => {
                            setTemplateForm({ ...templateForm, inscription_color: color.value });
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
            <div className="form-row">
              <div className="form-group">
                <label>裱字位置</label>
                <input
                  type="text"
                  value={templateForm.inscription_position}
                  onChange={(e) => setTemplateForm({ ...templateForm, inscription_position: e.target.value })}
                  placeholder="如：居中"
                />
              </div>
              <div className="form-group">
                <label>排序权重</label>
                <input
                  type="number"
                  value={templateForm.sort_order}
                  onChange={(e) => setTemplateForm({ ...templateForm, sort_order: parseInt(e.target.value) || 0 })}
                />
              </div>
            </div>
            <div className="form-group">
              <label>描述说明</label>
              <input
                type="text"
                value={templateForm.description}
                onChange={(e) => setTemplateForm({ ...templateForm, description: e.target.value })}
                placeholder="可选，简短描述"
              />
            </div>
            <div className="modal-actions">
              <button className="btn btn-secondary" onClick={() => setShowTemplateForm(false)}>
                取消
              </button>
              <button className="btn btn-primary" onClick={handleSaveTemplate} disabled={loading}>
                {loading ? '保存中...' : '保存'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
