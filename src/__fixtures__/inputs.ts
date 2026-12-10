import { type BadgeOptions, TRANSPARENT } from '../render.ts'

/**
 * A badge as a README would embed it; `sample.svg` is generated from it.
 *
 * 18px to sit on a line of text, which is how a README embeds one.
 */
export const SAMPLE_INPUT = {
  items: [
    { icon: 'git-commit', value: '370' },
    { icon: 'git-pull-request', value: '264' },
  ],
  height: 18,
} satisfies BadgeOptions

/**
 * What each fixture SVG under this folder was rendered from, keyed by its
 * filename.
 *
 * `SAMPLE_INPUT` is not among them: it has its own file at the repository
 * root, pinned by its own test.
 *
 * `scripts/generate-svg.ts` writes one file per entry and `render.test.ts`
 * compares against them, so the two cannot disagree about what is pinned. Add
 * an entry, run `pnpm gen:svg`, and read the diff to see what it renders.
 */
export const TEST_FIXTURE_INPUTS = {
  // logo-github's viewBox is 49x16, so it must advance by its own width
  'non-square-icon': {
    items: [{ icon: 'logo-github', value: '1' }],
  },
  // every dimension scales from height
  tall: {
    items: [{ icon: 'star', value: '12345' }],
    height: 48,
  },
  // the full style surface in one go. The colors are deliberately chromatic
  // and differently ordered — every channel differs within each one, and the
  // three run mid/low/high, high/mid/low, and low/mid/high — so a swapped or
  // reversed channel would change these bytes. White, black, and grey would
  // hide it. One 6-digit and two 3-digit, to cover both hex lengths.
  styled: {
    items: [
      { icon: 'star', value: '98' },
      { icon: 'repo-forked', value: '7' },
    ],
    color: '3a1b6f',
    iconColor: 'fa3',
    textColor: '0cf',
    height: 28,
    radius: 6,
  },
  // no background element at all, with colors that read on a light page and a
  // dark one alike — what a README embeds when it wants no pill
  transparent: {
    items: [
      { icon: 'git-commit', value: '547' },
      { icon: 'git-pull-request', value: '0' },
    ],
    color: TRANSPARENT,
    iconColor: '6E7681',
    textColor: '6E7681',
    height: 12,
  },
  // no padding above or below: the contents keep the size the default
  // proportions give them and the pill shrinks to meet them
  'trimmed-padding': {
    items: [
      { icon: 'git-commit', value: '87' },
      { icon: 'git-pull-request', value: '44' },
    ],
    height: 14,
    padY: 0,
  },
  // each icon drawn after its own value instead of before it
  'icon-right': {
    items: [
      { icon: 'git-commit', value: '370' },
      { icon: 'git-pull-request', value: '264' },
    ],
    iconSide: 'right',
  },
  // a value on its own, beside a pair, so the fixture pins both forms and
  // the gap the icon-less one does not take
  'text-only': {
    items: [{ value: 'repo' }, { icon: 'star', value: '9' }],
  },
  // an icon drawn nearer its value's size than the height's
  'icon-scaled': {
    items: [{ icon: 'file-directory', value: 'repo' }],
    iconScale: 0.7,
  },
  // a line under every value, which costs the badge no width
  underlined: {
    items: [{ icon: 'file-directory', value: 'repo' }],
    underline: true,
  },
  // a line through every value, which costs the badge no width either
  struck: {
    items: [{ icon: 'file-directory', value: 'repo' }],
    strikethrough: true,
  },
  // both lines at once, which share one attribute rather than one replacing
  // the other
  'underlined-struck': {
    items: [{ value: 'react-toolkit' }],
    underline: true,
    strikethrough: true,
  },
  // bold and underlined, measured against the bold face's own metrics
  'bold-underlined': {
    items: [{ value: 'react-toolkit' }],
    bold: true,
    underline: true,
  },
  // a step lighter than bold: the regular face outlined in its own colour,
  // measured against the regular metrics since that is how it advances
  semibold: {
    items: [{ icon: 'git-commit', value: '370' }, { value: 'react-toolkit' }],
    semibold: true,
  },
  // the outline scales with the text, so a larger size draws a thicker one
  'font-arial-semibold': {
    items: [{ value: 'Bike Ride Tracker' }],
    height: 28,
    font: 'arial',
    semibold: true,
  },
  // spaced letters, measured into the pill: one gap between each pair of
  // characters, so the text stays centred rather than trailing a gap
  'letter-spacing': {
    items: [{ icon: 'git-commit', value: '370' }, { value: 'react-toolkit' }],
    letterSpacing: 1.5,
  },
  // another face entirely: its own advance widths set the pill's width and
  // its own cap height sets the baseline, so this pins both
  'font-arial': {
    items: [{ icon: 'git-commit', value: '370' }, { value: 'react-toolkit' }],
    font: 'arial',
  },
  // the bold face of a non-default font, which is measured separately again
  'font-times-bold': {
    items: [{ value: 'Bike Ride Tracker' }],
    font: 'times',
    bold: true,
  },
  // text set larger than the box would give it, which leaves the icons and
  // the padding where they were
  'font-size': {
    items: [{ icon: 'git-commit', value: '370' }, { value: 'bigger' }],
    height: 30,
    padY: 0,
    font: 'arial',
    fontSize: 24,
  },
  // emoji, which the reader's own font draws: one advance each however many
  // code points they are built from — a variation selector, a joined pair
  emoji: {
    items: [{ value: '🖥️ Core Development' }, { icon: 'star', value: '👨‍💻' }],
    height: 24,
    padY: 0,
    font: 'arial',
    fontSize: 20,
  },
  // an icon on its own, beside a pair and a value alone, so the fixture pins
  // all three forms and the gap an icon with no value does not take
  'icon-only': {
    items: [
      { icon: 'shield-check' },
      { icon: 'star', value: '9' },
      { value: 'ready' },
    ],
  },
  // the same shapes drawn with brand marks, which are 24x24 where an octicon
  // is 16x16, so this pins that they scale to the same box
  'brand-icons': {
    items: [
      { icon: 'typescript' },
      { icon: 'react', value: '19' },
      { icon: 'cloudflareworkers' },
    ],
    color: 'none',
    iconColor: '8B949E',
    height: 20,
    padY: 0,
  },
  // markup in a value has to come out escaped, not rendered
  'escaped-value': {
    items: [{ icon: 'tag', value: '<b>&"' }],
  },
  // the most items the route will accept, each a different width
  'six-items': {
    items: [
      { icon: 'git-commit', value: '999999999999' },
      { icon: 'git-pull-request', value: '1.2M' },
      { icon: 'star', value: '0' },
      { icon: 'repo-forked', value: '42' },
      { icon: 'issue-opened', value: '7' },
      { icon: 'tag', value: 'v10.0.0' },
    ],
  },
} satisfies Record<string, BadgeOptions>
