import { createContext, useContext, useState, ReactNode, useEffect } from "react";

type Language = "en" | "vi";

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

const translations = {
  en: {
    // Navigation
    "nav.home": "Home",
    "nav.capture": "Daily Check",
    "nav.history": "History",
    "nav.analysis": "Analysis",
    "nav.chat": "Chat",
    "nav.settings": "Settings",
    "nav.products": "Products",
    
    // Common
    "common.save": "Save",
    "common.cancel": "Cancel",
    "common.delete": "Delete",
    "common.edit": "Edit",
    "common.continue": "Continue",
    "common.back": "Back",
    "common.loading": "Loading...",
    "common.success": "Success",
    "common.error": "Error",
    "common.welcome": "Welcome",
    
    // Auth
    "auth.login": "Sign In",
    "auth.signup": "Sign Up",
    "auth.logout": "Log Out",
    "auth.email": "Email",
    "auth.password": "Password",
    "auth.forgotPassword": "Forgot Password?",
    "auth.rememberMe": "Remember me",
    
    // Home
    "home.greeting": "Hello",
    "home.skinScore": "Skin Health Score",
    "home.dailyCheck": "Daily Check",
    "home.todayCompleted": "Today's photo captured!",
    "home.takePhoto": "Take Today's Photo",
    "home.routine": "Your Routine",
    "home.morning": "Morning",
    "home.evening": "Evening",
    
    // Settings
    "settings.profile": "Profile Information",
    "settings.password": "Change Password",
    "settings.privacy": "Privacy Settings",
    "settings.notifications": "Notifications",
    "settings.language": "Language",
    "settings.theme": "Theme",
    "settings.lightMode": "Light Mode",
    "settings.darkMode": "Dark Mode",
    
    // Photo Quality
    "photo.qualityCheck": "Photo Quality Check",
    "photo.guidelines": "Photo Guidelines",
    "photo.goodLighting": "Good Lighting",
    "photo.faceCentered": "Face Centered",
    "photo.noMakeup": "No Makeup",
    "photo.noFilters": "No Filters",
    "photo.retake": "Retake Photo",
    "photo.approve": "Accept & Continue",
    
    // Analysis
    "analysis.overallScore": "Overall Score",
    "analysis.acne": "Acne",
    "analysis.texture": "Texture",
    "analysis.oiliness": "Oiliness",
    "analysis.redness": "Redness",
    "analysis.progress": "Progress",
    "analysis.routine": "Routine",
    "analysis.compare": "Compare",
    
    // Products
    "products.scan": "Scan Product",
    "products.library": "My Products",
    "products.ingredients": "Ingredients",
    "products.conflicts": "Conflicts",
    "products.scanLabel": "Scan Ingredient Label",
    "products.addManually": "Add Manually",
  },
  vi: {
    // Navigation
    "nav.home": "Trang Chủ",
    "nav.capture": "Chụp Hằng Ngày",
    "nav.history": "Lịch Sử",
    "nav.analysis": "Phân Tích",
    "nav.chat": "Trò Chuyện",
    "nav.settings": "Cài Đặt",
    "nav.products": "Sản Phẩm",
    
    // Common
    "common.save": "Lưu",
    "common.cancel": "Hủy",
    "common.delete": "Xóa",
    "common.edit": "Chỉnh Sửa",
    "common.continue": "Tiếp Tục",
    "common.back": "Quay Lại",
    "common.loading": "Đang tải...",
    "common.success": "Thành công",
    "common.error": "Lỗi",
    "common.welcome": "Chào mừng",
    
    // Auth
    "auth.login": "Đăng Nhập",
    "auth.signup": "Đăng Ký",
    "auth.logout": "Đăng Xuất",
    "auth.email": "Email",
    "auth.password": "Mật khẩu",
    "auth.forgotPassword": "Quên mật khẩu?",
    "auth.rememberMe": "Ghi nhớ đăng nhập",
    
    // Home
    "home.greeting": "Xin chào",
    "home.skinScore": "Điểm Sức Khỏe Da",
    "home.dailyCheck": "Kiểm Tra Hằng Ngày",
    "home.todayCompleted": "Đã chụp ảnh hôm nay!",
    "home.takePhoto": "Chụp Ảnh Hôm Nay",
    "home.routine": "Quy Trình Của Bạn",
    "home.morning": "Buổi Sáng",
    "home.evening": "Buổi Tối",
    
    // Settings
    "settings.profile": "Thông Tin Cá Nhân",
    "settings.password": "Đổi Mật Khẩu",
    "settings.privacy": "Cài Đặt Riêng Tư",
    "settings.notifications": "Thông Báo",
    "settings.language": "Ngôn Ngữ",
    "settings.theme": "Giao Diện",
    "settings.lightMode": "Sáng",
    "settings.darkMode": "Tối",
    
    // Photo Quality
    "photo.qualityCheck": "Kiểm Tra Chất Lượng Ảnh",
    "photo.guidelines": "Hướng Dẫn Chụp Ảnh",
    "photo.goodLighting": "Ánh Sáng Tốt",
    "photo.faceCentered": "Mặt Ở Giữa",
    "photo.noMakeup": "Không Trang Điểm",
    "photo.noFilters": "Không Dùng Filter",
    "photo.retake": "Chụp Lại",
    "photo.approve": "Chấp Nhận",
    
    // Analysis
    "analysis.overallScore": "Điểm Tổng Thể",
    "analysis.acne": "Mụn",
    "analysis.texture": "Kết Cấu",
    "analysis.oiliness": "Dầu",
    "analysis.redness": "Đỏ",
    "analysis.progress": "Tiến Trình",
    "analysis.routine": "Quy Trình",
    "analysis.compare": "So Sánh",
    
    // Products
    "products.scan": "Quét Sản Phẩm",
    "products.library": "Sản Phẩm Của Tôi",
    "products.ingredients": "Thành Phần",
    "products.conflicts": "Xung Đột",
    "products.scanLabel": "Quét Nhãn Thành Phần",
    "products.addManually": "Thêm Thủ Công",
  },
};

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(() => {
    const saved = localStorage.getItem("language");
    return (saved as Language) || "en";
  });

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    localStorage.setItem("language", lang);
  };

  const t = (key: string): string => {
    return translations[language][key as keyof typeof translations.en] || key;
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error("useLanguage must be used within LanguageProvider");
  }
  return context;
}
