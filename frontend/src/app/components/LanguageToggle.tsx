import { Languages, Check } from "lucide-react";
import { Button } from "./ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { useLanguage } from "../contexts/LanguageContext";

export function LanguageToggle() {
  const { language, setLanguage } = useLanguage();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="rounded-full">
          <Languages className="w-5 h-5 text-gray-600" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40">
        <DropdownMenuItem
          onClick={() => setLanguage("en")}
          className={`cursor-pointer ${language === "en" ? "bg-blue-50" : ""}`}
        >
          <div className="flex items-center justify-between w-full">
            <span>English</span>
            {language === "en" && <Check className="w-4 h-4 text-[#3e5d89]" />}
          </div>
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => setLanguage("vi")}
          className={`cursor-pointer ${language === "vi" ? "bg-blue-50" : ""}`}
        >
          <div className="flex items-center justify-between w-full">
            <span>Tiếng Việt</span>
            {language === "vi" && <Check className="w-4 h-4 text-[#3e5d89]" />}
          </div>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
