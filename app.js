// DÁN URL WEB APP GOOGLE APPS SCRIPT CỦA BẠN VÀO ĐÂY (khi chạy độc lập trên GitHub Pages)
const APPS_SCRIPT_WEB_APP_URL = "https://script.google.com/macros/s/AKfycbz8X_Ibb4wE4jY84-3t2qW1_jB6u0V4g9o6R5n7H2k3L1p0Q9s8D7f6/exec";

let selectedFileBase64 = null;
let selectedFileName = "";
let selectedFileMime = "";
let extractedUploadLines = [];
let currentDonViMode = "TRUONG";
let draftSaveTimer = null;

const DRAFT_STORAGE_KEY = "ND30_THPT_PHAM_NGU_LAO_DRAFT_V1";
const TEMPLATES_STORAGE_KEY = "ND30_THPT_PHAM_NGU_LAO_TEMPLATES_V1";
const REGISTER_STORAGE_KEY = "ND30_THPT_PHAM_NGU_LAO_OUTGOING_REGISTER_V1";

function isRunningInsideGoogleAppsScript() {
  return typeof google !== "undefined" && google.script && google.script.run;
}

function callBackendAction(payload) {
  return new Promise((resolve, reject) => {
    if (isRunningInsideGoogleAppsScript()) {
      if (payload.action === "uploadFile") {
        google.script.run
          .withSuccessHandler(resolve)
          .withFailureHandler(reject)
          .processUploadedFile(payload.base64Data, payload.fileName, payload.mimeType, payload.addTabIndent);
      } else if (payload.action === "createFromRaw") {
        google.script.run
          .withSuccessHandler(resolve)
          .withFailureHandler(reject)
          .createDocFromRawData(payload.data);
      } else {
        reject(new Error("Hành động không hợp lệ: " + payload.action));
      }
      return;
    }

    if (!APPS_SCRIPT_WEB_APP_URL || APPS_SCRIPT_WEB_APP_URL.includes("DÁN_URL_WEB_APP")) {
      reject(new Error("Chưa cấu hình URL Web App Google Apps Script trong tệp app.js."));
      return;
    }

    fetch(APPS_SCRIPT_WEB_APP_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    })
      .then((res) => {
        if (!res.ok) throw new Error("Lỗi mạng HTTP " + res.status);
        return res.json();
      })
      .then((data) => {
        if (!data || !data.success) {
          reject(new Error((data && data.message) || "Xử lý phía máy chủ thất bại."));
        } else {
          resolve(data);
        }
      })
      .catch(reject);
  });
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&")
    .replace(/</g, "<")
    .replace(/>/g, ">")
    .replace(/"/g, """);
}

function padTwoDigits(num) {
  const n = parseInt(num, 10);
  if (isNaN(n)) return String(num || "");
  return n < 10 ? "0" + n : String(n);
}

function formatVietnameseDateStr(day, month, year) {
  return `ngày ${padTwoDigits(day)} tháng ${padTwoDigits(month)} năm ${year}`;
}

function applyTodayVietnameseDate() {
  const now = new Date();
  const dd = padTwoDigits(now.getDate());
  const mm = padTwoDigits(now.getMonth() + 1);
  const yyyy = now.getFullYear();
  const diaDanhEl = document.getElementById("diaDanhNgay");
  const cur = (diaDanhEl.value || "").trim();
  const prefixMatch = cur.match(/^([^,]+),/);
  const place = prefixMatch ? prefixMatch[1].trim() : "Hải Phòng";
  diaDanhNgayEl.value = `${place}, ngày ${dd} tháng ${mm} năm ${yyyy}`;
  updateLivePreview();
  scheduleAutoSaveDraft();
}

function normalizeDiaDanhNgayField(val) {
  let s = String(val || "").trim();
  if (!s) return s;

  s = s.replace(/\bngày\s+(\d{1,2})\s+tháng\s+(\d{1,2})\s+năm\s+(\d{4})/gi, (_, d, m, y) => {
    return `ngày ${padTwoDigits(d)} tháng ${padTwoDigits(m)} năm ${y}`;
  });

  if (!/ngày\s+\d{1,2}\s+tháng\s+\d{1,2}\s+năm\s+\d{4}/i.test(s)) {
    const slashMatch = s.match(/^(?:([^,]+),\s*)?(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (slashMatch) {
      const place = (slashMatch[1] || "Hải Phòng").trim();
      s = `${place}, ngày ${padTwoDigits(slashMatch[2])} tháng ${padTwoDigits(slashMatch[3])} năm ${slashMatch[4]}`;
    }
  }
  return s;
}

function getLoaiVanBanCode(loaiVanBan) {
  const map = {
    "KẾ HOẠCH": "KH",
    "BÁO CÁO": "BC",
    "TỜ TRÌNH": "TTr",
    "CÔNG VĂN": "CV",
    "QUYẾT ĐỊNH": "QĐ",
    "THÔNG BÁO": "TB"
  };
  return map[String(loaiVanBan || "").toUpperCase().trim()] || "VB";
}

function normalizeSoHieuField(soHieu, loaiVanBan) {
  let raw = String(soHieu || "").trim();
  const code = getLoaiVanBanCode(loaiVanBan);
  const defaultUnit = currentDonViMode === "DOAN" ? "ĐTN" : (currentDonViMode === "DANG" ? "ĐU" : "THPTPNL");

  if (!raw) {
    return `01/${code}-${defaultUnit}`;
  }

  raw = raw.replace(/^(\d{1,2})(?=\s*[\/\-])/g, (_, num) => padTwoDigits(num));
  return raw;
}

function normalizeBodyLinesND30(rawText) {
  const lines = String(rawText || "").split(/\r?\n/);
  const result = [];
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i].trim();
    if (!line) continue;

    line = line.replace(/\bngày\s+(\d{1,2})\s+tháng\s+(\d{1,2})\s+năm\s+(\d{4})/gi, (_, d, m, y) => {
      return `ngày ${padTwoDigits(d)} tháng ${padTwoDigits(m)} năm ${y}`;
    });

    if (/^(căn cứ|theo)\b/i.test(line) && !/[;:.]$/.test(line)) {
      line = line + ";";
    }

    result.push(line);
  }
  return result.join("\n");
}

function normalizeNoiNhanLinesND30(rawText) {
  const lines = String(rawText || "").split(/\r?\n/);
  const items = [];
  for (let i = 0; i < lines.length; i++) {
    let l = lines[i].trim();
    if (!l) continue;
    l = l.replace(/^[•*+–—-]+\s*/, "").trim();
    if (!l) continue;
    items.push(l);
  }
  if (items.length === 0) return "";

  return items.map((item, idx) => {
    const isLast = idx === items.length - 1;
    let clean = item.replace(/[;.]$/, "").trim();
    if (isLast) {
      if (!/^lưu\b/i.test(clean)) {
        clean = "Lưu: " + clean;
      }
      return `- ${clean}.`;
    }
    return `- ${clean};`;
  }).join("\n");
}

function autoNormalizeAllND30() {
  const loaiEl = document.getElementById("loaiVanBan");
  const soHieuEl = document.getElementById("soHieu");
  const diaDanhEl = document.getElementById("diaDanhNgay");
  const trichYeuEl = document.getElementById("trichYeu");
  const kinhGuiEl = document.getElementById("kinhGui");
  const noiDungEl = document.getElementById("noiDung");
  const noiNhanEl = document.getElementById("noiNhan");

  soHieuEl.value = normalizeSoHieuField(soHieuEl.value, loaiEl.value);
  diaDanhEl.value = normalizeDiaDanhNgayField(diaDanhEl.value);

  if (trichYeuEl.value.trim()) {
    let ty = trichYeuEl.value.trim().replace(/\.+$/, "");
    ty = ty.charAt(0).toUpperCase() + ty.slice(1);
    trichYeuEl.value = ty;
  }

  if (kinhGuiEl.value.trim()) {
    let kg = kinhGuiEl.value.trim();
    if (!/[;:.]$/.test(kg)) kg += ";";
    kinhGuiEl.value = kg;
  }

  noiDungEl.value = normalizeBodyLinesND30(noiDungEl.value);
  noiNhanEl.value = normalizeNoiNhanLinesND30(noiNhanEl.value);

  updateLivePreview();
  runComplianceAudit();
  scheduleAutoSaveDraft();
}

function insertTabAtCursor(textareaId) {
  const el = document.getElementById(textareaId);
  if (!el) return;
  const start = el.selectionStart || 0;
  const end = el.selectionEnd || 0;
  const val = el.value || "";
  el.value = val.substring(0, start) + "\t" + val.substring(end);
  el.focus();
  el.selectionStart = el.selectionEnd = start + 1;
  updateLivePreview();
  scheduleAutoSaveDraft();
}

function runComplianceAudit() {
  const box = document.getElementById("complianceAuditBox");
  if (!box) return;

  const cqChuQuan = document.getElementById("cqChuQuan").value.trim();
  const cqBanHanh = document.getElementById("cqBanHanh").value.trim();
  const soHieu = document.getElementById("soHieu").value.trim();
  const diaDanhNgay = document.getElementById("diaDanhNgay").value.trim();
  const trichYeu = document.getElementById("trichYeu").value.trim();
  const noiDung = document.getElementById("noiDung").value.trim();
  const noiNhan = document.getElementById("noiNhan").value.trim();
  const chucVuKy = document.getElementById("chucVuKy").value.trim();
  const nguoiKy = document.getElementById("nguoiKy").value.trim();

  const warnings = [];
  const passed = [];

  if (cqBanHanh) passed.push("Đã có cơ quan ban hành");
  else warnings.push("Thiếu tên cơ quan ban hành văn bản.");

  if (soHieu && /\d+\/[A-Za-zĐđ]+/.test(soHieu)) {
    passed.push("Số và ký hiệu văn bản đúng cấu trúc");
  } else {
    warnings.push("Số và ký hiệu văn bản chưa rõ ràng (VD: 01/KH-THPTPNL).");
  }

  if (/ngày\s+\d{2}\s+tháng\s+\d{2}\s+năm\s+\d{4}/i.test(diaDanhNgay)) {
    passed.push("Địa danh, ngày tháng chuẩn 2 chữ số ngày/tháng");
  } else {
    warnings.push("Địa danh, ngày tháng nên chuẩn dạng: 'Hải Phòng, ngày 05 tháng 12 năm 2026'.");
  }

  if (trichYeu) passed.push("Đã có trích yếu nội dung");
  else warnings.push("Chưa nhập trích yếu nội dung văn bản.");

  if (noiDung) passed.push("Đã có nội dung chính");
  else warnings.push("Nội dung văn bản đang trống.");

  if (/lưu\s*:/i.test(noiNhan)) {
    passed.push("Phần Nơi nhận có mục 'Lưu: VT.'");
  } else {
    warnings.push("Phần Nơi nhận nên kết thúc bằng '- Lưu: VT.'.");
  }

  if (chucVuKy && nguoiKy) {
    passed.push("Đã đủ chức vụ và họ tên người ký");
  } else {
    warnings.push("Còn thiếu quyền hạn/chức vụ hoặc họ tên người ký.");
  }

  let html = `<div class="fw-bold text-primary mb-1">🔍 Kết quả kiểm tra thể thức Nghị định 30/2020/NĐ-CP:</div>`;
  if (passed.length > 0) {
    html += `<div class="small text-success mb-1">✅ Đạt (${passed.length}): ${escapeHtml(passed.join(" • "))}</div>`;
  }
  if (warnings.length > 0) {
    html += `<div class="small text-danger">⚠️ Cần lưu ý (${warnings.length}): ${escapeHtml(warnings.join(" "))}</div>`;
  } else {
    html += `<div class="small text-success fw-semibold">🎉 Toàn bộ các mục thể thức cơ bản đã đạt chuẩn!</div>`;
  }
  box.innerHTML = html;
}

// Đảm bảo cơ quan chủ quản và cơ quan ban hành chỉ nằm trên tối đa 2 dòng
function getLeftTwoLines(rawChuQuan, rawBanHanh) {
  const line1 = String(rawChuQuan || "").replace(/\r?\n+/g, " ").trim().toUpperCase();
  const line2 = String(rawBanHanh || "").replace(/\r?\n+/g, " ").trim().toUpperCase();
  return [line1, line2];
}

// Linh hoạt tiêu ngữ bên phải (hỗ trợ tối đa 2 dòng tiêu ngữ/khẩu hiệu)
function getResolvedTieuNgu() {
  const presetEl = document.getElementById("tieuNguPreset");
  const customEl = document.getElementById("tieuNguCustom");
  const selectedPreset = presetEl ? presetEl.value : "AUTO";
  const rawCustomLines = (customEl ? customEl.value : "")
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean)
    .slice(0, 2);

  let mode = selectedPreset;
  if (selectedPreset === "AUTO") {
    if (currentDonViMode === "DOAN") mode = "DOAN_TNCS";
    else if (currentDonViMode === "DANG") mode = "DANG_CSVN";
    else mode = "QUOC_HIEU_TIEU_NGU";
  }

  let lines = rawCustomLines;
  if (lines.length === 0) {
    if (mode === "QUOC_HIEU_TIEU_NGU") {
      lines = ["Độc lập - Tự do - Hạnh phúc"];
    } else {
      lines = [];
    }
  }
  return { mode, lines };
}

function onTieuNguPresetChange() {
  const presetVal = document.getElementById("tieuNguPreset").value;
  const customEl = document.getElementById("tieuNguCustom");
  if (customEl) {
    if (presetVal === "QUOC_HIEU_TIEU_NGU" && !customEl.value.trim()) {
      customEl.value = "Độc lập - Tự do - Hạnh phúc";
    } else if (presetVal === "TIEU_NGU_TU_DO" && !customEl.value.trim()) {
      customEl.value = "Đoàn kết - Sáng tạo - Phát triển\nVì học sinh thân yêu";
    }
  }
  updateLivePreview();
  scheduleAutoSaveDraft();
}

function applyPreviewZoom() {
  const zoomSelect = document.getElementById("previewZoom");
  const previewArea = document.getElementById("docPreviewArea");
  if (!zoomSelect || !previewArea) return;
  const scale = parseFloat(zoomSelect.value) || 1;
  previewArea.style.transform = `scale(${scale})`;
  previewArea.style.marginBottom = scale < 1 ? `${Math.round((scale - 1) * 1123)}px` : "0px";
}

function updateLivePreview() {
  const previewEl = document.getElementById("docPreviewArea");
  if (!previewEl) return;

  const cqChuQuan = escapeHtml(document.getElementById("cqChuQuan").value.trim().toUpperCase());
  const cqBanHanh = escapeHtml(document.getElementById("cqBanHanh").value.trim().toUpperCase());
  const loaiVanBan = escapeHtml(document.getElementById("loaiVanBan").value.trim().toUpperCase());
  const soHieu = escapeHtml(document.getElementById("soHieu").value.trim() || "..../....");
  const diaDanhNgay = escapeHtml(document.getElementById("diaDanhNgay").value.trim() || "Hải Phòng, ngày ... tháng ... năm 2026");
  const trichYeuRaw = document.getElementById("trichYeu").value.trim();
  const trichYeu = escapeHtml(trichYeuRaw);
  const kinhGui = escapeHtml(document.getElementById("kinhGui").value.trim());
  const noiDungRaw = document.getElementById("noiDung").value;
  const noiNhanRaw = document.getElementById("noiNhan").value;
  const chucVuKy = escapeHtml(document.getElementById("chucVuKy").value.trim().toUpperCase());
  const nguoiKy = escapeHtml(document.getElementById("nguoiKy").value.trim());

  const leftLines = getLeftTwoLines(
    document.getElementById("cqChuQuan").value,
    document.getElementById("cqBanHanh").value
  );
  let leftHtml = "";
  if (leftLines[0]) leftHtml += `<div style="font-size:11.5pt;font-weight:normal;">${escapeHtml(leftLines[0])}</div>`;
  if (leftLines[1]) leftHtml += `<div style="font-size:11.5pt;font-weight:bold;">${escapeHtml(leftLines[1])}</div>`;
  leftHtml += `<div><span class="nd30-line-short"></span></div>`;
  leftHtml += `<div style="font-size:13pt;">Số: ${soHieu}</div>`;
  if (loaiVanBan === "CÔNG VĂN" && trichYeu) {
    leftHtml += `<div style="font-size:12pt;margin-top:4px;">V/v ${trichYeu}</div>`;
  }

  const tnConfig = getResolvedTieuNgu();
  let rightHtml = "";
  if (tnConfig.mode === "DOAN_TNCS") {
    rightHtml += `<div style="font-size:11.5pt;font-weight:bold;white-space:nowrap;">ĐOÀN THANH NIÊN CỘNG SẢN HỒ CHÍ MINH</div>`;
    if (tnConfig.lines[0]) {
      rightHtml += `<div style="font-size:12.5pt;font-weight:bold;margin-top:2px;">${escapeHtml(tnConfig.lines[0])}</div>`;
    }
    if (tnConfig.lines[1]) {
      rightHtml += `<div style="font-size:12pt;font-weight:bold;">${escapeHtml(tnConfig.lines[1])}</div>`;
    }
    rightHtml += `<div><span class="nd30-line-long"></span></div>`;
  } else if (tnConfig.mode === "DANG_CSVN") {
    rightHtml += `<div style="font-size:12pt;font-weight:bold;">ĐẢNG CỘNG SẢN VIỆT NAM</div>`;
    if (tnConfig.lines[0]) {
      rightHtml += `<div style="font-size:12pt;font-weight:bold;margin-top:2px;">${escapeHtml(tnConfig.lines[0])}</div>`;
    }
    rightHtml += `<div><span class="nd30-line-short"></span></div>`;
  } else if (tnConfig.mode === "TIEU_NGU_TU_DO") {
    if (tnConfig.lines[0]) {
      rightHtml += `<div style="font-size:12.5pt;font-weight:bold;">${escapeHtml(tnConfig.lines[0])}</div>`;
    }
    if (tnConfig.lines[1]) {
      rightHtml += `<div style="font-size:12.5pt;font-weight:bold;">${escapeHtml(tnConfig.lines[1])}</div>`;
    }
    rightHtml += `<div><span class="nd30-line-long"></span></div>`;
  } else {
    rightHtml += `<div style="font-size:11.5pt;font-weight:bold;white-space:nowrap;">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</div>`;
    if (tnConfig.lines[0]) {
      rightHtml += `<div style="font-size:13pt;font-weight:bold;">${escapeHtml(tnConfig.lines[0])}</div>`;
    }
    if (tnConfig.lines[1]) {
      rightHtml += `<div style="font-size:12.5pt;font-weight:bold;">${escapeHtml(tnConfig.lines[1])}</div>`;
    }
    rightHtml += `<div><span class="nd30-line-long"></span></div>`;
  }
  rightHtml += `<div style="font-size:13pt;font-style:italic;margin-top:4px;">${diaDanhNgay}</div>`;

  let titleHtml = "";
  if (loaiVanBan !== "CÔNG VĂN") {
    titleHtml += `<div class="nd30-title">${loaiVanBan}</div>`;
    if (trichYeu) {
      titleHtml += `<div class="nd30-trich-yeu">${trichYeu}</div>`;
      titleHtml += `<div style="text-align:center;"><span class="nd30-line-short"></span></div>`;
    }
  }

  let kinhGuiHtml = "";
  if (kinhGui) {
    kinhGuiHtml = `<div class="nd30-kinh-gui">Kính gửi: ${kinhGui}</div>`;
  }

  const bodyLines = (noiDungRaw || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  let bodyHtml = "";
  if (bodyLines.length === 0) {
    bodyHtml = `<p class="nd30-para text-muted">[Nội dung văn bản sẽ hiển thị tại đây...]</p>`;
  } else {
    bodyHtml = bodyLines
      .map((line) => {
        const isHeading = /^(phần\s+(thứ\s+)?[ivx0-9]+|mục\s+[ivx0-9]+|điều\s+\d+|i\.\s|ii\.\s|iii\.\s|iv\.\s|v\.\s)/i.test(line);
        const cls = isHeading ? "nd30-para nd30-para-bold" : "nd30-para";
        return `<p class="${cls}">${escapeHtml(line)}</p>`;
      })
      .join("");
  }

  const noiNhanLines = (noiNhanRaw || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const noiNhanHtml = noiNhanLines.length
    ? noiNhanLines.map((l) => `<div style="line-height:1.25;">${escapeHtml(l)}</div>`).join("")
    : `<div>- Như trên;</div><div>- Lưu: VT.</div>`;

  const chucVuLines = (chucVuKy || "HIỆU TRƯỞNG").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const chucVuHtml = chucVuLines.map((l) => `<div>${escapeHtml(l)}</div>`).join("");

  previewEl.innerHTML = `
    <table class="nd30-header-table">
      <tr>
        <td>${leftHtml}</td>
        <td>${rightHtml}</td>
      </tr>
    </table>
    ${titleHtml}
    ${kinhGuiHtml}
    <div>${bodyHtml}</div>
    <table class="nd30-footer-table">
      <tr>
        <td class="nd30-footer-left">
          <div style="font-weight:bold;font-style:italic;margin-bottom:3px;">Nơi nhận:</div>
          ${noiNhanHtml}
        </td>
        <td class="nd30-footer-right">
          ${chucVuHtml}
          <div style="height:72px;"></div>
          <div>${nguoiKy}</div>
        </td>
      </tr>
    </table>
  `;
  applyPreviewZoom();
}

function collectFormState() {
  return {
    donViMode: currentDonViMode,
    cqChuQuan: getLeftTwoLines(document.getElementById("cqChuQuan").value, document.getElementById("cqBanHanh").value)[0],
    cqBanHanh: getLeftTwoLines(document.getElementById("cqChuQuan").value, document.getElementById("cqBanHanh").value)[1],
    tieuNguMode: getResolvedTieuNgu().mode,
    tieuNguLines: getResolvedTieuNgu().lines,
    tieuNguPreset: document.getElementById("tieuNguPreset") ? document.getElementById("tieuNguPreset").value : "AUTO",
    tieuNguCustom: document.getElementById("tieuNguCustom") ? document.getElementById("tieuNguCustom").value : "",
    loaiVanBan: document.getElementById("loaiVanBan").value,
    soHieu: document.getElementById("soHieu").value,
    diaDanhNgay: document.getElementById("diaDanhNgay").value,
    trichYeu: document.getElementById("trichYeu").value,
    kinhGui: document.getElementById("kinhGui").value,
    noiDung: document.getElementById("noiDung").value,
    noiNhan: document.getElementById("noiNhan").value,
    presetChucVu: document.getElementById("presetChucVu").value,
    presetNguoiKy: document.getElementById("presetNguoiKy").value,
    chucVuKy: document.getElementById("chucVuKy").value,
    nguoiKy: document.getElementById("nguoiKy").value,
    autoAddTabIndent: document.getElementById("autoAddTabIndent").checked
  };
}

function applyFormState(state) {
  if (!state) return;
  if (state.donViMode) {
    currentDonViMode = state.donViMode;
    updateDonViButtons(currentDonViMode);
  }
  document.getElementById("cqChuQuan").value = state.cqChuQuan ?? "";
  document.getElementById("cqBanHanh").value = state.cqBanHanh ?? "";
  if (document.getElementById("tieuNguPreset")) document.getElementById("tieuNguPreset").value = state.tieuNguPreset || "AUTO";
  if (document.getElementById("tieuNguCustom")) document.getElementById("tieuNguCustom").value = state.tieuNguCustom ?? "";
  document.getElementById("loaiVanBan").value = state.loaiVanBan || "KẾ HOẠCH";
  document.getElementById("soHieu").value = state.soHieu ?? "";
  document.getElementById("diaDanhNgay").value = state.diaDanhNgay ?? "Hải Phòng, ngày 05 tháng 12 năm 2026";
  document.getElementById("trichYeu").value = state.trichYeu ?? "";
  document.getElementById("kinhGui").value = state.kinhGui ?? "";
  document.getElementById("noiDung").value = state.noiDung ?? "";
  document.getElementById("noiNhan").value = state.noiNhan ?? "";
  if (state.presetChucVu) document.getElementById("presetChucVu").value = state.presetChucVu;
  if (state.presetNguoiKy) document.getElementById("presetNguoiKy").value = state.presetNguoiKy;
  document.getElementById("chucVuKy").value = state.chucVuKy ?? "";
  document.getElementById("nguoiKy").value = state.nguoiKy ?? "";
  if (typeof state.autoAddTabIndent === "boolean") {
    document.getElementById("autoAddTabIndent").checked = state.autoAddTabIndent;
  }
  updateLivePreview();
}

function scheduleAutoSaveDraft() {
  if (draftSaveTimer) clearTimeout(draftSaveTimer);
  draftSaveTimer = setTimeout(() => {
    try {
      const payload = {
        savedAt: new Date().toLocaleTimeString("vi-VN"),
        state: collectFormState()
      };
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(payload));
      const statusEl = document.getElementById("draftStatusText");
      if (statusEl) {
        statusEl.textContent = `💾 Đã tự động lưu nháp lúc ${payload.savedAt}`;
      }
    } catch (e) {}
  }, 300);
}

function restoreDraftIfExists() {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.state) {
      applyFormState(parsed.state);
      const statusEl = document.getElementById("draftStatusText");
      if (statusEl && parsed.savedAt) {
        statusEl.textContent = `💾 Đã khôi phục bản nháp lưu lúc ${parsed.savedAt}`;
      }
    }
  } catch (e) {}
}

function clearDraftForm() {
  try {
    localStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch (e) {}
  setDonViPreset("TRUONG");
  document.getElementById("soHieu").value = "";
  document.getElementById("trichYeu").value = "";
  document.getElementById("kinhGui").value = "";
  document.getElementById("noiDung").value = "";
  const statusEl = document.getElementById("draftStatusText");
  if (statusEl) statusEl.textContent = "💾 Đã xóa nháp & làm mới form";
  updateLivePreview();
}

function getSavedTemplates() {
  try {
    return JSON.parse(localStorage.getItem(TEMPLATES_STORAGE_KEY) || "[]");
  } catch (e) {
    return [];
  }
}

function renderSavedTemplatesDropdown(selectedName = "") {
  const selectEl = document.getElementById("savedTemplatesSelect");
  if (!selectEl) return;
  const list = getSavedTemplates();
  selectEl.innerHTML = `<option value="">-- Chọn mẫu đã lưu (${list.length}) --</option>`;
  list.forEach((tpl) => {
    const opt = document.createElement("option");
    opt.value = tpl.name;
    opt.textContent = tpl.name;
    if (tpl.name === selectedName) opt.selected = true;
    selectEl.appendChild(opt);
  });
}

function saveCurrentAsTemplate() {
  const nameInput = document.getElementById("templateNameInput");
  const name = (nameInput.value || "").trim();
  if (!name) {
    alert("Vui lòng nhập tên mẫu hay dùng trước khi lưu.");
    nameInput.focus();
    return;
  }
  const list = getSavedTemplates();
  const idx = list.findIndex((t) => t.name.toLowerCase() === name.toLowerCase());
  const entry = { name, state: collectFormState() };
  if (idx >= 0) list[idx] = entry;
  else list.unshift(entry);
  localStorage.setItem(TEMPLATES_STORAGE_KEY, JSON.stringify(list));
  nameInput.value = "";
  renderSavedTemplatesDropdown(name);
  alert(`Đã lưu mẫu "${name}".`);
}

function loadSelectedTemplate() {
  const selectEl = document.getElementById("savedTemplatesSelect");
  const name = selectEl.value;
  if (!name) {
    alert("Vui lòng chọn một mẫu đã lưu.");
    return;
  }
  const tpl = getSavedTemplates().find((t) => t.name === name);
  if (!tpl || !tpl.state) return;
  applyFormState(tpl.state);
  scheduleAutoSaveDraft();
}

function deleteSelectedTemplate() {
  const selectEl = document.getElementById("savedTemplatesSelect");
  const name = selectEl.value;
  if (!name) return;
  const next = getSavedTemplates().filter((t) => t.name !== name);
  localStorage.setItem(TEMPLATES_STORAGE_KEY, JSON.stringify(next));
  renderSavedTemplatesDropdown();
}

function getOutgoingRegister() {
  try {
    return JSON.parse(localStorage.getItem(REGISTER_STORAGE_KEY) || "[]");
  } catch (e) {
    return [];
  }
}

function saveOutgoingRegister(rows) {
  localStorage.setItem(REGISTER_STORAGE_KEY, JSON.stringify(rows));
  renderOutgoingRegisterTable();
}

function addCurrentDocToRegister() {
  const soHieu = document.getElementById("soHieu").value.trim() || "Chưa cấp số";
  const diaDanhNgay = document.getElementById("diaDanhNgay").value.trim();
  const loaiVanBan = document.getElementById("loaiVanBan").value.trim();
  const trichYeu = document.getElementById("trichYeu").value.trim() || "(Không có trích yếu)";
  const nguoiKy = document.getElementById("nguoiKy").value.trim();
  const noiNhan = document.getElementById("noiNhan").value.trim().replace(/\r?\n+/g, "; ");

  const rows = getOutgoingRegister();
  rows.unshift({
    id: Date.now(),
    soHieu,
    diaDanhNgay,
    loaiVanBan,
    trichYeu,
    nguoiKy,
    noiNhan
  });
  saveOutgoingRegister(rows);
  alert(`Đã ghi văn bản "${soHieu} - ${trichYeu}" vào Sổ đăng ký văn bản đi.`);
}

function deleteRegisterRow(id) {
  const rows = getOutgoingRegister().filter((r) => r.id !== id);
  saveOutgoingRegister(rows);
}

function clearOutgoingRegister() {
  if (!confirm("Xóa toàn bộ dữ liệu trong Sổ đăng ký văn bản đi?")) return;
  saveOutgoingRegister([]);
}

function renderOutgoingRegisterTable() {
  const tbody = document.getElementById("outgoingRegisterBody");
  if (!tbody) return;
  const rows = getOutgoingRegister();
  if (!rows.length) {
    tbody.innerHTML = `<tr><td colspan="7" class="text-center text-muted py-4">Chưa có bản ghi nào trong Sổ đăng ký văn bản đi.</td></tr>`;
    return;
  }
  tbody.innerHTML = rows
    .map((r, i) => `
      <tr>
        <td class="text-center">${i + 1}</td>
        <td class="fw-semibold">${escapeHtml(r.soHieu)}</td>
        <td>${escapeHtml(r.diaDanhNgay)}</td>
        <td><strong>${escapeHtml(r.loaiVanBan)}</strong>: ${escapeHtml(r.trichYeu)}</td>
        <td>${escapeHtml(r.nguoiKy)}</td>
        <td>${escapeHtml(r.noiNhan)}</td>
        <td class="text-center">
          <button type="button" class="btn btn-sm btn-outline-danger" onclick="deleteRegisterRow(${r.id})">Xóa</button>
        </td>
      </tr>
    `)
    .join("");
}

function exportOutgoingRegisterCsv() {
  const rows = getOutgoingRegister();
  if (!rows.length) {
    alert("Sổ đăng ký văn bản đi hiện đang trống.");
    return;
  }
  const headers = ["STT", "Số và ký hiệu", "Ngày, tháng ban hành", "Loại văn bản", "Trích yếu nội dung", "Người ký", "Nơi nhận"];
  const csvLines = [
    headers.map((h) => `"${h.replace(/"/g, '""')}"`).join(",")
  ];
  rows.forEach((r, idx) => {
    const line = [
      idx + 1,
      r.soHieu,
      r.diaDanhNgay,
      r.loaiVanBan,
      r.trichYeu,
      r.nguoiKy,
      r.noiNhan
    ].map((cell) => `"${String(cell || "").replace(/"/g, '""')}"`).join(",");
    csvLines.push(line);
  });
  const blob = new Blob(["\uFEFF" + csvLines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "So_Dang_Ky_Van_Ban_Di_ND30.csv";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function populateSelectOptions(selectEl, items, placeholderText) {
  selectEl.innerHTML = "";
  if (placeholderText) {
    const ph = document.createElement("option");
    ph.value = "";
    ph.textContent = placeholderText;
    selectEl.appendChild(ph);
  }
  items.forEach((item) => {
    const opt = document.createElement("option");
    opt.value = item.value;
    opt.textContent = item.label;
    selectEl.appendChild(opt);
  });
}

function initSignerDropdowns() {
  const cvSelect = document.getElementById("presetChucVu");
  const nkSelect = document.getElementById("presetNguoiKy");

  populateSelectOptions(cvSelect, CHUC_VU_PRESETS, "-- Chọn nhanh quyền hạn / chức vụ --");
  populateSelectOptions(nkSelect, NGUOI_KY_PRESETS, "-- Chọn nhanh họ tên người ký --");

  cvSelect.value = "HIỆU TRƯỞNG";
  nkSelect.value = "Đoàn Thanh Tùng";
  onChucVuChange();
  onNguoiKyChange();
}

function onChucVuChange() {
  const cvVal = document.getElementById("presetChucVu").value;
  const cvTextarea = document.getElementById("chucVuKy");
  if (cvVal) {
    cvTextarea.value = cvVal;
  }
}

function onNguoiKyChange() {
  const nkVal = document.getElementById("presetNguoiKy").value;
  const nkInput = document.getElementById("nguoiKy");
  if (nkVal) {
    nkInput.value = nkVal;
  }
}

function updateDonViButtons(mode) {
  document.getElementById("btnModeTruong").classList.remove("active");
  document.getElementById("btnModeDang").classList.remove("active");
  document.getElementById("btnModeDoan").classList.remove("active");

  if (mode === "DOAN") {
    document.getElementById("btnModeDoan").classList.add("active");
  } else if (mode === "DANG") {
    document.getElementById("btnModeDang").classList.add("active");
  } else {
    document.getElementById("btnModeTruong").classList.add("active");
  }
}

function setDonViPreset(mode) {
  currentDonViMode = mode;
  const preset = DON_VI_DEFAULTS[mode] || DON_VI_DEFAULTS.TRUONG;

  updateDonViButtons(mode);

  document.getElementById("cqChuQuan").value = preset.cqChuQuan;
  document.getElementById("cqBanHanh").value = preset.cqBanHanh;
  document.getElementById("noiNhan").value = preset.noiNhan;
  document.getElementById("presetChucVu").value = preset.defaultChucVu;
  document.getElementById("chucVuKy").value = preset.defaultChucVu;
  if (preset.defaultNguoiKy) {
    document.getElementById("presetNguoiKy").value = preset.defaultNguoiKy;
    document.getElementById("nguoiKy").value = preset.defaultNguoiKy;
  }

  updateLivePreview();
  scheduleAutoSaveDraft();
}

function handleFileSelect(input) {
  const file = input.files[0];
  if (!file) return;

  selectedFileName = file.name;
  selectedFileMime = file.type || "application/octet-stream";
  document.getElementById("fileNameDisplay").innerHTML =
    `Đã chọn tệp: <strong class="text-success">${escapeHtml(file.name)}</strong>`;
  document.getElementById("btnProcessFile").disabled = false;
  document.getElementById("btnPreviewUpload").disabled = false;
  extractedUploadLines = [];

  const reader = new FileReader();
  reader.onload = function (e) {
    const dataUrl = e.target.result;
    selectedFileBase64 = dataUrl.split(",")[1];
    extractLinesFromUploadedFile(file, e.target.result).then(() => {
      renderUploadPreview();
    }).catch(() => {
      extractedUploadLines = [`(Đã nạp tệp "${file.name}". Nhấn "Tự động chuẩn hóa & Tải về" để xử lý trực tiếp trên máy chủ.)`];
      renderUploadPreview();
    });
  };
  reader.readAsDataURL(file);
}

function extractLinesFromUploadedFile(file) {
  return new Promise((resolve, reject) => {
    const lower = file.name.toLowerCase();
    const arrayReader = new FileReader();

    arrayReader.onload = function (ev) {
      const buf = ev.target.result;
      try {
        if (lower.endsWith(".docx") && typeof mammoth !== "undefined") {
          mammoth.extractRawText({ arrayBuffer: buf })
            .then((res) => {
              extractedUploadLines = (res.value || "")
                .split(/\r?\n/)
                .map((l) => l.trim())
                .filter(Boolean);
              resolve(extractedUploadLines);
            })
            .catch(reject);
        } else if (lower.endsWith(".xlsx") && typeof JSZip !== "undefined") {
          JSZip.loadAsync(buf).then((zip) => {
            const strings = [];
            const sharedFile = zip.file("xl/sharedStrings.xml");
            const tasks = [];
            if (sharedFile) {
              tasks.push(
                sharedFile.async("string").then((xmlStr) => {
                  const matches = xmlStr.match(/<t[^>]*>([\s\S]*?)<\/t>/g) || [];
                  matches.forEach((m) => {
                    const txt = m.replace(/<[^>]+>/g, "").trim();
                    if (txt) strings.push(txt);
                  });
                })
              );
            }
            Promise.all(tasks).then(() => {
              extractedUploadLines = strings.length
                ? strings
                : [`(File Excel "${file.name}" sẵn sàng chuyển đổi sang Google Sheets chuẩn NĐ 30.)`];
              resolve(extractedUploadLines);
            });
          }).catch(reject);
        } else {
          extractedUploadLines = [`(Tệp "${file.name}" đã sẵn sàng chuẩn hóa thể thức Nghị định 30/2020/NĐ-CP.)`];
          resolve(extractedUploadLines);
        }
      } catch (err) {
        reject(err);
      }
    };
    arrayReader.onerror = reject;
    arrayReader.readAsArrayBuffer(file);
  });
}

function renderUploadPreview() {
  if (!selectedFileName) return;
  const section = document.getElementById("uploadPreviewSection");
  const area = document.getElementById("uploadPreviewArea");
  const meta = document.getElementById("uploadPreviewMeta");
  const addTab = document.getElementById("uploadAddTabIndent").checked;

  section.style.display = "block";
  meta.textContent = `${selectedFileName} • ${addTab ? "Có thụt lề 1,27cm" : "Giữ lề gốc"}`;

  const lines = extractedUploadLines.length
    ? extractedUploadLines
    : [`(Đang đọc nội dung tệp ${selectedFileName}...)`];

  area.innerHTML = lines
    .slice(0, 80)
    .map((line) => {
      const indentStyle = addTab ? "text-indent:1.27cm;" : "text-indent:0;";
      return `<p style="text-align:justify;${indentStyle}font-size:14pt;margin-bottom:8px;">${escapeHtml(line)}</p>`;
    })
    .join("");
}

function triggerBase64Download(base64Data, fileName, mimeType) {
  const byteChars = atob(base64Data);
  const byteNumbers = new Array(byteChars.length);
  for (let i = 0; i < byteChars.length; i++) {
    byteNumbers[i] = byteChars.charCodeAt(i);
  }
  const byteArray = new Uint8Array(byteNumbers);
  const blob = new Blob([byteArray], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function showLoader(text) {
  document.getElementById("loaderText").textContent = text || "Đang xử lý văn bản theo Nghị định 30...";
  document.getElementById("loader").style.display = "block";
}

function hideLoader() {
  document.getElementById("loader").style.display = "none";
}

function uploadAndFormat() {
  if (!selectedFileBase64) {
    alert("Vui lòng chọn file trước!");
    return;
  }
  const addTabIndent = document.getElementById("uploadAddTabIndent").checked;
  showLoader("Đang chuẩn hóa file theo Nghị định 30/2020/NĐ-CP...");
  document.getElementById("btnProcessFile").disabled = true;

  callBackendAction({
    action: "uploadFile",
    base64Data: selectedFileBase64,
    fileName: selectedFileName,
    mimeType: selectedFileMime,
    addTabIndent
  })
    .then((res) => {
      hideLoader();
      document.getElementById("btnProcessFile").disabled = false;
      triggerBase64Download(res.base64Data, res.fileName, res.mimeType);
      alert("Đã chuẩn hóa xong và tải tệp về máy!");
    })
    .catch((err) => {
      hideLoader();
      document.getElementById("btnProcessFile").disabled = false;
      alert("Lỗi xử lý tệp: " + err.message);
    });
}

function createFromRaw(outputFormat) {
  const formState = collectFormState();
  if (!formState.noiDung.trim()) {
    alert("Vui lòng nhập nội dung văn bản trước khi xuất file.");
    return;
  }

  const payloadData = {
    ...formState,
    autoAddTab: formState.autoAddTabIndent,
    outputFormat: outputFormat || "docx"
  };

  showLoader(outputFormat === "pdf" ? "Đang xuất file PDF chuẩn Nghị định 30..." : "Đang xuất file Word (.docx) chuẩn Nghị định 30...");
  document.getElementById("btnExportDocx").disabled = true;
  document.getElementById("btnExportPdf").disabled = true;

  callBackendAction({
    action: "createFromRaw",
    data: payloadData
  })
    .then((res) => {
      hideLoader();
      document.getElementById("btnExportDocx").disabled = false;
      document.getElementById("btnExportPdf").disabled = false;
      triggerBase64Download(res.base64Data, res.fileName, res.mimeType);
    })
    .catch((err) => {
      hideLoader();
      document.getElementById("btnExportDocx").disabled = false;
      document.getElementById("btnExportPdf").disabled = false;
      alert("Lỗi xuất văn bản: " + err.message);
    });
}

document.addEventListener("DOMContentLoaded", () => {
  initSignerDropdowns();
  setDonViPreset("TRUONG");
  renderSavedTemplatesDropdown();
  renderOutgoingRegisterTable();
  restoreDraftIfExists();
  updateLivePreview();
  runComplianceAudit();

  const watchedIds = [
    "cqChuQuan", "cqBanHanh", "tieuNguPreset", "tieuNguCustom",
    "loaiVanBan", "soHieu", "diaDanhNgay", "trichYeu", "kinhGui",
    "noiDung", "noiNhan", "chucVuKy", "nguoiKy"
  ];
  watchedIds.forEach((id) => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener("input", () => {
        updateLivePreview();
        scheduleAutoSaveDraft();
      });
      el.addEventListener("change", () => {
        updateLivePreview();
        scheduleAutoSaveDraft();
      });
    }
  });
});
