const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");
const crypto = require("node:crypto");

const PORT = process.env.PORT || 3000;
const ADMIN_KEY = process.env.ADMIN_KEY || "change-me-admin-key";
const DATA_FILE = path.join(__dirname, "data.json");
const PUBLIC_DIR = __dirname;

const SEED_DATA = [
  {
    id: "xml-01",
    ten: "Preset Driver (XML)",
    loai: "XML",
    nguoiGui: "Admin",
    thongSo: "9:16 Hoặc 16:9 • 12-60fps • File .xml",
    moTa: "Tệp dự án XML phù hợp cho đoạn cao trào, dễ căn keyframe và thay lớp ảnh gốc.",
    lienKet: "https://drive.google.com/",
    status: "approved",
    createdAt: "2026-12-01T00:00:00.000Z"
  },
  {
    id: "cc-01",
    ten: "Mẫu CapCut Biến Hình Nhịp Nhanh",
    loai: "CAPCUT",
    nguoiGui: "Admin",
    thongSo: "9:16 • 12 ảnh • Miễn phí",
    moTa: "Tự động khớp beat nhạc, chỉ cần chọn 12 ảnh chân dung hoặc khoảnh khắc du lịch.",
    lienKet: "https://www.capcut.com/vi-vn/template",
    status: "approved",
    createdAt: "2026-12-01T00:00:00.000Z"
  },
  {
    id: "am-01",
    ten: "Dự Án Alight Motion Glow & Twixtor",
    loai: "ALIGHT_MOTION",
    nguoiGui: "Admin",
    thongSo: "4:5 • 60fps • Chia sẻ trực tiếp",
    moTa: "Hiệu ứng phát sáng viền và làm chậm chuyển động, tối ưu cho video ngắn.",
    lienKet: "https://alightmotion.com/",
    status: "approved",
    createdAt: "2026-12-01T00:00:00.000Z"
  }
];

const VALID_TYPES = new Set(["XML", "CAPCUT", "ALIGHT_MOTION"]);

async function readStore() {
  try {
    const raw = await fs.readFile(DATA_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [...SEED_DATA];
  } catch {
    await writeStore(SEED_DATA);
    return [...SEED_DATA];
  }
}

async function writeStore(items) {
  await fs.writeFile(DATA_FILE, JSON.stringify(items, null, 2), "utf8");
}

function isValidHttpUrl(value) {
  try {
    const u = new URL(String(value || "").trim());
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,PATCH,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type,x-admin-key"
  });
  res.end(JSON.stringify(payload));
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 256_000) {
        reject(new Error("Payload too large"));
        req.destroy();
      }
    });
    req.on("end", () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch {
        reject(new Error("Invalid JSON"));
      }
    });
    req.on("error", reject);
  });
}

function isAdmin(req) {
  return req.headers["x-admin-key"] === ADMIN_KEY;
}

async function serveStatic(res, filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const mime = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8"
  }[ext] || "application/octet-stream";

  try {
    const content = await fs.readFile(filePath);
    res.writeHead(200, { "Content-Type": mime });
    res.end(content);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const pathname = url.pathname;

  if (req.method === "OPTIONS") {
    return sendJson(res, 204, {});
  }

  if (req.method === "GET" && pathname === "/api/templates") {
    const status = url.searchParams.get("status") || "approved";
    const items = await readStore();

    if (status !== "approved" && !isAdmin(req)) {
      return sendJson(res, 401, { error: "Cần quyền admin để xem hàng chờ duyệt." });
    }

    const filtered = status === "all"
      ? items
      : items.filter((item) => item.status === status);

    return sendJson(res, 200, { items: filtered });
  }

  if (req.method === "POST" && pathname === "/api/submissions") {
    try {
      const body = await parseBody(req);
      const ten = String(body.ten || "").trim().slice(0, 120);
      const loai = String(body.loai || "XML").trim().toUpperCase();
      const nguoiGui = String(body.nguoiGui || "Ẩn danh").trim().slice(0, 60) || "Ẩn danh";
      const thongSo = String(body.thongSo || "").trim().slice(0, 120);
      const moTa = String(body.moTa || "").trim().slice(0, 600);
      const lienKet = String(body.lienKet || "").trim();

      if (!ten || !moTa || !VALID_TYPES.has(loai) || !isValidHttpUrl(lienKet)) {
        return sendJson(res, 400, { error: "Dữ liệu gửi lên chưa hợp lệ." });
      }

      const items = await readStore();
      const newItem = {
        id: `${loai.toLowerCase()}-${crypto.randomUUID().slice(0, 8)}`,
        ten,
        loai,
        nguoiGui,
        thongSo,
        moTa,
        lienKet,
        status: "pending",
        createdAt: new Date().toISOString()
      };

      items.unshift(newItem);
      await writeStore(items);
      return sendJson(res, 201, { item: newItem, message: "Đã gửi, chờ duyệt." });
    } catch (err) {
      return sendJson(res, 400, { error: err.message || "Lỗi xử lý yêu cầu." });
    }
  }

  const approveMatch = pathname.match(/^\/api\/submissions\/([^/]+)\/approve$/);
  if (req.method === "PATCH" && approveMatch) {
    if (!isAdmin(req)) return sendJson(res, 401, { error: "Unauthorized" });

    const id = approveMatch[1];
    const items = await readStore();
    const target = items.find((x) => x.id === id);
    if (!target) return sendJson(res, 404, { error: "Không tìm thấy mẫu." });

    target.status = "approved";
    await writeStore(items);
    return sendJson(res, 200, { item: target });
  }

  const deleteMatch = pathname.match(/^\/api\/templates\/([^/]+)$/);
  if (req.method === "DELETE" && deleteMatch) {
    if (!isAdmin(req)) return sendJson(res, 401, { error: "Unauthorized" });

    const id = deleteMatch[1];
    const items = await readStore();
    const next = items.filter((x) => x.id !== id);
    if (next.length === items.length) {
      return sendJson(res, 404, { error: "Không tìm thấy mẫu." });
    }

    await writeStore(next);
    return sendJson(res, 200, { deleted: id });
  }

  if (pathname === "/") {
    return serveStatic(res, path.join(PUBLIC_DIR, "index.html"));
  }
  const safePath = path.normalize(pathname).replace(/^(\.\.[/\\])+/, "");
  return serveStatic(res, path.join(PUBLIC_DIR, safePath));
});

server.listen(PORT, () => {
  console.log(`Server chạy tại http://localhost:${PORT}`);
});
