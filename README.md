# 🍰 私房烘焙坊 - 蛋糕订单台账系统

情人节蛋糕订单全栈管理系统，告别手写账本，数字化管理每一份甜蜜订单。

## 技术栈

- **前端**: React 18 + Vite
- **后端**: FastAPI + SQLAlchemy + SQLite
- **部署**: Docker Compose + Nginx
- **数据持久化**: Docker 命名 Volume

## 版本信息

- **当前版本**: v3.0.0
- **新增功能**: 分期收款流水、尾款门禁、收款统计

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
- ✅ 裱字三字段：字样正文、色号编码、摆放方位备注
- ✅ 订单状态流转：待确认 → 待裱花 → 裱花中 → 冷藏中 → 待取货 → 已取货
- ✅ 按日期筛选、按状态筛选
- ✅ 批量导出当日裱花清单（CSV，含裱字三列）

### 裱字样板库
- 🎨 店长后台维护至多 12 条常用裱字样板
- 📝 样板包含：裱字正文、色号、位置、描述
- ✨ 下单时选择样板自动灌入，支持手动修改
- 🔄 支持启用/停用样板，灵活管理

### 取货档位产能管控
- 📅 每日划分早、午、晚三档，默认每档 3 单
- ⚙️ 支持按日修改各档位接单上限
- 🚫 下单撞满返回 409，提示已满档位与邻近空余档
- 📊 店长周历视图以色块展示饱和度（空闲/适中/紧张/已满）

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

#### 订单相关
| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/orders/` | 创建新订单（含产能校验） |
| GET | `/orders/` | 获取订单列表（支持筛选） |
| GET | `/orders/{id}` | 获取单个订单详情 |
| PATCH | `/orders/{id}` | 更新订单信息 |
| PATCH | `/orders/{id}/status` | 更新订单状态 |
| DELETE | `/orders/{id}` | 删除订单 |
| GET | `/orders/overdue/list` | 获取逾期订单列表 |
| GET | `/orders/decoration/export` | 导出当日裱花清单 |
| GET | `/stats/summary` | 获取统计概览 |

#### 裱字样板相关
| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/decoration-templates/` | 获取裱字样板列表 |
| GET | `/decoration-templates/{id}` | 获取单个样板详情 |
| POST | `/decoration-templates/` | 新建裱字样板（最多12条） |
| PATCH | `/decoration-templates/{id}` | 更新裱字样板 |
| DELETE | `/decoration-templates/{id}` | 删除裱字样板 |

#### 产能管控相关
| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/capacity/slots` | 获取时段信息与默认上限 |
| GET | `/capacity/day` | 获取单日产能饱和度 |
| GET | `/capacity/week` | 获取周产能视图 |
| PUT | `/capacity/day/slot` | 设置某日某档产能上限 |
| POST | `/capacity/batch` | 批量设置产能 |

## 三步验收演示 (curl)

### v1 基础功能验收

详见 [v1 验收步骤](#v1-三步验收演示-curl)

### v2 新增功能验收

确保服务已启动后，执行以下三步验证新增功能：

#### 第一步：创建裱字样板并套用下单

```bash
# 1. 创建一个情人节经典裱字样板
curl -X POST "http://localhost:8080/api/decoration-templates/" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "情人节经典款",
    "inscription_text": "情人节快乐",
    "inscription_color": "#FF69B4",
    "inscription_position": "居中",
    "description": "情人节热销款，粉色居中裱字",
    "sort_order": 1
  }'

# 2. 查看所有可用样板
curl "http://localhost:8080/api/decoration-templates/"

# 3. 下单时套用样板（手动传入裱字字段，模拟前端选择样板后自动填充）
curl -X POST "http://localhost:8080/api/orders/" \
  -H "Content-Type: application/json" \
  -d '{
    "customer_name": "李小姐",
    "customer_phone": "13700137000",
    "cake_size": "6寸",
    "cake_flavor": "草莓",
    "cake_shape": "心形",
    "pickup_date": "2026-02-14T15:00:00",
    "pickup_time_slot": "下午 15:00-17:00",
    "deposit": 80.0,
    "total_price": 199.0,
    "greeting_message": "亲爱的，节日快乐！",
    "inscription_text": "情人节快乐",
    "inscription_color": "#FF69B4",
    "inscription_position": "居中"
  }'
```

预期最后一步返回订单，包含 `inscription_text`、`inscription_color`、`inscription_position` 三个字段。

#### 第二步：验证产能满载拒收（409）

```bash
# 1. 先把 2026-02-14 午档的产能设为 1 单（方便测试满载）
curl -X PUT "http://localhost:8080/api/capacity/day/slot?target_date=2026-02-14&slot=afternoon&max_orders=1"

# 2. 查看当日产能情况
curl "http://localhost:8080/api/capacity/day?target_date=2026-02-14"

# 3. 尝试再下一单午档，应返回 409 冲突
curl -X POST "http://localhost:8080/api/orders/" \
  -H "Content-Type: application/json" \
  -d '{
    "customer_name": "赵先生",
    "customer_phone": "13600136000",
    "cake_size": "8寸",
    "cake_flavor": "巧克力",
    "cake_shape": "圆形",
    "pickup_date": "2026-02-14T15:00:00",
    "pickup_time_slot": "下午 15:00-17:00",
    "deposit": 100.0,
    "total_price": 268.0
  }'
```

预期最后一步返回 HTTP 409，响应体包含：
- `detail.detail`: 提示该时段已满
- `detail.full_slots`: 已满档位列表
- `detail.available_slots`: 空余档位列表（含剩余单数）

#### 第三步：查询某日饱和度

```bash
# 1. 查询单日饱和度
curl "http://localhost:8080/api/capacity/day?target_date=2026-02-14"

# 2. 查询整周饱和度（默认本周）
curl "http://localhost:8080/api/capacity/week"

# 3. 查询指定周的饱和度（传入周一开始日期）
curl "http://localhost:8080/api/capacity/week?start_date=2026-02-09"
```

预期返回：
- `day` 接口返回单日三个时段的 `current`（当前单数）、`max_orders`（上限）、`saturation`（饱和度）
- `week` 接口返回一周 7 天的产能数据，可用于前端周历色块展示

### v1 三步验收演示 (curl)

#### 第一步：新建心形慕斯订单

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

#### 第二步：标记已取货

```bash
curl -X PATCH "http://localhost:8080/api/orders/1/status" \
  -H "Content-Type: application/json" \
  -d '{ "status": "ready" }'

curl -X PATCH "http://localhost:8080/api/orders/1/status" \
  -H "Content-Type: application/json" \
  -d '{ "status": "picked_up" }'
```

#### 第三步：查询逾期订单列表

```bash
curl "http://localhost:8080/api/orders/overdue/list?overdue_hours=2"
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

## 取货时段说明

系统将取货时段自动归类为三档：

| 档位 | 时段范围 | 说明 |
|------|----------|------|
| 早档 | 上午 09:00-12:00 | 晨间取货 |
| 午档 | 下午 14:00-17:00 | 午后取货高峰 |
| 晚档 | 傍晚/晚间 17:00-21:00 | 晚间取货 |

默认每档接单上限为 3 单，可按日调整。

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
│   │   │   ├── OrderFormModal.jsx
│   │   │   └── AdminPage.jsx  # 店长后台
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

## 更新日志

### v2.0.0
- 新增：裱字样板库（最多 12 条，支持启用/停用/排序）
- 新增：订单裱字三字段（正文、色号、位置）
- 新增：取货档位产能管控（早/午/晚三档，默认每档 3 单）
- 新增：下单产能校验，满载返回 409 并提示空余档位
- 新增：店长后台周历产能视图，色块展示饱和度
- 新增：导出裱花 CSV 追加裱字三列
- 新增：店长后台页面（样板管理 + 产能管控）

### v1.0.0
- 基础订单管理功能
- 状态流转
- 逾期提醒
- CSV 导出
