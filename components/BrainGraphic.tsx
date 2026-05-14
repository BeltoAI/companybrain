"use client";

const NODES = [
  { id: "belto", label: "Belto", x: 200, y: 200, r: 28, center: true },
  { id: "docs", label: "Docs", x: 70, y: 90, r: 14 },
  { id: "hubspot", label: "HubSpot", x: 330, y: 80, r: 14 },
  { id: "slack", label: "Slack", x: 340, y: 320, r: 14 },
  { id: "team", label: "Team", x: 60, y: 320, r: 10 },
  { id: "ai", label: "AI", x: 200, y: 40, r: 10 },
];

const LINKS: [string, string][] = [
  ["belto", "docs"],
  ["belto", "hubspot"],
  ["belto", "slack"],
  ["belto", "team"],
  ["belto", "ai"],
  ["docs", "hubspot"],
  ["hubspot", "slack"],
];

function nodeById(id: string) {
  return NODES.find((n) => n.id === id)!;
}

export default function BrainGraphic({ className = "" }: { className?: string }) {
  return (
    <div className={`relative w-full h-full ${className}`}>
      <svg viewBox="0 0 400 400" className="w-full h-full">
        <defs>
          <radialGradient id="bgGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#1647ff" stopOpacity="0.10" />
            <stop offset="60%" stopColor="#1647ff" stopOpacity="0" />
          </radialGradient>
          <filter id="soft" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="1.2" />
          </filter>
        </defs>

        <circle cx="200" cy="200" r="180" fill="url(#bgGlow)" />

        {/* Links */}
        {LINKS.map(([a, b], i) => {
          const A = nodeById(a);
          const B = nodeById(b);
          return (
            <line
              key={i}
              x1={A.x}
              y1={A.y}
              x2={B.x}
              y2={B.y}
              stroke="#101010"
              strokeOpacity="0.15"
              strokeWidth="1"
              strokeDasharray="4 6"
              className="animate-dash"
            />
          );
        })}

        {/* Pulse rings around center */}
        <circle cx="200" cy="200" r="50" fill="none" stroke="#1647ff" strokeOpacity="0.25" className="animate-pulse2" />
        <circle cx="200" cy="200" r="70" fill="none" stroke="#1647ff" strokeOpacity="0.12" className="animate-pulse2" style={{ animationDelay: "0.6s" }} />

        {/* Nodes */}
        {NODES.map((n) => (
          <g key={n.id}>
            <circle
              cx={n.x}
              cy={n.y}
              r={n.r}
              fill={n.center ? "#1647ff" : "#ffffff"}
              stroke={n.center ? "#1647ff" : "#101010"}
              strokeOpacity={n.center ? 1 : 0.15}
              strokeWidth="1"
              filter={n.center ? "url(#soft)" : undefined}
            />
            {n.center && (
              <circle cx={n.x} cy={n.y} r={n.r - 8} fill="#c9ff35" />
            )}
            <text
              x={n.x}
              y={n.y + n.r + 14}
              textAnchor="middle"
              fontSize="10"
              fill="#101010"
              fillOpacity="0.7"
              fontFamily="ui-sans-serif, system-ui"
            >
              {n.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}
