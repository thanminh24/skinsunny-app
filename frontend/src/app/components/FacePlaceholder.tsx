import { ScanFace } from "lucide-react";

/** Stands where a face photo would be, without showing a person. */
export function FacePlaceholder() {
  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 flex items-center justify-center bg-[#FFE8E8]"
    >
      <ScanFace className="h-1/2 w-1/2 text-[#FF9494]" strokeWidth={1} />
    </div>
  );
}
