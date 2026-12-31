// Crisp minimal stroke icons matching the approved Origami Collection UI

const baseProps = (size, className) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.7,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  className,
  'aria-hidden': true,
})

export function ArrowUpRightIcon({ size = 16, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M7 17 17 7" />
      <path d="M8 7h9v9" />
    </svg>
  )
}

export function ArrowRightIcon({ size = 16, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M5 12h14" />
      <path d="m13 6 6 6-6 6" />
    </svg>
  )
}

export function ArrowLeftIcon({ size = 16, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M19 12H5" />
      <path d="m11 18-6-6 6-6" />
    </svg>
  )
}

export function MapPinIcon({ size = 16, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M20 10c0 5-8 12-8 12s-8-7-8-12a8 8 0 0 1 16 0Z" />
      <circle cx="12" cy="10" r="2.7" />
    </svg>
  )
}

export function CatOutlineIcon({ size = 18, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M5 17V9l3.2 2.4a8.2 8.2 0 0 1 7.6 0L19 9v8" />
      <path d="M6.5 19c1.6 1 3.4 1.5 5.5 1.5s3.9-.5 5.5-1.5" />
    </svg>
  )
}

export function CalendarIcon({ size = 16, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <rect x="3" y="5" width="18" height="16" rx="2.5" />
      <path d="M16 3v4M8 3v4M3 10h18" />
    </svg>
  )
}

export function GenderIcon({ size = 16, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <circle cx="10" cy="14" r="4.5" />
      <path d="m13.2 10.8 5.3-5.3M14 5.5h4.5V10" />
    </svg>
  )
}

export function SlidersIcon({ size = 16, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M4 7h10M18 7h2M4 17h4M12 17h8M4 12h6M14 12h6" />
      <circle cx="16" cy="7" r="2" />
      <circle cx="12" cy="12" r="2" />
      <circle cx="10" cy="17" r="2" />
    </svg>
  )
}

export function ChevronDownIcon({ size = 14, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="m6 9 6 6 6-6" />
    </svg>
  )
}

export function GridIcon({ size = 18, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.4" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.4" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.4" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.4" />
    </svg>
  )
}

export function ListIcon({ size = 18, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  )
}

export function HeartOutlineIcon({ size = 20, className = '', filled = false }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M19.5 12.6 12 20l-7.5-7.4a5 5 0 0 1 7.1-7.1L12 5.9l.4-.4a5 5 0 1 1 7.1 7.1Z" />
    </svg>
  )
}

export function ShareIcon({ size = 17, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M4 13v6a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6" />
      <path d="M12 3v12M7.5 7.5 12 3l4.5 4.5" />
    </svg>
  )
}

export function ExpandIcon({ size = 17, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M14 4h6v6M10 20H4v-6M20 4l-6.5 6.5M4 20l6.5-6.5" />
    </svg>
  )
}

export function GlobeIcon({ size = 17, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
    </svg>
  )
}

export function MenuIcon({ size = 22, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  )
}

export function CloseIcon({ size = 20, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M6 6 18 18M18 6 6 18" />
    </svg>
  )
}

export function PlusIcon({ size = 15, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  )
}

export function FlagIcon({ size = 15, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M5 21V4h11l-1.5 4.5L16 13H5" />
    </svg>
  )
}

export function UploadIcon({ size = 22, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <path d="M12 3v12M7.5 7.5 12 3l4.5 4.5" />
    </svg>
  )
}

export function TrashIcon({ size = 15, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-13M9 7V4h6v3" />
    </svg>
  )
}

export function EditIcon({ size = 15, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  )
}

export function UserIcon({ size = 18, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <circle cx="12" cy="8.5" r="3.8" />
      <path d="M5 19.5c1.5-3.4 4.2-5 7-5s5.5 1.6 7 5" />
    </svg>
  )
}

export function DashboardIcon({ size = 18, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <rect x="3" y="3" width="7.5" height="9" rx="2" />
      <rect x="13.5" y="3" width="7.5" height="5.5" rx="2" />
      <rect x="13.5" y="11.5" width="7.5" height="9.5" rx="2" />
      <rect x="3" y="15" width="7.5" height="6" rx="2" />
    </svg>
  )
}

export function PawIcon({ size = 18, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <circle cx="6.5" cy="9" r="1.8" />
      <circle cx="10.5" cy="5.8" r="1.8" />
      <circle cx="15" cy="6.2" r="1.8" />
      <circle cx="18" cy="10" r="1.8" />
      <path d="M12 12c-3 0-5.5 2.4-5.5 5 0 1.6 1.3 2.8 3 2.8 1 0 1.8-.4 2.5-.4s1.5.4 2.5.4c1.7 0 3-1.2 3-2.8 0-2.6-2.5-5-5.5-5Z" />
    </svg>
  )
}

export function ClockIcon({ size = 18, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3.2 2" />
    </svg>
  )
}

export function UsersIcon({ size = 18, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <circle cx="9" cy="8.5" r="3.4" />
      <path d="M3 19.5c1.1-3 3.3-4.6 6-4.6s4.9 1.6 6 4.6" />
      <path d="M16 5.6a3.1 3.1 0 0 1 0 5.8" />
      <path d="M17.5 15.2c1.8.6 3.1 2 3.5 4.3" />
    </svg>
  )
}

export function SettingsIcon({ size = 18, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
    </svg>
  )
}

export function RefreshIcon({ size = 16, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M21 12a9 9 0 1 1-2.64-6.36L21 8" />
      <path d="M21 3v5h-5" />
    </svg>
  )
}

export function SearchIcon({ size = 16, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  )
}

export function ShieldIcon({ size = 17, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  )
}

export function LogOutIcon({ size = 16, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <path d="m16 17 5-5-5-5M21 12H9" />
    </svg>
  )
}

export function ExternalIcon({ size = 15, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
    </svg>
  )
}

export function CheckCircleIcon({ size = 17, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <circle cx="12" cy="12" r="9" />
      <path d="m8.5 12.2 2.4 2.4 4.8-4.9" />
    </svg>
  )
}

export function XCircleIcon({ size = 17, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <circle cx="12" cy="12" r="9" />
      <path d="m9.5 9.5 5 5M14.5 9.5l-5 5" />
    </svg>
  )
}

export function PanelCollapseIcon({ size = 17, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <rect x="3" y="4" width="18" height="16" rx="2.5" />
      <path d="M9 4v16" />
    </svg>
  )
}

export function EyeIcon({ size = 16, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12Z" />
      <circle cx="12" cy="12" r="2.8" />
    </svg>
  )
}

export function EyeOffIcon({ size = 16, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M10.7 5.1A9.8 9.8 0 0 1 12 5c6.2 0 10 7 10 7a18.2 18.2 0 0 1-2.2 3.2" />
      <path d="M6.6 6.6A18.3 18.3 0 0 0 2 12s3.8 7 10 7a9.7 9.7 0 0 0 5.4-1.6" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
      <path d="M3 3l18 18" />
    </svg>
  )
}

export function MessageIcon({ size = 18, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z" />
    </svg>
  )
}

export function SendIcon({ size = 17, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="m22 2-7 20-4-9-9-4Z" />
      <path d="M22 2 11 13" />
    </svg>
  )
}

export function CheckIcon({ size = 14, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="m20 6-11 11-5-5" />
    </svg>
  )
}

export function CheckDoubleIcon({ size = 15, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="m18 6-11 11-4-4" />
      <path d="m22 10-7.5 7.5L13 16" />
    </svg>
  )
}

export function ArchiveIcon({ size = 16, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <rect x="2" y="4" width="20" height="5" rx="1.5" />
      <path d="M4 9v9a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9" />
      <path d="M10 13h4" />
    </svg>
  )
}

export function DogOutlineIcon({ size = 18, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M10 5.5 7.5 3.5 5 6.5l1.5 5.5" />
      <path d="M14 5.5 16.5 3.5 19 6.5l-1.5 5.5" />
      <path d="M7 10.5c0-3 2.2-5 5-5s5 2 5 5v3.5c0 3-2.2 5.5-5 5.5s-5-2.5-5-5.5v-3.5Z" />
      <circle cx="9.8" cy="11.2" r="0.6" fill="currentColor" stroke="none" />
      <circle cx="14.2" cy="11.2" r="0.6" fill="currentColor" stroke="none" />
      <path d="M10.8 14.5h2.4L12 16l-1.2-1.5Z" />
    </svg>
  )
}

export function BirdOutlineIcon({ size = 18, className = '' }) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M16 7.5c0-2.5-2-4.5-4.5-4.5S7 5 7 7.5v3.5L3 16l6.5-1.5c1.5.6 3.5.5 5-.5 2-1.2 2.5-3.5 2.5-5.5L21 7l-4-.5c-.4-.3-.7-.5-1-.5" />
      <path d="M11 15.5V20M14 14.5V20" />
      <circle cx="13.5" cy="7.5" r="0.6" fill="currentColor" stroke="none" />
    </svg>
  )
}
