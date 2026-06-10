import { useState, useEffect } from 'react';
import OrderCard from './components/OrderCard';
import OrderFormModal from './components/OrderFormModal';
import AdminPage from './components/AdminPage';
import { getOrders, updateOrderStatus, getOverdueOrders, getStats, exportDecorationList, statusLabels } from './api';

function App() {
  const [currentPage, setCurrentPage] = useState('orders');
  const [orders, setOrders] = useState([]);
  const [stats, setStats] = useState(null);
  const [overdueOrders, setOverdueOrders] = useState([]);
  const [activeTab, setActiveTab] = useState('all');
  const [filterDate, setFilterDate] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState(false);

  const fetchStats = async () => {
    try {
      const data = await getStats();
      setStats(data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const params = {};
      if (filterStatus) params.status = filterStatus;
      if (filterDate) {
        const d = new Date(filterDate);
        d.setHours(0, 0, 0, 0);
        params.date_from = d.toISOString();
        const d2 = new Date(filterDate);
        d2.setHours(23, 59, 59, 999);
        params.date_to = d2.toISOString();
      }
      if (activeTab === 'overdue') {
        const overdue = await getOverdueOrders(2);
        setOverdueOrders(overdue);
      } else {
        const data = await getOrders(params);
        setOrders(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = async (id, status) => {
    if (!confirm(`确认将订单状态更新为「${statusLabels[status]}」吗？`)) return;
    try {
      await updateOrderStatus(id, status);
      fetchOrders();
      fetchStats();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleExport = () => {
    exportDecorationList(filterDate || null);
  };

  const handleOrderCreated = () => {
    fetchOrders();
    fetchStats();
  };

  useEffect(() => {
    if (currentPage === 'orders') {
      fetchStats();
      fetchOrders();
    }
  }, [activeTab, filterDate, filterStatus, currentPage]);

  const tabs = [
    { key: 'all', label: '全部订单' },
    { key: 'to_decorate', label: '待裱花' },
    { key: 'chilling', label: '冷藏中' },
    { key: 'ready', label: '待取货' },
    { key: 'overdue', label: '店长提醒' },
  ];

  const displayOrders = activeTab === 'overdue' ? overdueOrders : orders;

  return (
    <div className="app">
      <header>
        <h1>🍰 私房烘焙坊 - 蛋糕订单台账</h1>
        <p>情人节特别企划 · 用心烘焙每一份甜蜜</p>
        <div className="nav-tabs">
          <button
            className={`nav-tab ${currentPage === 'orders' ? 'active' : ''}`}
            onClick={() => setCurrentPage('orders')}
          >
            📋 订单管理
          </button>
          <button
            className={`nav-tab ${currentPage === 'admin' ? 'active' : ''}`}
            onClick={() => setCurrentPage('admin')}
          >
            ⚙️ 店长后台
          </button>
        </div>
      </header>

      {currentPage === 'orders' && (
        <>
          {stats && (
            <div className="stats-grid">
              <div className="stat-card">
                <h3>{stats.today_orders}</h3>
                <p>今日订单</p>
              </div>
              <div className="stat-card">
                <h3>{stats.to_decorate}</h3>
                <p>待裱花</p>
              </div>
              <div className="stat-card">
                <h3>{stats.chilling}</h3>
                <p>冷藏中</p>
              </div>
              <div className="stat-card">
                <h3>{stats.ready_for_pickup}</h3>
                <p>待取货</p>
              </div>
              <div className={`stat-card ${stats.overdue_count > 0 ? 'overdue' : ''}`}>
                <h3>{stats.overdue_count}</h3>
                <p>店长提醒</p>
              </div>
              <div className={`stat-card ${stats.pending_balance_orders > 0 ? 'payment-alert' : ''}`}>
                <h3>{stats.pending_balance_orders}</h3>
                <p>待收尾款单数</p>
              </div>
              <div className={`stat-card ${stats.total_pending_balance > 0 ? 'payment-alert' : ''}`}>
                <h3>¥{stats.total_pending_balance?.toFixed(2) || '0.00'}</h3>
                <p>未结清金额合计</p>
              </div>
            </div>
          )}

          <div className="tabs">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                className={`tab-btn ${activeTab === tab.key ? 'active' : ''}`}
                onClick={() => {
                  setActiveTab(tab.key);
                  if (tab.key !== 'all' && tab.key !== 'overdue') {
                    setFilterStatus(tab.key);
                  } else {
                    setFilterStatus('');
                  }
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="filter-bar">
            <input
              type="date"
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
              placeholder="选择日期"
            />
            {activeTab === 'all' && (
              <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
                <option value="">全部状态</option>
                {Object.entries(statusLabels).map(([key, label]) => (
                  <option key={key} value={key}>{label}</option>
                ))}
              </select>
            )}
            <button className="btn btn-primary" onClick={() => setShowModal(true)}>
              ➕ 新建订单
            </button>
            <button className="btn btn-secondary" onClick={handleExport}>
              📋 导出当日裱花清单
            </button>
          </div>

          <div className="order-list">
            {loading ? (
              <div className="empty-state">
                <p>加载中...</p>
              </div>
            ) : displayOrders.length === 0 ? (
              <div className="empty-state">
                <p>暂无订单数据</p>
              </div>
            ) : (
              displayOrders.map((order) => (
                <OrderCard
                  key={order.id}
                  order={order}
                  isOverdue={activeTab === 'overdue'}
                  overdueHours={order.overdue_hours || 0}
                  onStatusChange={handleStatusChange}
                  onPaymentAdded={() => { fetchOrders(); fetchStats(); }}
                />
              ))
            )}
          </div>

          <OrderFormModal
            isOpen={showModal}
            onClose={() => setShowModal(false)}
            onSuccess={handleOrderCreated}
          />
        </>
      )}

      {currentPage === 'admin' && <AdminPage />}
    </div>
  );
}

export default App;
