import { Link } from "react-router";
import { Home } from "lucide-react";
import { Button } from "../components/ui/button";

export function NotFoundPage() {
  return (
    <div className="min-h-screen flex items-center justify-center px-6" style={{ background: "#FFF4F2" }}>
      <div className="text-center space-y-6">
        <h1 className="text-6xl font-bold text-gray-900">404</h1>
        <div className="space-y-2">
          <h2 className="text-2xl font-semibold text-gray-900">Không tìm thấy trang</h2>
          <p className="text-gray-600">
            Oops! Trang bạn đang tìm không tồn tại.
          </p>
        </div>
        <Link to="/home">
          <Button style={{ background: "#FF9494", color: "#000000" }}>
            <Home className="w-4 h-4 mr-2" />
            Về trang chủ
          </Button>
        </Link>
      </div>
    </div>
  );
}