/**
 * V5.11 — Breed & Species Aware Fallback Artwork Resolver
 * Never repeats homepage hero artwork inside cards.
 * Never shows a rabbit for a turtle or a macaw for a budgerigar.
 */

const BREED_RULES = [
  {
    key: 'TURTLE',
    patterns: [/\bturtle\b/i, /\btortoise\b/i, /\bterrapin\b/i, /\bslider\b/i],
    bg: '#DFEEDD',
    accent: '#2D6A4F',
    label: 'Turtle illustration',
  },
  {
    key: 'RABBIT',
    patterns: [/\brabbit\b/i, /\bbunny\b/i, /\blop\b/i, /\bhare\b/i],
    bg: '#FFE2E7',
    accent: '#C94A6A',
    label: 'Rabbit illustration',
  },
  {
    key: 'BUDGIE',
    patterns: [/\bbudg/i, /\bparakeet\b/i, /\blovebird\b/i, /\bcanary\b/i, /\bfinch\b/i, /\bcockatiel\b/i],
    bg: '#DDEEFF',
    accent: '#2667A8',
    label: 'Small bird illustration',
  },
  {
    key: 'PARROT',
    patterns: [/\bmacaw\b/i, /\bparrot\b/i, /\bcockatoo\b/i, /\bconure\b/i],
    bg: '#DDEEFF',
    accent: '#1D5B9B',
    label: 'Parrot illustration',
  },
  {
    key: 'HAMSTER',
    patterns: [/\bhamster\b/i, /\bguinea\s*pig\b/i, /\bgerbil\b/i, /\bchinchilla\b/i],
    bg: '#FFF1B8',
    accent: '#B07219',
    label: 'Small pet illustration',
  },
  {
    key: 'FISH',
    patterns: [/\bfish\b/i, /\bbetta\b/i, /\bgoldfish\b/i, /\bguppy\b/i, /\bkoi\b/i, /\btetra\b/i],
    bg: '#DDF4F6',
    accent: '#1C7C88',
    label: 'Fish illustration',
  },
  {
    key: 'DOG',
    patterns: [/\bdog\b/i, /\bpuppy\b/i, /\bretriever\b/i, /\blabrador\b/i, /\bterrier\b/i, /\bbeagle\b/i, /\bpoodle\b/i, /\bcollie\b/i, /\bshepherd\b/i, /\bbulldog\b/i, /\bhusky\b/i],
    bg: '#FFF2DE',
    accent: '#B85A14',
    label: 'Dog illustration',
  },
  {
    key: 'CAT',
    patterns: [/\bcat\b/i, /\bkitten\b/i, /\bshorthair\b/i, /\bpersian\b/i, /\bsiamese\b/i, /\btabby\b/i, /\bcalico\b/i, /\bmaine\s*coon\b/i, /\bragdoll\b/i],
    bg: '#FFE4D6',
    accent: '#C4512D',
    label: 'Cat illustration',
  },
]

const SPECIES_DEFAULTS = {
  DOG: { key: 'DOG', bg: '#FFF2DE', accent: '#B85A14', label: 'Dog illustration' },
  CAT: { key: 'CAT', bg: '#FFE4D6', accent: '#C4512D', label: 'Cat illustration' },
  BIRD: { key: 'BIRD', bg: '#DDEEFF', accent: '#2667A8', label: 'Bird illustration' },
}

const GENERIC_FALLBACK = {
  key: 'GENERIC',
  bg: '#EDE6FF',
  accent: '#5B45A8',
  label: 'Pet illustration',
}

export function resolvePetArtwork({ species = '', breed = '' } = {}) {
  const normSpecies = String(species || '').trim().toUpperCase()
  const normBreed = String(breed || '').trim()

  // Match breed keywords first so BIRD/budgie != macaw and OTHER/turtle != rabbit
  if (normBreed) {
    for (const rule of BREED_RULES) {
      if (rule.patterns.some((re) => re.test(normBreed))) {
        return {
          key: rule.key,
          bg: rule.bg,
          accent: rule.accent,
          label: rule.label,
        }
      }
    }
  }

  if (SPECIES_DEFAULTS[normSpecies]) {
    return SPECIES_DEFAULTS[normSpecies]
  }

  // Neutral lavender paw — never blindly assume a rabbit for unknown OTHER pets
  return GENERIC_FALLBACK
}
