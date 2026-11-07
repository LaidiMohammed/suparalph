interface StampProps {
  text: string;
  tone?: "critical" | "pass" | "accent";
  className?: string;
  animate?: boolean;
}

const TONES = {
  critical: "text-critical",
  pass: "text-pass",
  accent: "text-accent",
};

export default function Stamp({ text, tone = "accent", className = "", animate = true }: StampProps) {
  return (
    <span
      aria-hidden="true"
      className={`stamp font-mono text-sm sm:text-base ${TONES[tone]} ${animate ? "animate-stampIn" : ""} ${className}`}
    >
      {text}
    </span>
  );
}
