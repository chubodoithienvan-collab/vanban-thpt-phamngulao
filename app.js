// DÁN URL WEB APP GOOGLE APPS SCRIPT CỦA BẠN VÀO ĐÂY (khi chạy độc lập trên GitHub Pages)
// Nếu chạy trực tiếp bên trong HTML của Google Apps Script, để rỗng "" thì tự dùng google.script.run
const GAS_WEBAPP_URL = "https://script.google.com/macros/s/AKfycbxSnfPYnqZlALwBgAQS4poG8a51nBRz8nBimPlvxB7XtdrwRZTdi7gPH8eG3xDvq1TlAA/exec";

const STORAGE_KEYS = {
  DRAFT: "PNL_VB_NOIBO_DRAFT_V1",
  TEMPLATES: "PNL_VB_NOIBO_TEMPLATES_V1"
};

let currentDonViMode = "TRUONG";
let selectedFile = null;
let draftSaveTimer = null;

function handleFileSelect(input) {
  if (input.files && input.files[0]) {
    selectedFile = input.files[0];
    document.getElementById("fileNameDisplay").innerHTML =
      `<strong class="text-success">Đã chọn: ${escapeHtml(selectedFile.name)}</strong>`;
    document.getElementById("btnProcessFile").disabled = false;
    const btnPrev = document.getElementById("btnPreviewUpload");
    if (btnPrev) btnPrev.disabled = false;
    renderUploadPreview();
  }
}

async function renderUploadPreview() {
  const sectionEl = document.getElementById("uploadPreviewSection");
  const areaEl = document.getElementById("uploadPreviewArea");
  const metaEl = document.getElementById("uploadPreviewMeta");
  if (!sectionEl || !areaEl) return;

  if (!selectedFile) {
    sectionEl.style.display = "none";
    return;
  }

  sectionEl.style.display = "block";
  const addTab = document.getElementById("uploadAddTabIndent")
    ? document.getElementById("uploadAddTabIndent").checked
    : true;
  const indentCss = addTab ? "text-indent:1.27cm;" : "text-indent:0;";
  const fileName = selectedFile.name || "";
  if (metaEl) {
    metaEl.textContent = `${fileName} • ${addTab ? "Có Tab 1,27cm" : "Không tự động Tab"}`;
  }

  areaEl.innerHTML = `<p class="nd30-para" style="color:#666;">Đang đọc nội dung xem trước từ file...</p>`;

  try {
    const isSheet = /\.xlsx?$/i.test(fileName);
    const isDocx = /\.docx$/i.test(fileName);

    if (isDocx && typeof mammoth !== "undefined") {
      const arrayBuffer = await selectedFile.arrayBuffer();
      const result = await mammoth.extractRawText({ arrayBuffer });
      const rawText = (result && result.value) ? result.value : "";
      const paras = rawText
        .split(/\r?\n/)
        .map(l => l.trim())
        .filter(Boolean);

      if (paras.length === 0) {
        areaEl.innerHTML = `<p class="nd30-para" style="color:#888;">File Word không có đoạn văn bản thuần để xem trước. Bạn vẫn có thể bấm "Tự động chuẩn hóa & Tải về".</p>`;
        return;
      }

      areaEl.innerHTML = paras
        .map(p => {
          const isHeading = /^(I+|V|X|\d+|Điều \d+)\.\s/.test(p);
          return `<p class="nd30-para ${isHeading ? "nd30-para-bold" : ""}" style="${indentCss}">${escapeHtml(p)}</p>`;
        })
        .join("");
    } else if (isSheet && typeof JSZip !== "undefined") {
      const arrayBuffer = await selectedFile.arrayBuffer();
      const zip = await JSZip.loadAsync(arrayBuffer);
      const sharedStrings = [];
      const ssFile = zip.file("xl/sharedStrings.xml");
      if (ssFile) {
        const ssXml = await ssFile.async("text");
        const parser = new DOMParser();
        const docXml = parser.parseFromString(ssXml, "application/xml");
        docXml.querySelectorAll("si").forEach(si => {
          const texts = Array.from(si.querySelectorAll("t")).map(t => t.textContent || "");
          sharedStrings.push(texts.join(""));
        });
      }

      const sheetFile = zip.file("xl/worksheets/sheet1.xml");
      if (!sheetFile) {
        areaEl.innerHTML = `<p class="nd30-para" style="color:#888;">Không đọc được Sheet 1 để xem trước nhanh. Bạn vẫn có thể bấm "Tự động chuẩn hóa & Tải về".</p>`;
        return;
      }

      const sheetXml = await sheetFile.async("text");
      const parser = new DOMParser();
      const sDoc = parser.parseFromString(sheetXml, "application/xml");
      const rows = Array.from(sDoc.querySelectorAll("sheetData row")).slice(0, 35);

      const tableRowsHtml = rows.map(row => {
        const cells = Array.from(row.querySelectorAll("c")).slice(0, 8).map(c => {
          const tAttr = c.getAttribute("t");
          const vEl = c.querySelector("v");
          let val = vEl ? vEl.textContent : "";
          if (tAttr === "s") {
            val = sharedStrings[parseInt(val, 10)] || "";
          } else if (tAttr === "inlineStr") {
            const isT = c.querySelector("is t");
            val = isT ? isT.textContent : "";
          }
          return `<td style="border:1px solid #999;padding:4px 6px;font-size:12pt;">${escapeHtml(val)}</td>`;
        });
        return `<tr>${cells.join("")}</tr>`;
      }).join("");

      areaEl.innerHTML = `
        <div style="font-size:12pt;font-style:italic;margin-bottom:8px;">Xem trước tối đa 35 dòng đầu của bảng tính (khi xuất sẽ chuẩn hóa toàn bộ sheet):</div>
        <table style="width:100%;border-collapse:collapse;">${tableRowsHtml}</table>
      `;
    } else {
      areaEl.innerHTML = `<p class="nd30-para" style="color:#888;">Định dạng ${escapeHtml(fileName.split(".").pop() || "file")} sẽ được chuyển đổi và chuẩn hóa trực tiếp trên máy chủ khi bấm "Tự động chuẩn hóa & Tải về".</p>`;
    }
  } catch (e) {
    areaEl.innerHTML = `<p class="nd30-para" style="color:#b02a37;">Không thể xem trước cục bộ (${escapeHtml(e.message || e)}). Bạn vẫn có thể bấm "Tự động chuẩn hóa & Tải về".</p>`;
  }
}

function showLoader(show, message = "Đang xử lý văn bản theo Nghị định 30...") {
  const loaderEl = document.getElementById("loader");
  const textEl = document.getElementById("loaderText");
  if (textEl) textEl.textContent = message;
  if (loaderEl) loaderEl.style.display = show ? "block" : "none";
}

function setExportButtonsDisabled(disabled) {
  ["btnProcessFile", "btnExportDocx", "btnExportPdf"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.disabled = disabled;
  });
}

function downloadBase64File(base64, fileName, mimeType) {
  const link = document.createElement("a");
  link.href = `data:${mimeType};base64,${base64}`;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

// Gọi backend: ưu tiên google.script.run nếu có, hoặc fetch tới GAS_WEBAPP_URL nếu host trên GitHub
function callBackend(action, payload) {
  return new Promise((resolve, reject) => {
    if (typeof google !== "undefined" && google.script && google.script.run) {
      const runner = google.script.run
        .withSuccessHandler(res => resolve(res))
        .withFailureHandler(err => reject(err));

      if (action === "uploadFile") {
        runner.processUploadedFile(payload.base64Data, payload.fileName, payload.mimeType, payload.addTabIndent);
      } else if (action === "generateDoc") {
        runner.generateNewDocND30(payload.data);
      } else {
        reject(new Error("Action không được hỗ trợ."));
      }
      return;
    }

    if (!GAS_WEBAPP_URL) {
      reject(new Error("Chưa cấu hình GAS_WEBAPP_URL trong file app.js"));
      return;
    }

    fetch(GAS_WEBAPP_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action, ...payload })
    })
      .then(async r => {
        const text = await r.text();
        try {
          return JSON.parse(text);
        } catch (parseErr) {
          throw new Error("Phản hồi từ máy chủ không phải JSON hợp lệ: " + text.slice(0, 200));
        }
      })
      .then(data => resolve(data))
      .catch(err => reject(err));
  });
}

async function uploadAndFormat() {
  if (!selectedFile) return;
  setExportButtonsDisabled(true);
  showLoader(true, "Đang tải file lên và chuẩn hóa thể thức Nghị định 30...");

  try {
    const base64Data = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = e => {
        const resultStr = String(e.target.result || "");
        const parts = resultStr.split(",");
        if (parts.length < 2) {
          reject(new Error("Không đọc được dữ liệu Base64 của file."));
          return;
        }
        resolve(parts[1]);
      };
      reader.onerror = reject;
      reader.readAsDataURL(selectedFile);
    });

    const addTabIndent = document.getElementById("uploadAddTabIndent")
      ? document.getElementById("uploadAddTabIndent").checked
      : true;

    const res = await callBackend("uploadFile", {
      base64Data,
      fileName: selectedFile.name,
      mimeType: selectedFile.type || "application/octet-stream",
      addTabIndent
    });

    if (res && res.success) {
      downloadBase64File(res.base64, res.fileName, res.mimeType);
    } else {
      alert("Lỗi xử lý file: " + (res && res.error ? res.error : "Không rõ lỗi"));
    }
  } catch (err) {
    alert("Lỗi kết nối máy chủ: " + err.toString());
  } finally {
    showLoader(false);
    setExportButtonsDisabled(false);
  }
}

function normalizeNoiNhan(rawText) {
  const lines = (rawText || "")
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);

  if (lines.length === 0) return "";
  return lines.map((line, idx) => {
    const clean = line.replace(/[;.,]+$/g, "").trim();
    return idx === lines.length - 1 ? clean + "." : clean + ";";
  }).join("\n");
}

async function createFromRaw(format) {
  const normalizedNN = normalizeNoiNhan(document.getElementById("noiNhan").value);
  document.getElementById("noiNhan").value = normalizedNN;

  const data = {
    donViMode: currentDonViMode,
    cqChuQuan: document.getElementById("cqChuQuan").value,
    cqBanHanh: document.getElementById("cqBanHanh").value,
    loaiVanBan: document.getElementById("loaiVanBan").value,
    soHieu: document.getElementById("soHieu").value,
    diaDanhNgay: document.getElementById("diaDanhNgay").value,
    trichYeu: document.getElementById("trichYeu").value,
    kinhGui: document.getElementById("kinhGui").value,
    noiDung: document.getElementById("noiDung").value,
    noiNhan: normalizedNN,
    chucVuKy: document.getElementById("chucVuKy").value,
    nguoiKy: document.getElementById("nguoiKy").value,
    autoAddTab: document.getElementById("autoAddTabIndent") ? document.getElementById("autoAddTabIndent").checked : true,
    format: format
  };

  if (!data.trichYeu.trim() || !data.noiDung.trim()) {
    alert("Vui lòng nhập Trích yếu và Nội dung văn bản!");
    return;
  }

  setExportButtonsDisabled(true);
  showLoader(true, "Đang dựng văn bản, đánh số trang từ trang 2 và xuất file...");
  updateLivePreview();

  try {
    const res = await callBackend("generateDoc", { data });
    if (res && res.success) {
      downloadBase64File(res.base64, res.fileName, res.mimeType);
    } else {
      alert("Lỗi tạo văn bản: " + (res && res.error ? res.error : "Không rõ lỗi"));
    }
  } catch (err) {
    alert("Lỗi kết nối: " + err.toString());
  } finally {
    showLoader(false);
    setExportButtonsDisabled(false);
  }
}

// --- CHỨC VỤ & NGƯỜI KÝ ---
function renderChucVuOptions(mode, autoSelectFirst = true) {
  const selectCV = document.getElementById("presetChucVu");
  const list = CHUC_VU_PRESETS[mode] || CHUC_VU_PRESETS.TRUONG;
  selectCV.innerHTML = "";

  list.forEach((item, idx) => {
    const opt = document.createElement("option");
    opt.value = String(idx);
    opt.textContent = item.label;
    selectCV.appendChild(opt);
  });

  if (autoSelectFirst && list.length > 0) {
    selectCV.selectedIndex = 0;
    applyChucVuByIndex(mode, 0);
  }
}

function applyChucVuByIndex(mode, idx) {
  const list = CHUC_VU_PRESETS[mode] || CHUC_VU_PRESETS.TRUONG;
  const item = list[idx];
  const textareaCV = document.getElementById("chucVuKy");
  const inputNK = document.getElementById("nguoiKy");
  if (!item) return;

  if (item.value === "__CUSTOM__") {
    textareaCV.value = "";
    renderNguoiKyOptions([], true);
    inputNK.value = "";
    textareaCV.focus();
  } else {
    textareaCV.value = item.value;
    renderNguoiKyOptions(item.signers || [], true);
  }
}

function renderNguoiKyOptions(signers, autoFillFirst = true) {
  const selectNK = document.getElementById("presetNguoiKy");
  const inputNK = document.getElementById("nguoiKy");
  selectNK.innerHTML = "";

  signers.forEach(name => {
    const opt = document.createElement("option");
    opt.value = name;
    opt.textContent = name;
    selectNK.appendChild(opt);
  });

  const optCustom = document.createElement("option");
  optCustom.value = "__CUSTOM_NAME__";
  optCustom.textContent = "-- Tự nhập họ tên khác --";
  selectNK.appendChild(optCustom);

  if (autoFillFirst && signers.length > 0) {
    selectNK.selectedIndex = 0;
    inputNK.value = signers[0];
  } else if (signers.length === 0) {
    selectNK.value = "__CUSTOM_NAME__";
  }
}

function onChucVuChange() {
  const idx = parseInt(document.getElementById("presetChucVu").value, 10);
  applyChucVuByIndex(currentDonViMode, idx);
}

function onNguoiKyChange() {
  const val = document.getElementById("presetNguoiKy").value;
  const inputNK = document.getElementById("nguoiKy");
  if (val === "__CUSTOM_NAME__") {
    inputNK.value = "";
    inputNK.focus();
  } else {
    inputNK.value = val;
  }
}

function setDonViPreset(mode) {
  currentDonViMode = mode;
  document.getElementById("btnModeTruong").classList.toggle("active", mode === "TRUONG");
  document.getElementById("btnModeDang").classList.toggle("active", mode === "DANG");
  document.getElementById("btnModeDoan").classList.toggle("active", mode === "DOAN");

  const def = DON_VI_DEFAULTS[mode] || DON_VI_DEFAULTS.TRUONG;
  document.getElementById("cqChuQuan").value = def.cqChuQuan;
  document.getElementById("cqBanHanh").value = def.cqBanHanh;
  document.getElementById("noiNhan").value = def.noiNhanMacDinh;

  renderChucVuOptions(mode, true);
  updateLivePreview();
  scheduleAutoSaveDraft();
}

// --- XEM TRƯỚC A4 ---
function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function applyPreviewZoom() {
  const zoomSelect = document.getElementById("previewZoom");
  const pageEl = document.getElementById("docPreviewArea");
  if (!zoomSelect || !pageEl) return;
  const scale = parseFloat(zoomSelect.value || "1");
  pageEl.style.transform = `scale(${scale})`;
  pageEl.style.marginBottom = scale < 1 ? `-${Math.round((1 - scale) * 1123)}px` : "0px";
}

function updateLivePreview() {
  const previewEl = document.getElementById("docPreviewArea");
  if (!previewEl) return;

  const cqChuQuan = escapeHtml(document.getElementById("cqChuQuan").value.trim().toUpperCase());
  const cqBanHanh = escapeHtml(document.getElementById("cqBanHanh").value.trim().toUpperCase());
  const loaiVanBan = document.getElementById("loaiVanBan").value;
  const soHieu = escapeHtml(document.getElementById("soHieu").value.trim() || "..../....");
  const diaDanhNgay = escapeHtml(document.getElementById("diaDanhNgay").value.trim() || "Hải Phòng, ngày ... tháng ... năm 2026");
  const trichYeu = escapeHtml(document.getElementById("trichYeu").value.trim());
  const kinhGui = escapeHtml(document.getElementById("kinhGui").value.trim());
  const noiDungRaw = document.getElementById("noiDung").value;
  const noiNhanRaw = document.getElementById("noiNhan").value;
  const chucVuKy = escapeHtml(document.getElementById("chucVuKy").value.trim().toUpperCase()).replace(/\r?\n/g, "<br>");
  const nguoiKy = escapeHtml(document.getElementById("nguoiKy").value.trim());

  let leftHtml = "";
  if (cqChuQuan) leftHtml += `<div style="font-size:11.5pt;font-weight:normal;">${cqChuQuan}</div>`;
  if (cqBanHanh) leftHtml += `<div style="font-size:11.5pt;font-weight:bold;">${cqBanHanh}</div>`;
  leftHtml += `<div><span class="nd30-line-short"></span></div>`;
  leftHtml += `<div style="font-size:13pt;">Số: ${soHieu}</div>`;
  if (loaiVanBan === "CÔNG VĂN" && trichYeu) {
    leftHtml += `<div style="font-size:12pt;margin-top:4px;">V/v ${trichYeu}</div>`;
  }

  let rightHtml = "";
  if (currentDonViMode === "DOAN") {
    rightHtml += `<div style="font-size:11.5pt;font-weight:bold;white-space:nowrap;">ĐOÀN THANH NIÊN CỘNG SẢN HỒ CHÍ MINH</div>`;
    rightHtml += `<div><span class="nd30-line-long"></span></div>`;
  } else if (currentDonViMode === "DANG") {
    rightHtml += `<div style="font-size:12pt;font-weight:bold;">ĐẢNG CỘNG SẢN VIỆT NAM</div>`;
    rightHtml += `<div><span class="nd30-line-short"></span></div>`;
  } else {
    rightHtml += `<div style="font-size:11.5pt;font-weight:bold;white-space:nowrap;">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</div>`;
    rightHtml += `<div style="font-size:13pt;font-weight:bold;">Độc lập - Tự do - Hạnh phúc</div>`;
    rightHtml += `<div><span class="nd30-line-long"></span></div>`;
  }
  rightHtml += `<div style="font-size:13pt;font-style:italic;margin-top:4px;">${diaDanhNgay}</div>`;

  let titleBlockHtml = "";
  if (loaiVanBan !== "CÔNG VĂN") {
    titleBlockHtml += `<div class="nd30-title">${escapeHtml(loaiVanBan)}</div>`;
    if (trichYeu) titleBlockHtml += `<div class="nd30-trich-yeu">${trichYeu}</div>`;
    titleBlockHtml += `<div style="text-align:center;margin-bottom:10px;"><span class="nd30-line-short"></span></div>`;
  }

  const kinhGuiHtml = kinhGui ? `<div class="nd30-kinh-gui">Kính gửi: ${kinhGui}</div>` : "";

  const autoTabChecked = document.getElementById("autoAddTabIndent")
    ? document.getElementById("autoAddTabIndent").checked
    : true;

  let bodyHtml = "";
  noiDungRaw.split(/\r?\n/).forEach(line => {
    const hasLeadingTab = /^\t/.test(line);
    const trimmed = line.trim();
    if (!trimmed) return;
    const isHeading = /^(I+|V|X|\d+|Điều \d+)\.\s/.test(trimmed);
    const showIndent = autoTabChecked || hasLeadingTab;
    const tabPrefix = hasLeadingTab ? '<span style="color:#0d6efd;font-weight:bold;">⇥ </span>' : "";
    bodyHtml += `<p class="nd30-para ${isHeading ? "nd30-para-bold" : ""}" style="${showIndent ? "text-indent:1.27cm;" : "text-indent:0;"}">${tabPrefix}${escapeHtml(trimmed)}</p>`;
  });
  if (!bodyHtml) {
    bodyHtml = `<p class="nd30-para" style="color:#888;">(Nội dung văn bản sẽ hiển thị tại đây khi bạn nhập liệu...)</p>`;
  }

  const noiNhanLines = noiNhanRaw
    .split(/\r?\n/)
    .map(s => s.trim())
    .filter(Boolean)
    .map(s => `<div>${escapeHtml(s)}</div>`)
    .join("");

  const footerHtml = `
    <table class="nd30-footer-table">
      <tr>
        <td class="nd30-footer-left">
          <div style="font-size:12pt;font-weight:bold;font-style:italic;margin-bottom:3px;">Nơi nhận:</div>
          ${noiNhanLines}
        </td>
        <td class="nd30-footer-right">
          <div>${chucVuKy}</div>
          <div style="height:68px;"></div>
          <div style="font-size:14pt;font-weight:bold;">${nguoiKy}</div>
        </td>
      </tr>
    </table>
  `;

  previewEl.innerHTML = `
    <table class="nd30-header-table">
      <tr>
        <td>${leftHtml}</td>
        <td>${rightHtml}</td>
      </tr>
    </table>
    ${titleBlockHtml}
    ${kinhGuiHtml}
    ${bodyHtml}
    ${footerHtml}
  `;
}

// --- BẢN NHÁP TỰ ĐỘNG & MẪU LƯU SẴN ---
function collectFormState() {
  return {
    donViMode: currentDonViMode,
    cqChuQuan: document.getElementById("cqChuQuan").value,
    cqBanHanh: document.getElementById("cqBanHanh").value,
    loaiVanBan: document.getElementById("loaiVanBan").value,
    soHieu: document.getElementById("soHieu").value,
    diaDanhNgay: document.getElementById("diaDanhNgay").value,
    trichYeu: document.getElementById("trichYeu").value,
    kinhGui: document.getElementById("kinhGui").value,
    noiDung: document.getElementById("noiDung").value,
    noiNhan: document.getElementById("noiNhan").value,
    presetChucVuIdx: document.getElementById("presetChucVu").value,
    presetNguoiKyVal: document.getElementById("presetNguoiKy").value,
    chucVuKy: document.getElementById("chucVuKy").value,
    nguoiKy: document.getElementById("nguoiKy").value,
    autoAddTab: document.getElementById("autoAddTabIndent") ? document.getElementById("autoAddTabIndent").checked : true
  };
}

function applyFormState(state) {
  if (!state) return;
  currentDonViMode = state.donViMode || "TRUONG";
  document.getElementById("btnModeTruong").classList.toggle("active", currentDonViMode === "TRUONG");
  document.getElementById("btnModeDang").classList.toggle("active", currentDonViMode === "DANG");
  document.getElementById("btnModeDoan").classList.toggle("active", currentDonViMode === "DOAN");

  document.getElementById("cqChuQuan").value = state.cqChuQuan ?? "";
  document.getElementById("cqBanHanh").value = state.cqBanHanh ?? "";
  document.getElementById("loaiVanBan").value = state.loaiVanBan || "KẾ HOẠCH";
  document.getElementById("soHieu").value = state.soHieu ?? "";
  document.getElementById("diaDanhNgay").value = state.diaDanhNgay ?? "";
  document.getElementById("trichYeu").value = state.trichYeu ?? "";
  document.getElementById("kinhGui").value = state.kinhGui ?? "";
  document.getElementById("noiDung").value = state.noiDung ?? "";
  document.getElementById("noiNhan").value = state.noiNhan ?? "";

  renderChucVuOptions(currentDonViMode, false);
  if (state.presetChucVuIdx !== undefined && state.presetChucVuIdx !== "") {
    document.getElementById("presetChucVu").value = state.presetChucVuIdx;
    const idx = parseInt(state.presetChucVuIdx, 10);
    const list = CHUC_VU_PRESETS[currentDonViMode] || CHUC_VU_PRESETS.TRUONG;
    renderNguoiKyOptions((list[idx] && list[idx].signers) || [], false);
  }
  if (state.presetNguoiKyVal) {
    const selectNK = document.getElementById("presetNguoiKy");
    const hasOpt = Array.from(selectNK.options).some(o => o.value === state.presetNguoiKyVal);
    selectNK.value = hasOpt ? state.presetNguoiKyVal : "__CUSTOM_NAME__";
  }

  document.getElementById("chucVuKy").value = state.chucVuKy ?? "";
  document.getElementById("nguoiKy").value = state.nguoiKy ?? "";
  const tabCb = document.getElementById("autoAddTabIndent");
  if (tabCb) tabCb.checked = state.autoAddTab !== undefined ? Boolean(state.autoAddTab) : true;
  updateLivePreview();
}

function scheduleAutoSaveDraft() {
  clearTimeout(draftSaveTimer);
  draftSaveTimer = setTimeout(() => {
    try {
      const payload = { updatedAt: new Date().toISOString(), data: collectFormState() };
      localStorage.setItem(STORAGE_KEYS.DRAFT, JSON.stringify(payload));
      const nowStr = new Date().toLocaleTimeString("vi-VN", { hour12: false });
      const statusEl = document.getElementById("draftStatusText");
      if (statusEl) statusEl.textContent = `💾 Đã tự động lưu nháp lúc ${nowStr}`;
    } catch (e) {}
  }, 800);
}

function restoreDraftIfExists() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.DRAFT);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.data) {
      applyFormState(parsed.data);
      const timeLabel = parsed.updatedAt
        ? new Date(parsed.updatedAt).toLocaleTimeString("vi-VN", { hour12: false })
        : "trước đó";
      const statusEl = document.getElementById("draftStatusText");
      if (statusEl) statusEl.textContent = `💾 Đã khôi phục bản nháp lưu lúc ${timeLabel}`;
      return true;
    }
  } catch (e) {}
  return false;
}

function clearDraftForm() {
  if (!confirm("Xóa bản nháp hiện tại và đưa form về mặc định?")) return;
  localStorage.removeItem(STORAGE_KEYS.DRAFT);
  setDonViPreset("TRUONG");
  document.getElementById("soHieu").value = "";
  document.getElementById("trichYeu").value = "";
  document.getElementById("kinhGui").value = "";
  document.getElementById("noiDung").value = "";
  updateLivePreview();
  const statusEl = document.getElementById("draftStatusText");
  if (statusEl) statusEl.textContent = "💾 Bản nháp tự động: Đã làm mới";
}

function getSavedTemplates() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.TEMPLATES);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

function saveTemplatesList(list) {
  localStorage.setItem(STORAGE_KEYS.TEMPLATES, JSON.stringify(list));
  renderSavedTemplatesDropdown();
}

function renderSavedTemplatesDropdown() {
  const select = document.getElementById("savedTemplatesSelect");
  if (!select) return;
  const templates = getSavedTemplates();
  select.innerHTML = `<option value="">-- Chọn mẫu đã lưu (${templates.length}) --</option>`;
  templates.forEach((tpl, idx) => {
    const opt = document.createElement("option");
    opt.value = String(idx);
    opt.textContent = tpl.name;
    select.appendChild(opt);
  });
}

function saveCurrentAsTemplate() {
  const nameInput = document.getElementById("templateNameInput");
  const name = (nameInput.value || "").trim();
  if (!name) {
    alert("Vui lòng nhập tên mẫu trước khi lưu.");
    nameInput.focus();
    return;
  }
  const templates = getSavedTemplates();
  const existingIdx = templates.findIndex(t => t.name.toLowerCase() === name.toLowerCase());
  const newTemplate = { name, savedAt: new Date().toISOString(), data: collectFormState() };

  if (existingIdx >= 0) {
    if (!confirm(`Mẫu "${name}" đã tồn tại. Ghi đè?`)) return;
    templates[existingIdx] = newTemplate;
  } else {
    templates.unshift(newTemplate);
  }
  saveTemplatesList(templates);
  nameInput.value = "";
  alert(`Đã lưu mẫu "${name}".`);
}

function loadSelectedTemplate() {
  const idx = parseInt(document.getElementById("savedTemplatesSelect").value, 10);
  if (isNaN(idx)) return alert("Vui lòng chọn một mẫu.");
  const tpl = getSavedTemplates()[idx];
  if (!tpl || !tpl.data) return;
  applyFormState(tpl.data);
  scheduleAutoSaveDraft();
}

function deleteSelectedTemplate() {
  const idx = parseInt(document.getElementById("savedTemplatesSelect").value, 10);
  if (isNaN(idx)) return alert("Vui lòng chọn mẫu cần xóa.");
  const templates = getSavedTemplates();
  const tpl = templates[idx];
  if (!tpl || !confirm(`Xóa mẫu "${tpl.name}"?`)) return;
  templates.splice(idx, 1);
  saveTemplatesList(templates);
}

function insertTabAtCursor(textareaId) {
  const ta = document.getElementById(textareaId);
  if (!ta) return;
  const start = ta.selectionStart || 0;
  const end = ta.selectionEnd || 0;
  const val = ta.value;
  ta.value = val.slice(0, start) + "\t" + val.slice(end);
  ta.focus();
  ta.selectionStart = ta.selectionEnd = start + 1;
  updateLivePreview();
  scheduleAutoSaveDraft();
}

document.addEventListener("keydown", function(e) {
  if (e.key === "Tab" && document.activeElement && document.activeElement.id === "noiDung") {
    e.preventDefault();
    insertTabAtCursor("noiDung");
  }
});

document.addEventListener("DOMContentLoaded", function() {
  renderChucVuOptions("TRUONG", true);
  renderSavedTemplatesDropdown();
  const restored = restoreDraftIfExists();
  if (!restored) updateLivePreview();

  const formEl = document.getElementById("rawForm");
  if (formEl) {
    formEl.addEventListener("input", () => {
      updateLivePreview();
      scheduleAutoSaveDraft();
    });
    formEl.addEventListener("change", () => {
      updateLivePreview();
      scheduleAutoSaveDraft();
    });
  }
});
