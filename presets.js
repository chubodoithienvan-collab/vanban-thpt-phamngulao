const DON_VI_DEFAULTS = {
  TRUONG: {
    cqChuQuan: "SỞ GIÁO DỤC VÀ ĐÀO TẠO HẢI PHÒNG",
    cqBanHanh: "TRƯỜNG THPT PHẠM NGŨ LÃO",
    noiNhan: "- Như trên;\n- Ban Giám hiệu (để b/c);\n- Các tổ chuyên môn, văn phòng (để t/h);\n- Lưu: VT.",
    defaultChucVu: "HIỆU TRƯỞNG",
    defaultNguoiKy: ""
  },
  DANG: {
    cqChuQuan: "ĐẢNG ỦY PHƯỜNG BẠCH ĐẰNG",
    cqBanHanh: "ĐẢNG ỦY TRƯỜNG THPT PHẠM NGŨ LÃO",
    noiNhan: "- Thường trực Đảng ủy phường (để b/c);\n- Các chi bộ trực thuộc (để t/h);\n- Lưu: VPĐU.",
    defaultChucVu: "BÍ THƯ ĐẢNG ỦY",
    defaultNguoiKy: ""
  },
  DOAN: {
    cqChuQuan: "ĐOÀN TNCS HỒ CHÍ MINH PHƯỜNG BẠCH ĐẰNG",
    cqBanHanh: "ĐOÀN TRƯỜNG THPT PHẠM NGŨ LÃO",
    noiNhan: "- Ban Thường vụ Đoàn phường (để b/c);\n- Chi ủy, Ban Giám hiệu (để b/c);\n- Các chi đoàn học sinh (để t/h);\n- Lưu: VPĐ.",
    defaultChucVu: "TM. BAN CHẤP HÀNH\nBÍ THƯ",
    defaultNguoiKy: "Đoàn Thanh Tùng"
  }
};

const CHUC_VU_PRESETS = [
  { value: "HIỆU TRƯỞNG", label: "HIỆU TRƯỞNG" },
  { value: "KT. HIỆU TRƯỞNG\nPHÓ HIỆU TRƯỞNG", label: "KT. HIỆU TRƯỞNG / PHÓ HIỆU TRƯỞNG" },
  { value: "TL. HIỆU TRƯỞNG\nTRƯỞNG BAN / TỔ TRƯỞNG", label: "TL. HIỆU TRƯỞNG / TRƯỞNG BAN - TỔ TRƯỞNG" },
  { value: "BÍ THƯ ĐẢNG ỦY", label: "BÍ THƯ ĐẢNG ỦY" },
  { value: "PHÓ BÍ THƯ ĐẢNG ỦY", label: "PHÓ BÍ THƯ ĐẢNG ỦY" },
  { value: "TM. BAN CHẤP HÀNH\nBÍ THƯ", label: "TM. BAN CHẤP HÀNH / BÍ THƯ ĐOÀN TRƯỜNG" },
  { value: "TM. BAN CHẤP HÀNH\nPHÓ BÍ THƯ", label: "TM. BAN CHẤP HÀNH / PHÓ BÍ THƯ ĐOÀN TRƯỜNG" },
  { value: "TRƯỞNG BAN TỔ CHỨC", label: "TRƯỞNG BAN TỔ CHỨC" }
];

const NGUOI_KY_PRESETS = [
  { value: "Đoàn Thanh Tùng", label: "Đoàn Thanh Tùng" },
  { value: "Nguyễn Văn A", label: "Nguyễn Văn A" },
  { value: "Trần Thị B", label: "Trần Thị B" },
  { value: "Lê Văn C", label: "Lê Văn C" }
];
