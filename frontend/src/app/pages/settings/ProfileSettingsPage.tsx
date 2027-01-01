import { useState, useEffect } from "react";
import { useNavigate } from "react-router";
import { ArrowLeft, Camera, Save } from "lucide-react";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../components/ui/select";
import { toast } from "sonner";
import { apiClient } from "../../../lib/api-client";
import type { UserResponse } from "../../../lib/api-types";

export function ProfileSettingsPage() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    skinType: "",
    age: "",
    phone: "",
  });
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    apiClient.get<UserResponse>("/users/me")
      .then((r) => {
        const u = r.data;
        setFormData({
          name: u.full_name ?? "",
          email: u.email ?? "",
          skinType: u.skin_type ?? "",
          age: u.age != null ? String(u.age) : "",
          phone: u.phone ?? "",
        });
      })
      .catch(() => toast.error("Không thể tải thông tin người dùng"));
  }, []);

  const handleSave = async () => {
    setIsLoading(true);
    try {
      await apiClient.patch("/users/me", {
        full_name: formData.name,
        email: formData.email,
        skin_type: formData.skinType,
        age: formData.age ? Number.parseInt(formData.age, 10) : null,
        phone: formData.phone,
      });
      toast.success("Đã cập nhật hồ sơ!");
    } catch (e: any) {
      toast.error(e.response?.data?.detail ?? "Lỗi cập nhật hồ sơ");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen" style={{ background: "#FFF4F2" }}>
      <div className="sticky top-0 z-10 px-5 pt-12 pb-4 flex items-center justify-between" style={{ background: "rgba(255,244,242,0.96)", backdropFilter: "blur(20px)", borderBottom: "1px solid rgba(0,0,0,0.06)" }}>
        <button onClick={() => navigate("/settings")} aria-label="Quay lại">
          <div className="w-9 h-9 rounded-full flex items-center justify-center" style={{ background: "#F1D1D3" }}>
            <ArrowLeft className="w-4 h-4" style={{ color: "#000" }} />
          </div>
        </button>
        <h1 className="font-bold" style={{ color: "#000000" }}>Thông tin cá nhân</h1>
        <div className="w-9" />
      </div>

      <div className="px-5 py-5 pb-12 space-y-4" style={{ maxWidth: "600px", margin: "0 auto" }}>
        {/* Avatar */}
        <div className="rounded-2xl p-5 flex items-center gap-4" style={{ background: "#FFFFFF", boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}>
          <div className="relative flex-shrink-0">
            <div className="w-20 h-20 rounded-2xl flex items-center justify-center text-2xl font-bold" style={{ background: "linear-gradient(135deg, #FF9494, #F1D1D3)" }}>
              {formData.name.split(" ").map((n) => n[0]).join("").slice(0, 3)}
            </div>
            <button className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full flex items-center justify-center shadow-md" style={{ background: "#FF9494" }}>
              <Camera className="w-3.5 h-3.5" style={{ color: "#000" }} />
            </button>
          </div>
          <div>
            <p className="font-bold" style={{ color: "#000" }}>{formData.name}</p>
            <button className="text-xs font-semibold mt-1" style={{ color: "#FF9494" }}>Đổi ảnh đại diện</button>
          </div>
        </div>


        {/* Form */}
        <div className="rounded-2xl p-5 space-y-4" style={{ background: "#FFFFFF", boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}>
          <h3 className="font-semibold" style={{ color: "#000" }}>Thông tin cá nhân</h3>
          {[
            { id: "name", label: "Họ và tên", type: "text", val: formData.name, key: "name" },
            { id: "email", label: "Email", type: "email", val: formData.email, key: "email" },
            { id: "phone", label: "Số điện thoại", type: "tel", val: formData.phone, key: "phone" },
            { id: "age", label: "Tuổi", type: "number", val: formData.age, key: "age" },
          ].map((field) => (
            <div key={field.id}>
              <Label htmlFor={field.id} className="text-sm font-medium mb-1.5 block" style={{ color: "rgba(0,0,0,0.65)" }}>{field.label}</Label>
              <Input
                id={field.id}
                type={field.type}
                value={field.val}
                onChange={(e) => setFormData({ ...formData, [field.key]: e.target.value })}
                className="rounded-xl"
                style={{ borderColor: "rgba(0,0,0,0.10)", background: "#FFF4F2" }}
              />
            </div>
          ))}
        </div>

        <div className="rounded-2xl p-5 space-y-3" style={{ background: "#FFFFFF", boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}>
          <h3 className="font-semibold" style={{ color: "#000" }}>Hồ sơ da</h3>
          <Label className="text-sm font-medium mb-1 block" style={{ color: "rgba(0,0,0,0.65)" }}>Loại da</Label>
          <Select value={formData.skinType} onValueChange={(v) => setFormData({ ...formData, skinType: v })}>
            <SelectTrigger className="rounded-xl" style={{ borderColor: "rgba(0,0,0,0.10)", background: "#FFF4F2" }}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Oily">Da dầu</SelectItem>
              <SelectItem value="Dry">Da khô</SelectItem>
              <SelectItem value="Combination">Da hỗn hợp</SelectItem>
              <SelectItem value="Normal">Da thường</SelectItem>
              <SelectItem value="Sensitive">Da nhạy cảm</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <button
          onClick={handleSave}
          disabled={isLoading}
          className="w-full py-3.5 rounded-2xl font-bold flex items-center justify-center gap-2 transition-all active:scale-95 disabled:opacity-60"
          style={{ background: "#000000", color: "#FFFFFF" }}
        >
          <Save className="w-4 h-4" />
          {isLoading ? "Đang lưu..." : "Lưu thay đổi"}
        </button>
      </div>
    </div>
  );
}