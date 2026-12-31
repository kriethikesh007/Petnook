import './ui.css'

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  children,
  ...rest
}) {
  return (
    <button
      type={type}
      className={`mp-btn mp-btn--${variant} mp-btn--${size} ${className}`.trim()}
      {...rest}
    >
      {children}
    </button>
  )
}
