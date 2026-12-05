const DON_VI_DEFAULTS = {
  TRUONG: {
    cqChuQuan: "SỞ GIÁO DỤC VÀ ĐÀO TẠO HẢI PHÒNG",
    cqBanHanh: "TRƯỜNG TRUNG HỌC PHỔ THÔNG PHẠM NGŨ LÃO",
    noiNhanMacDinh: "- Như trên;\n- Ban Giám hiệu (để b/c);\n- Các tổ chuyên môn (để t/h);\n- Lưu: VT."
  },
  DANG: {
    cqChuQuan: "SỞ GIÁO DỤC VÀ ĐÀO TẠO HẢI PHÒNG",
    cqBanHanh: "TRƯỜNG TRUNG HỌC PHỔ THÔNG PHẠM NGŨ LÃO",
    noiNhanMacDinh: "- Đảng ủy / Chi bộ (để b/c);\n- Ban Giám hiệu;\n- Các đảng viên;\n- Lưu: VP."
  },
  DOAN: {
    cqChuQuan: "ĐOÀN PHƯỜNG BẠCH ĐẰNG",
    cqBanHanh: "BAN CHẤP HÀNH ĐOÀN TRƯỜNG TRUNG HỌC PHỔ THÔNG PHẠM NGŨ LÃO",
    noiNhanMacDinh: "- Đoàn phường Bạch Đằng (để b/c);\n- Cấp ủy, BGH nhà trường (để b/c);\n- Các Chi đoàn trực thuộc (để t/h);\n- Lưu: BCH Đoàn."
  }
};

const CHUC_VU_PRESETS = {
  TRUONG: [
    {
      label: "HIỆU TRƯỞNG",
      value: "HIỆU TRƯỞNG",
      signers: ["Hiệu trưởng THPT Phạm Ngũ Lão"]
    },
    {
      label: "KT. HIỆU TRƯỞNG / PHÓ HIỆU TRƯỞNG",
      value: "KT. HIỆU TRƯỞNG\nPHÓ HIỆU TRƯỞNG",
      signers: ["Phó Hiệu trưởng (Chuyên môn)", "Phó Hiệu trưởng (Cơ sở vật chất)"]
    },
    {
      label: "TL. HIỆU TRƯỞNG",
      value: "TL. HIỆU TRƯỞNG\nCHÁNH VĂN PHÒNG",
      signers: ["Chánh Văn phòng"]
    },
    {
      label: "-- Tự nhập chức vụ khác --",
      value: "__CUSTOM__",
      signers: []
    }
  ],
  DANG: [
    {
      label: "BÍ THƯ",
      value: "BÍ THƯ",
      signers: ["Bí thư Chi bộ / Đảng ủy"]
    },
    {
      label: "PHÓ BÍ THƯ",
      value: "PHÓ BÍ THƯ",
      signers: ["Phó Bí thư Chi bộ / Đảng ủy"]
    },
    {
      label: "T/M ĐẢNG ỦY / CHI ỦY — BÍ THƯ",
      value: "T/M ĐẢNG ỦY\nBÍ THƯ",
      signers: ["Bí thư Chi bộ / Đảng ủy"]
    },
    {
      label: "-- Tự nhập chức vụ khác --",
      value: "__CUSTOM__",
      signers: []
    }
  ],
  DOAN: [
    {
      label: "T/M BAN CHẤP HÀNH — BÍ THƯ",
      value: "T/M BAN CHẤP HÀNH\nBÍ THƯ",
      signers: ["Đoàn Thanh Tùng"]
    },
    {
      label: "T/M BAN CHẤP HÀNH — PHÓ BÍ THƯ",
      value: "T/M BAN CHẤP HÀNH\nPHÓ BÍ THƯ",
      signers: ["Phó Bí thư Đoàn trường"]
    },
    {
      label: "T/M BAN THƯỜNG VỤ — BÍ THƯ",
      value: "T/M BAN THƯỜNG VỤ\nBÍ THƯ",
      signers: ["Đoàn Thanh Tùng"]
    },
    {
      label: "T/M BAN THƯỜNG VỤ — PHÓ BÍ THƯ",
      value: "T/M BAN THƯỜNG VỤ\nPHÓ BÍ THƯ",
      signers: ["Phó Bí thư Đoàn trường"]
    },
    {
      label: "BÍ THƯ ĐOÀN TRƯỜNG",
      value: "BÍ THƯ",
      signers: ["Đoàn Thanh Tùng"]
    },
    {
      label: "-- Tự nhập chức vụ khác --",
      value: "__CUSTOM__",
      signers: []
    }
  ]
};