export default function LiveIndicator({ label }: { label: string }) {
  return (
    <span role="img" aria-label={label} className="relative inline-flex h-2.5 w-2.5 shrink-0 align-middle">
      <span aria-hidden="true" className="absolute inline-flex h-full w-full rounded-full bg-red-500 opacity-75 motion-safe:animate-ping" />
      <span aria-hidden="true" className="relative inline-flex h-2.5 w-2.5 rounded-full bg-red-600" />
    </span>
  );
}
