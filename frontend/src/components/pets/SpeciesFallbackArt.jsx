/**
 * V5.11 — Cohesive pastel species-specific vector fallback illustrations.
 * Clearly illustrative (never mistaken for real photographs) with soft contact shadows
 * and zero repeated homepage hero artwork.
 */
export function SpeciesFallbackArt({ kind = 'GENERIC', accent = '#5B45A8', label = 'Pet illustration' }) {
  return (
    <svg
      viewBox="0 0 180 180"
      role="img"
      aria-label={label}
      style={{
        width: '72%',
        height: '76%',
        maxWidth: '210px',
        maxHeight: '210px',
        display: 'block',
        userSelect: 'none',
        pointerEvents: 'none',
      }}
    >
      {/* Soft contact shadow */}
      <ellipse cx="90" cy="150" rx="52" ry="10" fill="rgba(16,16,16,0.09)" />

      {kind === 'DOG' && (
        <g>
          {/* Ears */}
          <ellipse cx="52" cy="70" rx="16" ry="28" transform="rotate(-18 52 70)" fill="#5C3A21" />
          <ellipse cx="128" cy="70" rx="16" ry="28" transform="rotate(18 128 70)" fill="#5C3A21" />
          {/* Body */}
          <ellipse cx="90" cy="120" rx="34" ry="28" fill="#8D5B34" />
          <ellipse cx="90" cy="126" rx="19" ry="19" fill="#FFF7EB" />
          {/* Red collar */}
          <rect x="66" y="96" width="48" height="9" rx="4.5" fill="#D0101A" />
          <circle cx="90" cy="107" r="4.5" fill="#F2C94C" />
          {/* Head */}
          <circle cx="90" cy="68" r="32" fill="#A06B3E" />
          <ellipse cx="90" cy="79" rx="18" ry="14" fill="#FFF7EB" />
          {/* Eyes & nose */}
          <circle cx="77" cy="63" r="5" fill="#1A120E" />
          <circle cx="78.5" cy="61.2" r="1.7" fill="#FFFFFF" />
          <circle cx="103" cy="63" r="5" fill="#1A120E" />
          <circle cx="104.5" cy="61.2" r="1.7" fill="#FFFFFF" />
          <ellipse cx="90" cy="75" rx="6.5" ry="4.5" fill="#211612" />
          <path d="M82 84q8 6 16 0" stroke="#211612" strokeWidth="2.4" fill="none" strokeLinecap="round" />
          {/* Paws */}
          <ellipse cx="72" cy="144" rx="10" ry="7" fill="#FFF7EB" />
          <ellipse cx="108" cy="144" rx="10" ry="7" fill="#FFF7EB" />
        </g>
      )}

      {kind === 'CAT' && (
        <g>
          {/* Tail */}
          <path d="M116 138c26-6 30-28 20-40" stroke="#8C96A4" strokeWidth="11" fill="none" strokeLinecap="round" />
          {/* Body */}
          <ellipse cx="90" cy="119" rx="31" ry="29" fill="#9AA5B4" />
          <ellipse cx="90" cy="126" rx="16" ry="18" fill="#F4F6F9" />
          {/* Ears */}
          <path d="M58 64 L54 28 L82 48 Z" fill="#8C96A4" />
          <path d="M61 56 L58 37 L74 49 Z" fill="#F7BAC4" />
          <path d="M122 64 L126 28 L98 48 Z" fill="#8C96A4" />
          <path d="M119 56 L122 37 L106 49 Z" fill="#F7BAC4" />
          {/* Red collar */}
          <rect x="68" y="94" width="44" height="8" rx="4" fill="#D0101A" />
          {/* Head */}
          <ellipse cx="90" cy="69" rx="34" ry="28" fill="#A7B2C0" />
          {/* Eyes */}
          <ellipse cx="76" cy="67" rx="5.5" ry="6" fill="#E69B38" />
          <circle cx="76" cy="67" r="3" fill="#161616" />
          <circle cx="77.5" cy="65" r="1.4" fill="#FFFFFF" />
          <ellipse cx="104" cy="67" rx="5.5" ry="6" fill="#E69B38" />
          <circle cx="104" cy="67" r="3" fill="#161616" />
          <circle cx="105.5" cy="65" r="1.4" fill="#FFFFFF" />
          {/* Nose & whiskers */}
          <path d="M86 76 L94 76 L90 81 Z" fill="#E994A4" />
          <path d="M62 76 L46 73 M62 81 L48 84 M118 76 L134 73 M118 81 L132 84" stroke="#6B7482" strokeWidth="1.8" strokeLinecap="round" />
          {/* Paws */}
          <ellipse cx="76" cy="144" rx="9" ry="6.5" fill="#F4F6F9" />
          <ellipse cx="104" cy="144" rx="9" ry="6.5" fill="#F4F6F9" />
        </g>
      )}

      {kind === 'RABBIT' && (
        <g>
          {/* Lop ears */}
          <ellipse cx="56" cy="78" rx="13" ry="30" transform="rotate(14 56 78)" fill="#E7CFD3" />
          <ellipse cx="124" cy="78" rx="13" ry="30" transform="rotate(-14 124 78)" fill="#E7CFD3" />
          {/* Body */}
          <ellipse cx="90" cy="121" rx="34" ry="27" fill="#FFF9FA" />
          {/* Head */}
          <ellipse cx="90" cy="71" rx="30" ry="26" fill="#FFF9FA" />
          {/* Cheeks & eyes */}
          <circle cx="72" cy="78" r="6" fill="#FFC5D0" opacity="0.65" />
          <circle cx="108" cy="78" r="6" fill="#FFC5D0" opacity="0.65" />
          <circle cx="78" cy="66" r="4.5" fill="#2A1E20" />
          <circle cx="79.4" cy="64.6" r="1.5" fill="#FFFFFF" />
          <circle cx="102" cy="66" r="4.5" fill="#2A1E20" />
          <circle cx="103.4" cy="64.6" r="1.5" fill="#FFFFFF" />
          {/* Nose */}
          <ellipse cx="90" cy="75" rx="4.5" ry="3.2" fill="#E8859A" />
          <path d="M84 82q6 5 12 0" stroke="#7A5B62" strokeWidth="2" fill="none" strokeLinecap="round" />
          {/* Feet */}
          <ellipse cx="73" cy="145" rx="11" ry="6.5" fill="#F6E6E9" />
          <ellipse cx="107" cy="145" rx="11" ry="6.5" fill="#F6E6E9" />
        </g>
      )}

      {kind === 'TURTLE' && (
        <g>
          {/* Legs & tail */}
          <ellipse cx="52" cy="128" rx="14" ry="9" transform="rotate(-18 52 128)" fill="#6FA36E" />
          <ellipse cx="122" cy="128" rx="14" ry="9" transform="rotate(18 122 128)" fill="#6FA36E" />
          <ellipse cx="66" cy="138" rx="12" ry="8" fill="#5F915E" />
          <ellipse cx="110" cy="138" rx="12" ry="8" fill="#5F915E" />
          {/* Head */}
          <path d="M126 112 C142 108, 152 96, 146 84 C140 72, 124 72, 118 84 L112 106 Z" fill="#78AE77" />
          <circle cx="136" cy="87" r="4" fill="#182618" />
          <circle cx="137.2" cy="85.6" r="1.3" fill="#FFFFFF" />
          <circle cx="141" cy="96" r="3" fill="#E7A5A5" opacity="0.55" />
          {/* Shell */}
          <path d="M36 122 C36 74, 134 74, 134 122 Z" fill="#3D7040" />
          <path d="M46 118 C46 84, 124 84, 124 118 Z" fill="#528A54" />
          {/* Shell geometric plates */}
          <polygon points="85,84 102,94 97,112 73,112 68,94" fill="#3E6E41" opacity="0.55" />
          <rect x="33" y="118" width="104" height="10" rx="5" fill="#9CB882" />
        </g>
      )}

      {(kind === 'BUDGIE' || kind === 'BIRD' || kind === 'PARROT') && (
        <g>
          {/* Perch */}
          <rect x="44" y="132" width="92" height="8" rx="4" fill="#A47B5B" />
          {/* Tail */}
          <path d="M74 118 L52 156 L66 158 L86 124 Z" fill={kind === 'PARROT' ? '#1E6091' : '#3C8AD6'} />
          {/* Body */}
          <ellipse cx="90" cy="100" rx="28" ry="34" transform="rotate(10 90 100)" fill={kind === 'PARROT' ? '#2A9D8F' : '#57A9F0'} />
          <ellipse cx="95" cy="104" rx="18" ry="26" transform="rotate(10 95 104)" fill={kind === 'PARROT' ? '#F4D35E' : '#F4F9FF'} />
          {/* Head */}
          <circle cx="98" cy="60" r="24" fill={kind === 'PARROT' ? '#F4D35E' : '#FFFFFF'} />
          {/* Cheek patch */}
          <ellipse cx="89" cy="68" rx="5.5" ry="3.5" fill={kind === 'PARROT' ? '#D0101A' : '#3B82F6'} opacity="0.7" />
          {/* Wing */}
          <ellipse cx="78" cy="104" rx="13" ry="26" transform="rotate(16 78 104)" fill={kind === 'PARROT' ? '#1D5B9B' : '#357EC7'} />
          {/* Eye & beak */}
          <circle cx="105" cy="56" r="4.2" fill="#18181B" />
          <circle cx="106.2" cy="54.6" r="1.4" fill="#FFFFFF" />
          <path d="M119 56 Q131 61 122 70 Q116 67 117 61 Z" fill="#F29E4C" />
          {/* Feet */}
          <path d="M84 128v6M98 128v6" stroke="#D99B78" strokeWidth="3.5" strokeLinecap="round" />
        </g>
      )}

      {kind === 'HAMSTER' && (
        <g>
          <circle cx="62" cy="52" r="12" fill="#D99B52" />
          <circle cx="62" cy="52" r="7" fill="#F7C6B5" />
          <circle cx="118" cy="52" r="12" fill="#D99B52" />
          <circle cx="118" cy="52" r="7" fill="#F7C6B5" />
          <ellipse cx="90" cy="102" rx="44" ry="46" fill="#E6AD63" />
          <ellipse cx="90" cy="116" rx="30" ry="28" fill="#FFF7EB" />
          <circle cx="72" cy="82" r="5" fill="#1F1612" />
          <circle cx="73.5" cy="80.5" r="1.6" fill="#FFFFFF" />
          <circle cx="108" cy="82" r="5" fill="#1F1612" />
          <circle cx="109.5" cy="80.5" r="1.6" fill="#FFFFFF" />
          <circle cx="62" cy="96" r="8" fill="#F6B8C3" opacity="0.7" />
          <circle cx="118" cy="96" r="8" fill="#F6B8C3" opacity="0.7" />
          <ellipse cx="90" cy="91" rx="4.5" ry="3" fill="#D87D8C" />
        </g>
      )}

      {kind === 'FISH' && (
        <g>
          <path d="M52 94 L24 68 L30 94 L24 120 Z" fill="#2A9DAD" />
          <ellipse cx="92" cy="94" rx="46" ry="28" fill="#3EC1D3" />
          <path d="M74 68 Q94 44 114 68 Z" fill="#248B9B" />
          <circle cx="118" cy="88" r="5" fill="#142B30" />
          <circle cx="119.5" cy="86.5" r="1.6" fill="#FFFFFF" />
          <circle cx="146" cy="64" r="5" fill="#FFFFFF" opacity="0.85" />
          <circle cx="154" cy="48" r="3.5" fill="#FFFFFF" opacity="0.7" />
        </g>
      )}

      {kind === 'GENERIC' && (
        <g fill={accent}>
          <ellipse cx="52" cy="78" rx="12" ry="16" transform="rotate(-18 52 78)" />
          <ellipse cx="77" cy="57" rx="11.5" ry="16" transform="rotate(-7 77 57)" />
          <ellipse cx="104" cy="58" rx="11.5" ry="16" transform="rotate(8 104 58)" />
          <ellipse cx="128" cy="79" rx="12" ry="16" transform="rotate(20 128 79)" />
          <path d="M90 86c-20 0-36 16-36 33 0 11 8 20 19 20 6 0 11-2.5 17-2.5s11 2.5 17 2.5c11 0 19-9 19-20 0-17-16-33-36-33Z" />
        </g>
      )}
    </svg>
  )
}
