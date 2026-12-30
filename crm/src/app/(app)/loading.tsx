export default function Loading() {
  return (
    <div role="status" className="animate-pulse space-y-4">
      <span className="sr-only">Se încarcă…</span>
      <div className="h-8 w-48 rounded-md bg-secondary" />
      <div className="h-24 rounded-lg bg-secondary" />
      <div className="h-80 rounded-lg bg-secondary" />
    </div>
  );
}
