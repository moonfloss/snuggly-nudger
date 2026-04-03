export interface UpdateAvailableToastProps {
  deployedVersion: string;
  onRefresh: () => void;
  onDismiss: () => void;
}

export function UpdateAvailableToast({
  deployedVersion,
  onRefresh,
  onDismiss,
}: UpdateAvailableToastProps) {
  return (
    <div
      role="alert"
      aria-live="polite"
      style={{
        position: 'fixed',
        top: 12,
        left: '50%',
        transform: 'translateX(-50%)',
        background: 'rgba(10,12,24,0.96)',
        border: '1px solid #2a4a6a',
        borderRadius: 8,
        padding: '10px 16px',
        boxShadow: '0 0 20px rgba(0,180,255,0.2)',
        maxWidth: '90vw',
        zIndex: 300,
        display: 'flex',
        alignItems: 'center',
        gap: 12,
      }}
    >
      <span style={{ fontSize: 18 }}>🔄</span>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 12, color: '#8cf', fontWeight: 'bold' }}>Update available</div>
        <div style={{ fontSize: 11, color: '#6a8' }}>
          v{deployedVersion} is deployed. Refresh to get the latest.
        </div>
      </div>
      <button
        type="button"
        onClick={onRefresh}
        style={{
          background: '#0d2236',
          border: '1px solid #2a4a6a',
          borderRadius: 4,
          color: '#8cf',
          fontSize: 11,
          padding: '6px 8px',
          cursor: 'pointer',
          fontFamily: 'inherit',
        }}
      >
        Refresh
      </button>
      <button
        type="button"
        aria-label="Dismiss update notification"
        onClick={onDismiss}
        style={{
          background: 'transparent',
          border: '1px solid #2a4a6a',
          borderRadius: 4,
          color: '#8cf',
          fontSize: 11,
          width: 24,
          height: 24,
          cursor: 'pointer',
          fontFamily: 'inherit',
          lineHeight: 1,
        }}
      >
        ×
      </button>
    </div>
  );
}
