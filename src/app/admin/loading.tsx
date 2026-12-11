export default function AdminLoading() {
  return (
    <div className="space-y-5" aria-label="Chargement">
      <div className="bg-muted h-9 w-64 animate-pulse rounded-lg" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <div
            key={index}
            className="bg-muted h-36 animate-pulse rounded-2xl"
          />
        ))}
      </div>
    </div>
  );
}
