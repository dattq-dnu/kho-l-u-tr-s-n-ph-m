# Kho Mẫu Edit

Thư mục hoàn chỉnh gồm giao diện web cộng đồng, 3 nút thêm nhanh theo loại app (XML, CapCut, Alight Motion), hàng chờ duyệt bài và backend Node.js lưu trữ ra `data.json`.

## Chạy cục bộ

```bash
ADMIN_KEY=mat-khau-admin npm start
```

Mở `http://localhost:3000`.

## Cấu trúc thư mục

- `index.html` — Giao diện chính, form gửi sản phẩm, 3 nút thêm nhanh, chế độ duyệt bài (Admin).
- `style.css` — Toàn bộ CSS cho giao diện và các nút/nhãn trạng thái.
- `server.js` — API (`GET /api/templates`, `POST /api/submissions`, `PATCH /api/submissions/:id/approve`, `DELETE /api/templates/:id`) và phục vụ file tĩnh.
- `data.json` — Tự động tạo ở lần chạy đầu tiên để lưu danh sách mẫu.
