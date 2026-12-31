import './ui.css'

export function IconButton({
  label,
  variant = 'ghost',
  size = 'md',
  className = '',
  type = 'button',
  children,
  ...rest
}) {
  return (
    <button
      type={type}
      aria-label={label}
      className={`mp-icon-btn mp-icon-btn--${variant} mp-icon-btn--${size} ${className}`.trim()}
      {...rest}
    >
      {children}
    </button>
  )
}
