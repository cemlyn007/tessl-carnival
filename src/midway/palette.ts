import { theme } from '../carnival';

const { colors } = theme;

/**
 * The midway map's winter wonderland palette, after Hyde Park's Winter
 * Wonderland: a dusk sky, snow on the ground, trodden paths and evergreens.
 * Tent reds, creams and golds come from the carnival theme; the sky, snow,
 * paths and other scenery shades only the map uses live here.
 */
export const palette = {
  sky: '#4a5f9c',
  skyHigh: '#151d48',
  cloud: '#6b7bb0',
  cloudShade: '#56659a',
  haze: '#c9d6ea',

  grass: '#e6edf6',
  grassDark: '#c3d0e3',
  grassEdge: '#aebdd6',
  grassLight: '#f4f7fc',
  path: '#cdbfa6',
  pathShade: '#b3a68d',
  hedge: '#2f6b4f',
  hedgeDark: '#22513b',
  hedgeLight: '#eaf1f8',
  shadow: 'rgba(40, 60, 110, 0.25)',
  snow: '#ffffff',

  red: colors.stripeA,
  redShade: '#b8283a',
  cream: colors.stripeB,
  creamShade: '#e3d9c2',
  gold: colors.accent,
  goldShade: '#e0a91c',
  blue: '#2b8ccc',
  blueShade: '#1f6aa0',
  sky2: colors.water,
  pink: '#f59ac0',
  pinkShade: '#e076a4',
  purple: '#c084fc',
  wood: colors.wood,
  woodDark: '#6b4429',
  woodLight: '#b7834f',
  board: '#c8955b',
  metal: '#e9e4f2',
  metalShade: '#b9b0cc',
  ink: colors.background,
  opening: '#4a2a28',
  closed: '#a99cc4',
  closedShade: '#8a7daa',
  white: '#ffffff',

  skins: ['#f1c27d', '#c68642', '#8d5524', '#e0ac69', '#ffdbac'],
  hairs: ['#3b2219', '#1b1035', '#a55728', '#e6c35c', '#6b4429'],
  shirts: [colors.water, '#7bd389', '#b48ee0', colors.danger, '#2b8ccc', colors.stripeB],
  pants: ['#2d3a6b', '#3b2a4f', '#5a4a3a'],
  bunting: [colors.stripeA, colors.accent, '#2b8ccc', colors.stripeB],
  balloons: [colors.stripeA, colors.accent, '#2b8ccc', colors.water, '#f59ac0'],
} as const;
