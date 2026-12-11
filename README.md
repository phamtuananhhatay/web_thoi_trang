# Aura & Gem — Website bán thời trang và trang sức

Aura & Gem là ứng dụng bán hàng trực tuyến kết hợp quản lý sản phẩm, kho, đơn hàng và báo cáo kinh doanh. Khách hàng có thể mua sắm, tham khảo size, phối đồ và thử áo bằng AI trên ảnh của mình.

README này mô tả bản mã có tích hợp try-on trên nhánh `feature/ai-try-on-ready-20261211`.

## 1. Chức năng chính

| Nhóm người dùng | Chức năng |
| --- | --- |
| Khách truy cập | Xem, tìm kiếm và lọc sản phẩm; xem ảnh, giá, màu, size; đăng ký tài khoản. |
| Khách hàng (`CUSTOMER`) | Quản lý tài khoản và địa chỉ; giỏ hàng; đặt hàng COD; theo dõi đơn; thử áo AI. |
| Nhân viên (`STAFF`) | Tra cứu sản phẩm và khách hàng; nhập/xuất/kiểm kê kho; xem lịch sử kho; xử lý đơn hàng. |
| Quản trị viên (`ADMIN`) | Các chức năng vận hành của nhân viên; quản lý sản phẩm/SKU/ảnh, danh mục, thương hiệu, nhân viên; khóa/mở tài khoản; xem báo cáo. |

Các tiện ích mua sắm:

- **Tư vấn chọn size:** gợi ý áo theo chiều cao, cân nặng và sở thích mặc; gợi ý quần theo vòng eo. Một số nhóm khác có hướng dẫn chọn thủ công. Đây là tính toán theo quy tắc trong ứng dụng, không gửi số đo tới AI.
- **Phối đồ:** chọn các món trong catalog tại `/mix-and-match`, chọn biến thể rồi thêm bộ phối vào giỏ hàng. Trang này không tạo ảnh người mặc bằng AI.
- **Thử áo AI:** tạo ảnh tham khảo từ ảnh người và ảnh áo đúng màu biến thể đã chọn; có thể tải kết quả PNG.

## 2. Công nghệ sử dụng

Các phiên bản dưới đây lấy từ cấu hình của repository; phiên bản thư viện frontend cụ thể được khóa trong `frontend/package-lock.json`.

| Thành phần | Công nghệ | Vai trò |
| --- | --- | --- |
| Giao diện | React 19, TypeScript 7 | Xây dựng giao diện và kiểm tra kiểu dữ liệu. |
| Công cụ frontend | Vite 8, npm | Chạy môi trường phát triển và build giao diện. |
| Giao diện và biểu tượng | Tailwind CSS 4, Lucide React | Định dạng giao diện và hiển thị biểu tượng. |
| Điều hướng, gọi API | React Router 8, Axios | Điều hướng SPA, gửi request và JWT tới backend. |
| Backend | Java 21, Spring Boot 3.5.6, Maven | Cung cấp REST API và xử lý nghiệp vụ. |
| Bảo mật | Spring Security, JWT/JJWT, BCrypt | Xác thực, phân quyền và băm mật khẩu. |
| Truy cập dữ liệu | Spring Data JPA, Hibernate | Ánh xạ thực thể và truy vấn cơ sở dữ liệu. |
| Cơ sở dữ liệu | PostgreSQL 15, Flyway | Lưu dữ liệu và quản lý thay đổi schema. |
| Thử áo AI | OpenAI Image Edit, Spring RestClient, Apache HttpClient 5 | Backend gửi ảnh tới dịch vụ AI và kiểm soát timeout. |
| Xử lý ảnh | Java ImageIO, TwelveMonkeys WebP, metadata-extractor | Kiểm tra, giải mã, chuẩn hóa ảnh và đọc hướng EXIF. |
| Đóng gói, phục vụ web | Docker, Docker Compose, Nginx | Chạy các dịch vụ; phục vụ React và proxy API/ảnh. |
| Tài liệu API | Springdoc OpenAPI, Swagger UI | Mô tả các endpoint backend. |
| Công cụ kiểm tra | TypeScript, Oxlint; JUnit 5, Mockito, MockMvc, Testcontainers; Playwright | Kiểm tra kiểu, mã nguồn và các luồng ứng dụng. |

Backend theo kiến trúc **modular monolith**: các module nghiệp vụ nằm trong một ứng dụng Spring Boot. Khi chạy bằng Compose, trình duyệt truy cập Nginx; Nginx chuyển API đến Spring Boot; backend truy cập PostgreSQL và gọi OpenAI khi người dùng gửi lượt thử áo.

## 3. Cài đặt và chạy bằng Docker

### Chuẩn bị

- Git để tải mã nguồn.
- Docker Desktop hoặc Docker Engine đang chạy, có Docker Compose v2.
- Kết nối mạng cho lần build đầu để tải image và dependency.
- API key OpenAI chỉ cần khi muốn bật try-on. Website có thể chạy với try-on tắt.

Docker thực hiện các bước build Java và Node.js, nên cách chạy này không yêu cầu cài Java, Maven hoặc Node.js riêng trên máy.

### Bước 1 — Tải đúng nhánh

```bash
git clone --branch feature/ai-try-on-ready-20261211 https://github.com/phamtuananhhatay/web_thoi_trang.git
cd web_thoi_trang
```

Nếu đã có repo, mở terminal tại thư mục repo đang chứa `docker-compose.yml` và bản mã try-on. Không cần clone thêm hoặc ghi đè thư mục đang sử dụng.

### Bước 2 — Tạo cấu hình môi trường

PowerShell:

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Bash/Ubuntu WSL:

```bash
if [ ! -f .env ]; then cp .env.example .env; fi
```

Mở `.env` bằng trình soạn thảo và thay các giá trị mẫu:

| Biến | Cách thiết lập |
| --- | --- |
| `POSTGRES_PASSWORD` | Mật khẩu riêng cho PostgreSQL. |
| `APP_JWT_SECRET` | Chuỗi bí mật ngẫu nhiên dài ít nhất 32 byte UTF-8. |
| `APP_DEMO_ADMIN_PASSWORD` | Mật khẩu ban đầu cho tài khoản quản trị demo. |
| `APP_DEMO_STAFF_PASSWORD` | Mật khẩu ban đầu cho tài khoản nhân viên demo. |
| `APP_DEMO_CUSTOMER_PASSWORD` | Mật khẩu ban đầu cho tài khoản khách hàng demo. |
| `WEB_PORT` | Mặc định `8088`. |
| `APP_CORS_ORIGINS` | Mặc định `http://localhost:8088`; đổi tương ứng nếu đổi cổng. |
| `TRYON_ENABLED` | Giữ `false` để chạy website trước khi cấu hình AI. |

Mật khẩu tài khoản nên có ít nhất 8 ký tự, gồm chữ và số. Không đưa `.env` thật hoặc API key lên Git. Compose tự cấu hình kết nối backend đến service `postgres`; các biến `SPRING_DATASOURCE_*` trong mẫu dùng khi chạy backend trực tiếp.

### Bước 3 — Build và khởi động

Chạy từ thư mục gốc repo:

```bash
docker compose config -q
docker compose up -d --build
docker compose ps
```

Chờ các dịch vụ `postgres`, `backend`, `frontend` báo `healthy`, sau đó truy cập:

| Địa chỉ | Chức năng |
| --- | --- |
| `http://localhost:8088` | Trang mua sắm. |
| `http://localhost:8088/admin` | Khu vực quản trị/vận hành. |
| `http://localhost:8088/api/v1/health` | Kiểm tra backend; `data.status` cần là `UP`. |

Nếu Docker chạy trong Ubuntu WSL, mở terminal Ubuntu, chuyển đến repo rồi chạy các lệnh Docker trên. Với thư mục hiện tại trên máy Windows, đường dẫn trong WSL là `/mnt/d/quan_ly_ban_hang/tmp/web-thoi-trang-publish`.

Compose chỉ mở cổng web ra `127.0.0.1`; PostgreSQL và backend nằm trong mạng Docker. Flyway tự chạy khi backend khởi động. Profile `demo` tạo tài khoản và dữ liệu mẫu khi cần.

### Tài khoản demo

| Vai trò | Email | Mật khẩu |
| --- | --- | --- |
| Quản trị viên | `admin@fashionshop.com` | Giá trị `APP_DEMO_ADMIN_PASSWORD` đã đặt. |
| Nhân viên | `staff@fashionshop.com` | Giá trị `APP_DEMO_STAFF_PASSWORD` đã đặt. |
| Khách hàng | `customer@fashionshop.com` | Giá trị `APP_DEMO_CUSTOMER_PASSWORD` đã đặt. |

Mật khẩu trong cấu hình chỉ dùng lúc tạo tài khoản lần đầu. Đổi `.env` hoặc khởi động lại không đổi mật khẩu tài khoản đã tồn tại trong database. Bạn cũng có thể đăng ký tài khoản khách hàng mới tại `/register`.

### Chạy lại và dừng

```bash
# Khởi động lại website đã build
docker compose up -d

# Dừng các dịch vụ và giữ container
docker compose stop

# Dừng và gỡ container/network, vẫn giữ volume dữ liệu
docker compose down
```

Database nằm trong volume `postgres_data`, ảnh sản phẩm nằm trong `uploads_data`. Giữ nguyên repo/tên project Compose để dùng lại đúng volume. Không thêm `-v` vào lệnh `down` nếu muốn giữ dữ liệu.

## 4. Cách sử dụng website

### Khách hàng

1. Đăng nhập hoặc đăng ký tài khoản.
2. Vào **Sản phẩm**, tìm/lọc và mở sản phẩm muốn mua.
3. Chọn đủ màu, size và các lựa chọn để xác định SKU. Có thể mở **Tư vấn chọn size** và áp dụng size tham khảo nếu sản phẩm có biến thể tương ứng.
4. Thêm sản phẩm vào giỏ, kiểm tra số lượng và tổng tiền.
5. Thanh toán: chọn/tạo địa chỉ nhận hàng, kiểm tra thông tin rồi đặt hàng **COD — thanh toán khi nhận hàng**.
6. Xem lịch sử và chi tiết đơn tại `/account/orders`; quản lý địa chỉ tại `/account/addresses`.

Để phối đồ, chọn **Phối đồ** trên thanh điều hướng hoặc mở `/mix-and-match`, chọn các món và biến thể rồi thêm vào giỏ. Nếu chỉ thêm được một phần bộ phối, kiểm tra thông báo và giỏ hàng trước khi thêm tiếp.

### Nhân viên

Đăng nhập tài khoản `STAFF`, mở `/admin`:

- **Tồn kho:** tìm SKU, nhập kho, xuất kho hoặc kiểm kê; xem biến động tại **Lịch sử kho**.
- **Đơn hàng:** mở đơn và chuyển trạng thái theo các thao tác được giao diện cho phép. Luồng giao thành công: chờ xác nhận → đã xác nhận → chuẩn bị hàng → đang giao → đã giao.
- **Khách hàng:** tra cứu hồ sơ, địa chỉ và đơn mua để hỗ trợ khách.

Khi hủy đơn hoặc nhận hàng hoàn, dùng đúng thao tác nghiệp vụ trên đơn để hệ thống cập nhật kho; không sửa tồn thủ công để thay thế bước này.

### Quản trị viên

Đăng nhập tài khoản `ADMIN`, mở `/admin` để:

- Tạo/sửa/ẩn sản phẩm và SKU, cập nhật giá, tải ảnh và gắn màu ảnh.
- Quản lý danh mục, thương hiệu, ngưỡng cảnh báo tồn kho.
- Quản lý nhân viên, khóa/mở tài khoản khách hàng và nhân viên.
- Xem báo cáo theo khoảng ngày: doanh thu, đơn đã giao, trạng thái đơn, SKU bán chạy và tồn thấp.

Doanh thu báo cáo chỉ ghi nhận đơn đã giao và đã thanh toán; tổng doanh thu có bao gồm phí vận chuyển của các đơn đó.

## 5. Bật và dùng tính năng thử áo AI

### Cấu hình backend

Sửa các dòng tương ứng trong `.env` của repo, không thêm dòng trùng tên:

```dotenv
TRYON_ENABLED=true
OPENAI_API_KEY=THAY_BANG_KEY_OPENAI_CUA_BAN
OPENAI_IMAGE_MODEL=gpt-image-2.6-sunburst
TRYON_USER_HOURLY_LIMIT=2
TRYON_GLOBAL_DAILY_LIMIT=20
TRYON_MAX_CONCURRENT=1
TRYON_PROVIDER_TIMEOUT_SECONDS=120
```

Tên model trên là giá trị mẫu hiện có trong mã nguồn. Trước khi dùng thật, kiểm tra tài khoản OpenAI có quyền truy cập model và phương thức Image Edit phù hợp, đồng thời có cấu hình thanh toán. Ứng dụng không tự kiểm tra quyền model hoặc billing lúc khởi động.

Nạp lại biến môi trường bằng cách tạo lại riêng backend:

```bash
docker compose up -d --no-deps --force-recreate backend
docker compose ps
```

Chờ backend healthy. Lệnh `docker compose restart backend` không nạp lại giá trị mới từ `.env`. API key chỉ ở backend; không đặt vào biến `VITE_*` vì các biến đó được đưa vào bundle frontend.

### Thử áo trên giao diện

1. Đăng nhập bằng tài khoản **khách hàng (`CUSTOMER`)**.
2. Mở sản phẩm thuộc danh mục áo thun (`ao-thun`), áo sơ mi (`ao-so-mi`) hoặc áo khoác (`ao-khoac`).
3. Chọn đủ biến thể, bao gồm màu và size. Sản phẩm cần ảnh đã tải lên hệ thống, gắn đúng màu; ảnh chung chỉ được dùng khi xác định được một màu duy nhất.
4. Nhấn **Thử áo bằng AI**, kiểm tra ảnh áo hiển thị.
5. Chọn hoặc kéo thả một ảnh người dạng JPEG, PNG hoặc WebP tĩnh, tối đa **5 MiB**. Chọn ảnh một người, rõ thân trên, đủ sáng, tay không che áo và có quyền sử dụng ảnh.
6. Nhấn **Tạo ảnh thử áo** một lần và chờ. Khi có kết quả, nhấn **Tải ảnh PNG** để lưu về máy.
7. Nhấn **Tiếp tục chọn size / mua hàng** để quay lại sản phẩm.

Kết quả mô phỏng ngoại hình, không xác định độ vừa hay thay thế tư vấn size. Bản hiện tại chỉ thử một chiếc áo, chưa hỗ trợ quần, đầm, trang sức hoặc nhiều món trong cùng một ảnh.

### Chi phí, dữ liệu và hạn mức

- Mỗi lượt tạo ảnh có thể phát sinh phí OpenAI. Website không tự thử lại khi lỗi hoặc timeout. Đóng hộp thoại không bảo đảm nhà cung cấp đã dừng xử lý hoặc không tính phí.
- Ảnh người và ảnh áo được gửi đến OpenAI. Ứng dụng không lưu bền vững ảnh người/kết quả vào database, thư viện ảnh, lịch sử hoặc browser storage; multipart có vùng tạm được dọn sau xử lý. Chính sách lưu dữ liệu của nhà cung cấp được áp dụng riêng.
- Mặc định tối đa 2 lượt/tài khoản/giờ, 20 lượt/toàn hệ thống/ngày và 1 lượt xử lý đồng thời trong backend.
- Bộ đếm hạn mức và khóa chống gửi trùng nằm trong RAM, phù hợp chạy một backend instance; mất khi backend khởi động lại. Đây không phải giới hạn chi phí bằng tiền.
- Khi timeout/chưa rõ kết quả, kiểm tra lượt trước và usage của tài khoản OpenAI trước khi quyết định tạo lượt mới.

Để tắt try-on, đổi `TRYON_ENABLED=false` rồi chạy lại lệnh tạo lại backend ở trên. Các chức năng mua hàng, tư vấn size và phối đồ vẫn sử dụng được.

## 6. Dành cho lập trình viên

### Cấu trúc mã nguồn

```text
backend/
  src/main/java/com/example/fashionshop/
    auth/          Đăng nhập, JWT
    user/          Tài khoản, địa chỉ
    customer/      Nghiệp vụ quản lý khách hàng
    catalog/       Danh mục, thương hiệu, sản phẩm, SKU, ảnh
    cart/          Giỏ hàng
    inventory/     Tồn kho và sổ biến động
    order/         Đặt hàng và xử lý đơn
    report/        Báo cáo kinh doanh
    tryon/         Thử áo AI
    common/        Cấu hình, bảo mật, xử lý lỗi dùng chung
  src/main/resources/db/migration/
frontend/
  src/api/         Kết nối REST API
  src/components/  Thành phần giao diện
  src/pages/       Các trang
  src/contexts/    Trạng thái đăng nhập, giỏ hàng
  src/utils/       Hàm hỗ trợ, tư vấn size, phối đồ, xử lý ảnh
scripts/           Công cụ hỗ trợ và dữ liệu demo
docker-compose.yml
.env.example
```

### Chạy frontend khi phát triển

Cài Node.js 24 và npm để phù hợp image build hiện tại. Khi stack Docker ở cổng `8088` đã hoạt động, mở PowerShell tại gốc repo:

```powershell
Set-Location frontend
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
```

Sửa `frontend/.env.local` để Vite gọi backend qua Nginx:

```dotenv
VITE_API_BASE_URL=http://localhost:8088/api/v1
VITE_ASSET_BASE_URL=http://localhost:8088
```

Trong `.env` gốc, thêm origin phát triển vào danh sách CORS:

```dotenv
APP_CORS_ORIGINS=http://localhost:8088,http://localhost:5173
```

Từ terminal đang ở `frontend/`, quay lại gốc repo, tạo lại backend để nạp CORS rồi chạy frontend:

```powershell
Set-Location ..
docker compose up -d --no-deps --force-recreate backend
Set-Location frontend
npm.cmd ci
npm.cmd run dev
```

Mở `http://localhost:5173`. Đây là giao diện Vite dùng API/database của stack Docker đang chạy. Nếu chạy Spring Boot trực tiếp tại `8080`, dùng cấu hình mặc định trong `frontend/.env.example`; cần Java 21, Maven Wrapper trong `backend/` và PostgreSQL. Spring Boot không tự đọc file `.env` gốc, nên phải truyền biến môi trường cho tiến trình backend.

### Kiểm tra và build

```powershell
# Chạy trong frontend/
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run build

# Chạy trong backend/, cần Java 21
.\mvnw.cmd '-Dmaven.test.skip=true' package
```

Lệnh package trên chỉ build backend. Bộ test nguồn và báo cáo kiểm thử đang giữ cục bộ, không nằm trong bản GitHub này; không coi lệnh build là đã chạy test. Swagger UI được cấu hình tại `/swagger-ui.html` trên backend khi chạy trực tiếp ở `8080`; stack Compose không mở riêng cổng backend.

## 7. Xử lý lỗi thường gặp

| Hiện tượng | Cách kiểm tra |
| --- | --- |
| Không chạy được lệnh Docker | Khởi động Docker Desktop/Engine; nếu dùng Docker trong WSL, chạy lệnh trong terminal Ubuntu có Docker. |
| Web chưa mở hoặc báo 502 lúc khởi động | Chạy `docker compose ps`, chờ backend healthy; kiểm tra `docker compose logs --tail=100 backend`. |
| Cổng `8088` đã được dùng | Đổi `WEB_PORT` và origin tương ứng trong `.env`, chạy lại `docker compose up -d`. |
| Tài khoản demo không nhận mật khẩu mới trong `.env` | Dùng mật khẩu hiện có; seeder không ghi đè mật khẩu tài khoản đã tồn tại. |
| Không có nút thử áo hoặc nút bị khóa | Kiểm tra vai trò CUSTOMER, danh mục được hỗ trợ, chọn đủ SKU và ảnh đúng màu đã upload. |
| Try-on báo chưa sẵn sàng (503) | Kiểm tra cờ bật, key/model backend rồi tạo lại backend để nạp môi trường. |
| Try-on báo giới hạn (429) | Có thể hết quota hoặc đang có lượt xử lý; chờ và kiểm tra lượt trước. |
| Ảnh bị từ chối hoặc quá lớn (413) | Dùng ảnh tĩnh JPEG/PNG/WebP hợp lệ, tối đa 5 MiB; tổng request tối đa 6 MiB. |
| Try-on lỗi provider/timeout (502/504) | Kiểm tra thông báo, quyền model, kết nối và usage; không bấm gửi lại liên tục. |
| Frontend phát triển báo CORS | Cho phép đúng `http://localhost:5173` ở backend và tạo lại backend sau khi sửa `.env`. |

Chỉ chia sẻ log sau khi đã kiểm tra và che thông tin nhạy cảm. Dùng `docker compose config -q` để kiểm tra cấu hình; bản `docker compose config` không có `-q` có thể in giá trị bí mật sau nội suy.
