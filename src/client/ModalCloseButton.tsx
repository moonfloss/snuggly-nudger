export interface ModalCloseButtonProps {
  onClick: () => void;
  ariaLabel?: string;
}

export function ModalCloseButton({ onClick, ariaLabel = 'Close dialog' }: ModalCloseButtonProps) {
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      onClick={onClick}
      style={{
        background: 'none',
        border: '1px solid #2a2a40',
        color: '#666',
        borderRadius: 4,
        cursor: 'pointer',
        fontSize: 14,
        lineHeight: 1,
        padding: '2px 8px',
        fontFamily: 'monospace',
      }}
    >
      ✕
    </button>
  );
}
