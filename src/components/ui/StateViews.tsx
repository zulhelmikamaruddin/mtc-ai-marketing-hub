import React from 'react';

export function LoadingSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="stack-md" aria-busy="true" aria-label="Memuatkan data">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="card stack-sm" style={{ opacity: 0.7 }}>
          <div
            style={{
              height: 14,
              width: '45%',
              borderRadius: 6,
              background: 'rgba(255,255,255,0.1)',
            }}
          />
          <div
            style={{
              height: 10,
              width: '80%',
              borderRadius: 6,
              background: 'rgba(255,255,255,0.06)',
            }}
          />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  icon = '📭',
  title,
  description,
  actionLabel,
  onAction,
}: {
  icon?: string;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="card" style={{ textAlign: 'center', padding: '28px 16px' }}>
      <div style={{ fontSize: 26 }}>{icon}</div>
      <div style={{ fontSize: 13, fontWeight: 800, marginTop: 6 }}>{title}</div>
      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>{description}</div>
      {actionLabel && onAction && (
        <button
          type="button"
          className="btn-ghost"
          style={{ marginTop: 12 }}
          onClick={onAction}
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function ErrorState({
  title = 'Ralat Memuatkan Data',
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      className="card stack-sm"
      style={{
        background: 'rgba(255,66,108,0.12)',
        borderColor: 'rgba(255,66,108,0.4)',
      }}
      role="alert"
    >
      <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--danger-soft)' }}>⚠️ {title}</div>
      <div style={{ fontSize: 11, color: '#FECDD3' }}>{message}</div>
      {onRetry && (
        <button type="button" className="btn-ghost" onClick={onRetry}>
          ↻ Cuba Semula
        </button>
      )}
    </div>
  );
}
