# 🍰 私房烘焙坊 - 蛋糕订单台账系统

情人节蛋糕订单全栈管理系统，告别手写账本，数字化管理每一份甜蜜订单。

## 技术栈

- **前端**: React 18 + Vite
- **后端**: FastAPI + SQLAlchemy + SQLite
- **部署**: Docker Compose + Nginx
- **数据持久化**: Docker 命名 Volume

## 快速开始

### 一键启动

```bash
make build && make up
```

或者直接使用 docker-compose：

```bash
docker-compose build
docker-compose up -d
```

### 访问地址

| 服务 | 地址 |
|------|------|
| 前端页面 | http://localhost:8080 |
| API 服务 | http://localhost:8080/api/ |
| Swagger 文档 | http://localhost:8080/api/docs |
| ReDoc 文档 | http://localhost:8080/api/redoc |

### Makefile 命令

| 命令 | 说明 |
|------|------|
| `make build` | 构建所有镜像 |
| `make up` | 启动所有服务（后台运行） |
| `make down` | 停止并移除所有容器 |
| `make restart` | 重启所有服务 |
| `make logs` | 查看实时日志 |
| `make clean` | 停止服务并移除数据卷 |

## 功能特性

### 订单管理
- ✅ 录入订单：客户信息、尺寸、口味、形状、取货时段、定金/尾款、贺卡赠言
- ✅ 订单状态流转：待确认 → 待裱花 → 裱花中 → 冷藏中 → 待取货 → 已取货
- ✅ 按日期筛选、按状态筛选
- ✅ 批量导出当日裱花清单（CSV）

### 店长提醒
- ⏰ 取货超时 2 小时未核销的订单自动进入提醒队列
- 📊 实时统计面板：今日订单、待裱花、冷藏中、待取货、逾期数量

### 数据持久化
- 💾 SQLite 数据库保存在 Docker 命名 Volume 中
- 容器重建数据不丢失

## API 文档 (Swagger)

启动服务后访问：**http://localhost:8080/api/docs**

Swagger UI 提供完整的 API 交互式文档，支持在线调试所有接口。

### 主要 API 端点

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/orders/` | 创建新订单 |
| GET | `/orders/` | 获取订单列表（支持筛选） |
| GET | `/orders/{id}` | 获取单个订单详情 |
| PATCH | `/orders/{id}` | 更新订单信息 |
| PATCH | `/orders/{id}/status` | 更新订单状态 |
| DELETE | `/orders/{id}` | 删除订单 |
| GET | `/orders/overdue/list` | 获取逾期订单列表 |
| GET | `/orders/decoration/export` | 导出当日裱花清单 |
| GET | `/stats/summary` | 获取统计概览 |

## 三步验收演示 (curl)

确保服务已启动后，执行以下三步验证：

### 第一步：新建心形慕斯订单

```bash
curl -X POST "http://localhost:8080/api/orders/" \
  -H "Content-Type: application/json" \
  -d '{
    "customer_name": "王小姐",
    "customer_phone": "13800138000",
    "cake_size": "8寸",
    "cake_flavor": "慕斯",
    "cake_shape": "心形",
    "pickup_date": "2026-02-14T15:00:00",
    "pickup_time_slot": "下午 15:00-17:00",
    "deposit": 100.0,
    "total_price": 299.0,
    "greeting_message": "亲爱的，情人节快乐！永远爱你 ❤️",
    "special_notes": "请用粉色裱花，加草莓装饰"
  }'
```

预期返回：
```json
{
  "id": 1,
  "customer_name": "王小姐",
  "customer_phone": "13800138000",
  "cake_size": "8寸",
  "cake_flavor": "慕斯",
  "cake_shape": "心形",
  "status": "pending",
  "balance": 199.0,
  ...
}
```

### 第二步：标记已取货

将订单状态流转至「已取货」。先假设订单已完成制作流程，直接标记为已取货：

```bash
curl -X PATCH "http://localhost:8080/api/orders/1/status" \
  -H "Content-Type: application/json" \
  -d '{
    "status": "ready"
  }'

curl -X PATCH "http://localhost:8080/api/orders/1/status" \
  -H "Content-Type: application/json" \
  -d '{
    "status": "picked_up"
  }'
```

最后一次调用预期返回：
```json
{
  "id": 1,
  "status": "picked_up",
  "picked_up_at": "2026-02-14T...",
  ...
}
```

### 第三步：查询逾期订单列表

为了演示逾期功能，我们先创建一个取货时间在过去 3 小时的订单（模拟超时）：

```bash
# 创建一个模拟逾期的订单（取货时间设为 3 小时前）
curl -X POST "http://localhost:8080/api/orders/" \
  -H "Content-Type: application/json" \
  -d '{
    "customer_name": "张先生",
    "customer_phone": "13900139000",
    "cake_size": "6寸",
    "cake_flavor": "巧克力",
    "cake_shape": "圆形",
    "pickup_date": "2026-06-09T08:00:00",
    "pickup_time_slot": "上午 09:00-11:00",
    "deposit": 50.0,
    "total_price": 168.0,
    "greeting_message": "生日快乐！"
  }'

# 将其状态设为待取货
curl -X PATCH "http://localhost:8080/api/orders/2/status" \
  -H "Content-Type: application/json" \
  -d '{
    "status": "ready"
  }'

# 查询逾期 2 小时以上的订单
curl "http://localhost:8080/api/orders/overdue/list?overdue_hours=2"
```

预期返回（如果取货时间确实在 2 小时前）：
```json
[
  {
    "id": 2,
    "customer_name": "张先生",
    "status": "ready",
    "overdue_hours": 3.5,
    ...
  }
]
```

## 订单状态说明

| 状态 | 说明 | 可流转至 |
|------|------|----------|
| `pending` | 待确认 | 待裱花、已取消 |
| `to_decorate` | 待裱花 | 裱花中、已取消 |
| `decorating` | 裱花中 | 冷藏中、已取消 |
| `chilling` | 冷藏中 | 待取货、已取消 |
| `ready` | 待取货 | 已取货、已取消 |
| `picked_up` | 已取货 | - |
| `cancelled` | 已取消 | - |

## 项目结构

```
.
├── backend/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py          # FastAPI 主入口
│   │   ├── database.py      # 数据库配置
│   │   ├── models.py        # SQLAlchemy 模型
│   │   ├── schemas.py       # Pydantic 模式
│   │   └── crud.py          # 业务逻辑
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── OrderCard.jsx
│   │   │   └── OrderFormModal.jsx
│   │   ├── App.jsx
│   │   ├── api.js
│   │   ├── index.css
│   │   └── main.jsx
│   ├── Dockerfile
│   ├── nginx.conf
│   ├── vite.config.js
│   └── package.json
├── docker-compose.yml
├── Makefile
└── README.md
```

## 开发模式

### 后端开发

```bash
cd backend
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### 前端开发

```bash
cd frontend
npm install
npm run dev
```

前端开发服务器运行在 http://localhost:3000，API 请求会代理到后端 8000 端口。
