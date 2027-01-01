interface MetricBadgeProps {
  label: string;
  value: number;
  color?: string;
}

export function MetricBadge({ label, value, color = "#3e5d89" }: MetricBadgeProps) {
  const getStatusColor = (val: number) => {
    if (label === "Acne" || label === "Redness" || label === "Oiliness") {
      // Lower is better
      if (val <= 20) return "bg-green-100 text-green-700 border-green-200";
      if (val <= 40) return "bg-yellow-100 text-yellow-700 border-yellow-200";
      return "bg-red-100 text-red-700 border-red-200";
    } else {
      // Higher is better (Texture)
      if (val >= 60) return "bg-green-100 text-green-700 border-green-200";
      if (val >= 40) return "bg-yellow-100 text-yellow-700 border-yellow-200";
      return "bg-red-100 text-red-700 border-red-200";
    }
  };

  return (
    <div className={`px-3 py-2 rounded-lg border ${getStatusColor(value)}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium">{label}</span>
        <span className="text-sm font-bold">{value}%</span>
      </div>
    </div>
  );
}
