import './LoadingSkeleton.css';
export type LoadingLayout = 'list' | 'products' | 'profile' | 'comparison';
function Row() {
  return <div className="skeleton-card"><span className="skeleton-block skeleton-icon"/><div className="skeleton-copy"><span className="skeleton-block skeleton-line"/><span className="skeleton-block skeleton-line short"/><span className="skeleton-block skeleton-price"/></div></div>;
}
export function StoreListSkeleton({ label = 'Comparing nearby shops…', count = 3 }: { label?: string; count?: number }) {
  return <div className="loading-skeleton skeleton-store-list" role="status" aria-live="polite" aria-busy="true"><span className="skeleton-status">{label}</span><div aria-hidden="true">{Array.from({length: count}, (_, i) => <Row key={i}/>)}</div></div>;
}
export function LoadingSkeleton({ label, layout = 'list' }: { label: string; layout?: LoadingLayout }) {
  return <div className={`loading-skeleton skeleton-${layout}`} role="status" aria-live="polite" aria-busy="true">
    <span className="skeleton-status">{label}</span>
    <div aria-hidden="true">
      <div className="skeleton-heading"><span className="skeleton-block skeleton-title"/><span className="skeleton-block skeleton-line short"/></div>
      {layout === 'profile' ? <>
        <div className="skeleton-profile-hero"><div className="skeleton-block skeleton-avatar"/><div className="skeleton-copy"><span className="skeleton-block skeleton-title"/><span className="skeleton-block skeleton-line"/><span className="skeleton-block skeleton-line short"/></div></div>
        <div className="skeleton-metrics">{[0,1,2,3].map(i => <div key={i} className="skeleton-card"><span className="skeleton-block skeleton-price"/></div>)}</div>
        <div className="skeleton-charts"><span className="skeleton-block"/><span className="skeleton-block"/></div>
      </> : layout === 'comparison' ? <div className="skeleton-comparison-grid"><div>{[0,1,2].map(i => <Row key={i}/>)}</div><div className="skeleton-block skeleton-map"/></div>
        : [0,1,2].map(i => <Row key={i}/>)}
    </div>
  </div>;
}
