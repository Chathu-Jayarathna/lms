export interface ProgrammeTheme {
  key: 'blue' | 'purple' | 'teal' | 'orange' | 'emerald' | 'indigo';
  label: string;
  badgeClass: string;
  solidBadgeClass: string;
  borderAccentClass: string;
  topBarClass: string;
  softBgClass: string;
  iconContainerClass: string;
  progressFillClass: string;
  dotClass: string;
  hoverBorderClass: string;
  chartTone: 'sky' | 'indigo' | 'emerald' | 'amber';
}

export const PROGRAMME_THEMES: ProgrammeTheme[] = [
  {
    key: 'blue',
    label: 'Cloud Blue',
    badgeClass: 'bg-blue-50 text-blue-800 border-blue-200',
    solidBadgeClass: 'bg-blue-600 text-white',
    borderAccentClass: 'border-l-4 border-l-blue-600',
    topBarClass: 'bg-blue-600',
    softBgClass: 'bg-blue-50/50',
    iconContainerClass: 'bg-blue-100 text-blue-700 border-blue-200',
    progressFillClass: 'bg-blue-600',
    dotClass: 'bg-blue-600',
    hoverBorderClass: 'hover:border-blue-300',
    chartTone: 'sky',
  },
  {
    key: 'purple',
    label: 'AI Purple',
    badgeClass: 'bg-purple-50 text-purple-800 border-purple-200',
    solidBadgeClass: 'bg-purple-600 text-white',
    borderAccentClass: 'border-l-4 border-l-purple-600',
    topBarClass: 'bg-purple-600',
    softBgClass: 'bg-purple-50/50',
    iconContainerClass: 'bg-purple-100 text-purple-700 border-purple-200',
    progressFillClass: 'bg-purple-600',
    dotClass: 'bg-purple-600',
    hoverBorderClass: 'hover:border-purple-300',
    chartTone: 'indigo',
  },
  {
    key: 'teal',
    label: 'Security Teal',
    badgeClass: 'bg-teal-50 text-teal-800 border-teal-200',
    solidBadgeClass: 'bg-teal-600 text-white',
    borderAccentClass: 'border-l-4 border-l-teal-600',
    topBarClass: 'bg-teal-600',
    softBgClass: 'bg-teal-50/50',
    iconContainerClass: 'bg-teal-100 text-teal-700 border-teal-200',
    progressFillClass: 'bg-teal-600',
    dotClass: 'bg-teal-600',
    hoverBorderClass: 'hover:border-teal-300',
    chartTone: 'emerald',
  },
  {
    key: 'orange',
    label: 'Solutions Orange',
    badgeClass: 'bg-orange-50 text-orange-800 border-orange-200',
    solidBadgeClass: 'bg-orange-600 text-white',
    borderAccentClass: 'border-l-4 border-l-orange-600',
    topBarClass: 'bg-orange-600',
    softBgClass: 'bg-orange-50/50',
    iconContainerClass: 'bg-orange-100 text-orange-700 border-orange-200',
    progressFillClass: 'bg-orange-600',
    dotClass: 'bg-orange-600',
    hoverBorderClass: 'hover:border-orange-300',
    chartTone: 'amber',
  },
  {
    key: 'emerald',
    label: 'Applied Emerald',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    solidBadgeClass: 'bg-emerald-600 text-white',
    borderAccentClass: 'border-l-4 border-l-emerald-600',
    topBarClass: 'bg-emerald-600',
    softBgClass: 'bg-emerald-50/50',
    iconContainerClass: 'bg-emerald-100 text-emerald-700 border-emerald-200',
    progressFillClass: 'bg-emerald-600',
    dotClass: 'bg-emerald-600',
    hoverBorderClass: 'hover:border-emerald-300',
    chartTone: 'emerald',
  },
  {
    key: 'indigo',
    label: 'Enterprise Indigo',
    badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    solidBadgeClass: 'bg-indigo-600 text-white',
    borderAccentClass: 'border-l-4 border-l-indigo-600',
    topBarClass: 'bg-indigo-600',
    softBgClass: 'bg-indigo-50/50',
    iconContainerClass: 'bg-indigo-100 text-indigo-700 border-indigo-200',
    progressFillClass: 'bg-indigo-600',
    dotClass: 'bg-indigo-600',
    hoverBorderClass: 'hover:border-indigo-300',
    chartTone: 'indigo',
  },
];

function fnv1aHash(value: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/**
 * Deterministic, stable theme resolver keyed primarily by `programmeId` so a programme
 * always retains the same accessible palette across reloads, restarts, and pages.
 */
export function getProgrammeTheme(
  programmeId?: string | null,
  fallbackIdentifier?: string | null
): ProgrammeTheme {
  const key = (programmeId || fallbackIdentifier || 'tgl-default-programme').trim().toLowerCase();
  const idx = fnv1aHash(key) % PROGRAMME_THEMES.length;
  return PROGRAMME_THEMES[idx] ?? PROGRAMME_THEMES[0]!;
}
