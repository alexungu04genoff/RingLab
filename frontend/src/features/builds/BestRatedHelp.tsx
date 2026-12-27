export function BestRatedHelp({ className = "score-help" }: { className?: string }) {
  return (
    <span className={className} tabIndex={0} aria-label="How Best rated works">
      <span aria-hidden="true">i</span>
      <span role="tooltip">Best rated uses Wilson vote confidence. Exact ties favor newer patches, then fewer downvotes at zero confidence, then newer submissions.</span>
    </span>
  );
}
