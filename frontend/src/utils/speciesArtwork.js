/**
 * Reusable species + breed origami illustration resolver.
 * Never falls back blindly to a rabbit for OTHER species — uses the neutral
 * folded-paper origami heart when no specific animal sculpture matches.
 */

const BREED_RULES = [
  {
    patterns: [/\bturtle\b/i, /\bterrapin\b/i, /\bslider\b/i, /\btortoise\b/i],
    asset: '/assets/species-turtle.jpg',
    label: 'Turtle',
    alt: 'Folded green paper origami turtle',
  },
  {
    patterns: [/\brabbit\b/i, /\bbunny\b/i, /\blop\b/i, /\bhare\b/i],
    asset: '/assets/species-other.jpg',
    label: 'Rabbit',
    alt: 'Folded golden-ochre paper origami rabbit',
  },
  {
    patterns: [
      /\bparrot\b/i,
      /\bmacaw\b/i,
      /\bbudgie\b/i,
      /\bcockatiel\b/i,
      /\bcockatoo\b/i,
      /\bparakeet\b/i,
      /\blovebird\b/i,
      /\bfinch\b/i,
      /\bcanary\b/i,
    ],
    asset: '/assets/species-bird.jpg',
    label: 'Bird',
    alt: 'Folded cerulean paper origami bird',
  },
  {
    patterns: [/\bdog\b/i, /\bpuppy\b/i, /\bwhippet\b/i, /\blabrador\b/i, /\bretriever\b/i, /\bterrier\b/i, /\bbeagle\b/i, /\bpoodle\b/i],
    asset: '/assets/species-dog.jpg',
    label: 'Dog',
    alt: 'Folded burgundy paper origami dog',
  },
  {
    patterns: [/\bcat\b/i, /\bkitten\b/i, /\btabby\b/i, /\bsiamese\b/i, /\bpersian\b/i, /\bcalico\b/i],
    asset: '/assets/species-cat.jpg',
    label: 'Cat',
    alt: 'Folded blush paper origami kitten',
  },
]

const SPECIES_DEFAULTS = {
  DOG: {
    asset: '/assets/species-dog.jpg',
    label: 'Dog',
    alt: 'Folded burgundy paper origami dog',
  },
  CAT: {
    asset: '/assets/species-cat.jpg',
    label: 'Cat',
    alt: 'Folded blush paper origami kitten',
  },
  BIRD: {
    asset: '/assets/species-bird.jpg',
    label: 'Bird',
    alt: 'Folded cerulean paper origami bird',
  },
}

const NEUTRAL_FALLBACK = {
  asset: '/assets/origami-heart.jpg',
  label: 'Companion',
  alt: 'Folded dusty-rose paper origami heart',
}

export function resolveSpeciesArtwork(species = '', breed = '') {
  const normSpecies = String(species || '').trim().toUpperCase()
  const normBreed = String(breed || '').trim()

  // Primary direct species mappings
  if (SPECIES_DEFAULTS[normSpecies]) {
    return SPECIES_DEFAULTS[normSpecies]
  }

  // For OTHER (or missing species), match reliably against breed keywords
  if (normBreed) {
    for (const rule of BREED_RULES) {
      if (rule.patterns.some((re) => re.test(normBreed))) {
        return {
          asset: rule.asset,
          label: rule.label,
          alt: rule.alt,
        }
      }
    }
  }

  // Neutral folded-paper heart fallback — never falsely assume a rabbit
  return NEUTRAL_FALLBACK
}
