export function PageLoading() {
  return (
    <div className="page-loading" role="status">
      <svg width="44" height="44" viewBox="0 0 24 24" aria-hidden="true">
        <rect width="20" height="20" x="2" y="2" rx="5" fill="currentColor" />
        {[7, 12, 17].map(n => <circle key={n} cx={n} cy={n} r="1.8" fill="white" />)}
      </svg>
      Loading…
    </div>
  );
}
