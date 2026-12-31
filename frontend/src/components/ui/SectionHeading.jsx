import './ui.css'

export function SectionHeading({
  title,
  eyebrow = '',
  action = null,
  align = 'left',
  tone = 'dark',
  className = '',
}) {
  return (
    <div className={`mp-section-head mp-section-head--${align} mp-section-head--${tone} ${className}`.trim()}>
      <div className="mp-section-head__copy">
        {eyebrow && <p className="mp-section-head__eyebrow">{eyebrow}</p>}
        <h2 className="mp-section-head__title">{title}</h2>
      </div>
      {action && <div className="mp-section-head__action">{action}</div>}
    </div>
  )
}
