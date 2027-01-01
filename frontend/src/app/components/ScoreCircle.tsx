interface ScoreCircleProps {
  score: number;
  size?: "sm" | "md" | "lg";
}

export function ScoreCircle({ score, size = "md" }: ScoreCircleProps) {
  // Unified coral system - no rainbow colors
  const colors = {
    stroke: "#FF9494",
    track: "#F1D1D3",
    text: "#000000"
  };

  const config = {
    sm: { size: 80, strokeWidth: 3, fontSize: "text-xl", radius: 34 },
    md: { size: 100, strokeWidth: 3, fontSize: "text-3xl", radius: 42 },
    lg: { size: 140, strokeWidth: 3, fontSize: "text-5xl", radius: 60 },
  }[size];

  const circumference = 2 * Math.PI * config.radius;
  const offset = circumference - (score / 100) * circumference;

  return (
    <div className="relative inline-flex items-center justify-center">
      <svg width={config.size} height={config.size} className="transform -rotate-90">
        {/* Background circle - blush pink track */}
        <circle
          cx={config.size / 2}
          cy={config.size / 2}
          r={config.radius}
          fill="none"
          stroke={colors.track}
          strokeWidth={config.strokeWidth}
        />
        {/* Progress circle - coral */}
        <circle
          cx={config.size / 2}
          cy={config.size / 2}
          r={config.radius}
          fill="none"
          stroke={colors.stroke}
          strokeWidth={config.strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-all duration-1000 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <span 
          className={`${config.fontSize} font-bold`}
          style={{ 
            color: colors.text,
            fontFeatureSettings: "'tnum' on, 'lnum' on"
          }}
        >
          {score}
        </span>
      </div>
    </div>
  );
}
