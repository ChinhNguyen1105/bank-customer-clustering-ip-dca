# IP-DCA – Hệ thống phân cụm khách hàng ngân hàng

Ứng dụng web hỗ trợ **phân cụm và phân khúc khách hàng ngân hàng** bằng thuật toán **IP-DCA** (Improved Proximal Difference-of-Convex Algorithm), có đối sánh trực tiếp với **K-Means** và **Fuzzy C-Means (FCM)**. Người dùng đi qua toàn bộ quy trình khai phá dữ liệu trên một giao diện duy nhất: tải dữ liệu, xếp hạng đặc trưng bằng PCA & tiền xử lý, chạy thực nghiệm, đánh giá, trực quan hóa và phân tích cụm.

## Tính năng chính

| Nhóm | Chức năng |
|---|---|
| Data Pipeline | **Datasets** (tải CSV, xem trước, kiểm tra dữ liệu), **Preprocessing** (xếp hạng đặc trưng theo PCA 95%, cấu hình và chạy tiền xử lý) |
| IP-DCA Modeling | **Experiments** (chạy IP-DCA với K-Means++ / VNS), **Elbow Search** (chọn số cụm k), **Algorithm Docs** (tài liệu toán học cho IP-DCA, K-Means, FCM) |
| Evaluation & Analytics | **Evaluation** (Soft/Hard MSSC, Silhouette, Davies-Bouldin, ARI), **Visualization** (PCA, phân phối), **Comparison** (IP-DCA vs K-Means vs FCM), **Sensitivity** (độ nhạy tham số & khởi tạo) |
| Insights & Governance | **Cluster Analysis** (hồ sơ và diễn giải cụm), **Artifacts** (quản lý kết quả), **Data Privacy** (ẩn danh hóa dữ liệu) |

## Công nghệ

- **Backend:** Python, FastAPI, SQLAlchemy, Alembic, pandas, NumPy, scikit-learn
- **Frontend:** Next.js, React, TypeScript, Tailwind CSS, TanStack Query, Recharts
- **Cơ sở dữ liệu:** MySQL

## Cấu trúc thư mục

```
ip-dca/
├── backend/     # FastAPI: app/, migrations/, storage/, tests/
└── frontend/    # Next.js: src/
```

## Yêu cầu

- Python 3.12
- Node.js 18.18+ (khuyến nghị 20 LTS) và npm
- MySQL 8

---

## 1. Chạy Backend

### 1.1. Tạo môi trường ảo và cài thư viện

```bash
cd backend
python -m venv .venv

# Windows (PowerShell)
.venv\Scripts\Activate.ps1
# Linux / macOS
source .venv/bin/activate

pip install -r requirements.txt
```

### 1.2. Tạo file `.env`

Tạo file `backend/.env` (cùng cấp với thư mục `app/`):

```env
APP_ENV=development
DEBUG=true
API_PREFIX=/api/ip-dca

# Bắt buộc
DATABASE_URL=mysql+pymysql://root:mat_khau@localhost:3306/ip_dca?charset=utf8mb4

STORAGE_ROOT=./storage
MAX_UPLOAD_SIZE_MB=100
```

Tạo database trước khi chạy:

```sql
CREATE DATABASE ip_dca CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

### 1.3. Tạo bảng dữ liệu

```bash
alembic upgrade head
```

### 1.4. Khởi động server

```bash
uvicorn app.main:app --reload --port 8000
```

Kiểm tra trên trình duyệt:

- Health check: <http://localhost:8000/health>
- Swagger UI: <http://localhost:8000/docs>

---

## 2. Chạy Frontend

```bash
cd frontend
npm install
```

Tạo file `frontend/.env.local` trỏ tới backend (có thể bỏ qua nếu backend chạy ở `localhost:8000`, vì đây cũng là giá trị mặc định):

```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000/api/ip-dca
```

Khởi động:

```bash
npm run dev
```

Mở trình duyệt tại **<http://localhost:3000>**.

> Backend chỉ cho phép CORS từ `http://localhost:3000` và `http://127.0.0.1:3000`. Nếu đổi cổng frontend, hãy sửa `allow_origins` trong `backend/app/main.py`.

---

## 3. Hướng dẫn sử dụng nhanh

1. Vào **Datasets**, tải lên file **CSV** (chỉ hỗ trợ `.csv`, tối đa 100 MB theo mặc định).
2. Xem trước và kiểm tra dữ liệu ở các tab của dataset.
3. Vào **Preprocessing** để cấu hình và chạy tiền xử lý.
4. Dùng **Elbow Search** để chọn số cụm k phù hợp.
5. Vào **Experiments** để chạy IP-DCA (chạy nền, có hiển thị tiến độ).
6. Xem **Evaluation**, **Visualization**, **Comparison** và **Sensitivity**.
7. Dùng **Cluster Analysis**, **Artifacts** và **Data Privacy** để phân tích cụm, quản lý và ẩn danh kết quả.

## 4. Lỗi thường gặp

| Hiện tượng | Cách xử lý |
|---|---|
| Backend báo lỗi thiếu `DATABASE_URL` | Chưa tạo `backend/.env` hoặc thiếu biến này. |
| Không kết nối được MySQL | MySQL chưa chạy, sai mật khẩu hoặc chưa tạo database `ip_dca`. |
| Lỗi bảng không tồn tại | Chưa chạy `alembic upgrade head`. |
| Giao diện báo "Unable to connect to IP-DCA Backend API" | Backend chưa chạy ở cổng 8000 hoặc `NEXT_PUBLIC_API_BASE_URL` sai. |
| Lỗi CORS | Frontend không chạy ở cổng 3000. |
| Upload bị từ chối | File không phải `.csv` hoặc vượt `MAX_UPLOAD_SIZE_MB`. |