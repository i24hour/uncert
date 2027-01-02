const colors = ["#cc391d", "#166657", "#464493", "#97406c", "#945019", "#265b84"];

// A stable, mirrored pattern made from the wallet's public referral code.
export function Avatar({ code }: { code: string }) {
  const color = colors[parseInt(code.slice(0, 2), 16) % colors.length];
  const bits = parseInt(code.slice(2, 6), 16);
  return (
    <svg className="avatar" viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="16" fill={color} />
      {Array.from({ length: 25 }, (_, i) => {
        const x = i % 5;
        const y = Math.floor(i / 5);
        const bit = y * 3 + Math.min(x, 4 - x);
        if (!(bits & (1 << bit)) && i !== 12) return null;
        return <circle key={i} cx={12 + 10*x} cy={12 + 10*y} r="4" fill="#faf8f1" />;
      })}
    </svg>
  );
}
