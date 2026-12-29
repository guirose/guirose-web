const OLA =
  "M0 40C120 14 240 14 360 34S600 56 720 36 960 14 1080 34 1320 56 1440 40S1680 14 1800 34 2040 56 2160 36 2400 14 2520 34 2760 56 2880 40V100H0Z";

export default function Olas({ className }: { className: string }) {
  return (
    <div aria-hidden="true" className={`olas-borde ${className}`}>
      {[1, 2, 3].map((n) => (
        <svg key={n} viewBox="0 0 2880 100" preserveAspectRatio="none">
          <path d={OLA} />
        </svg>
      ))}
    </div>
  );
}