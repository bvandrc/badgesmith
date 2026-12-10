import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, test } from 'node:test'
import { objectEntries } from 'ts-extras'

import { SAMPLE_INPUT, TEST_FIXTURE_INPUTS } from '../__fixtures__/inputs.ts'
import { getIcon } from '../icons.ts'
import {
  BASE_HEIGHT,
  type BadgeItem,
  renderBadge,
  TRANSPARENT,
} from '../render.ts'

const read = (path: string) =>
  readFileSync(new URL(path, import.meta.url), 'utf8')

const round = (n: number) => Number(n.toFixed(2))

const buildStaleMessage = (file: string) =>
  `${file} differs — run \`pnpm gen:svg\` if the change is intended`

const getWidth = (svg: string) =>
  Number(svg.match(/^<svg[^>]*width="([\d.]+)"/)?.[1])

describe('renderBadge', () => {
  describe('committed SVGs', () => {
    // one test per input, so a failure names the file that moved rather than
    // stopping at the first one
    for (const [name, options] of objectEntries(TEST_FIXTURE_INPUTS)) {
      test(`renders the ${name} fixture byte for byte`, () => {
        assert.equal(
          `${renderBadge(options)}\n`,
          read(`../__fixtures__/${name}.svg`),
          buildStaleMessage(`${name}.svg`)
        )
      })
    }

    // the README's image is generated too, so it is pinned the same way
    test('renders sample.svg byte for byte', () => {
      assert.equal(
        `${renderBadge(SAMPLE_INPUT)}\n`,
        read('../../sample.svg'),
        buildStaleMessage('sample.svg')
      )
    })
  })

  test('renders one pill holding every icon and value', () => {
    // values deliberately not SAMPLE_INPUT's, so nobody reads this as a test
    // of the pinned sample and unifies the two
    const svg = renderBadge({
      items: [
        { icon: 'git-commit', value: '128' },
        { icon: 'git-pull-request', value: '45' },
      ],
    })
    assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/)
    assert.equal(svg.match(/<rect /g)?.length, 1, 'a single background pill')
    assert.equal(
      svg.match(/<g fill="#8B949E"/g)?.length,
      2,
      'both icons tinted'
    )
    assert.match(svg, />128</)
    assert.match(svg, />45</)
    assert.match(svg, /aria-label="128 git-commit, 45 git-pull-request"/)
  })

  test('references nothing external, which the image proxy forbids', () => {
    const svg = renderBadge({ items: [{ icon: 'star', value: '12' }] })
    assert.doesNotMatch(svg, /<script|xlink:href|<image|@import|url\(/)
  })

  test('width grows with the number of characters', () => {
    const widths = ['7', '370', '12345'].map((value) =>
      getWidth(renderBadge({ items: [{ icon: 'git-commit', value }] }))
    )
    assert.ok(widths[0] < widths[1], `${widths[0]} < ${widths[1]}`)
    assert.ok(widths[1] < widths[2], `${widths[1]} < ${widths[2]}`)
    // every digit is one advance wide, so the growth is linear
    assert.ok(
      Math.abs((widths[2] - widths[1]) / 2 - (widths[1] - widths[0]) / 2) < 0.01
    )
  })

  test('scales with height', () => {
    const ITEMS = [{ icon: 'git-commit', value: '370' }] satisfies BadgeItem[]
    assert.ok(
      getWidth(renderBadge({ items: ITEMS, height: 40 })) >
        getWidth(renderBadge({ items: ITEMS, height: 20 }))
    )
    assert.match(renderBadge({ items: ITEMS, height: 18 }), /height="18"/)
  })

  test('a wide icon advances by its own width, undistorted', () => {
    // logo-github's viewBox is 49x16, so it must take far more room than a
    // square icon and still scale uniformly
    const wide = renderBadge({ items: [{ icon: 'logo-github', value: '1' }] })
    const square = renderBadge({ items: [{ icon: 'star', value: '1' }] })
    assert.ok(
      getWidth(wide) > getWidth(square) + 20,
      `${getWidth(wide)} should far exceed ${getWidth(square)}`
    )
    const scale = wide.match(/scale\(([\d.]+)\)/)?.[1]
    assert.equal(scale, square.match(/scale\(([\d.]+)\)/)?.[1], 'uniform scale')
  })

  test('draws no background at all when the color is TRANSPARENT', () => {
    const ITEMS = [{ icon: 'star', value: '1' }] satisfies BadgeItem[]
    assert.ok(renderBadge({ items: ITEMS }).includes('<rect'))
    const svg = renderBadge({ items: ITEMS, color: TRANSPARENT })
    assert.ok(!svg.includes('<rect'), svg)
    // the badge loses its background, not its contents
    assert.ok(svg.includes('<text'))
    assert.ok(svg.includes('<g fill='))
  })

  test('trimming the padding grows the contents, it does not crop the pill', () => {
    const ITEMS = [{ icon: 'star', value: '12' }] satisfies BadgeItem[]
    const getSizes = (svg: string) => ({
      font: svg.match(/font-size="([\d.]+)"/)?.[1],
      icon: svg.match(/scale\(([\d.]+)\)/)?.[1],
      width: svg.match(/width="([\d.]+)"/)?.[1],
    })
    const full = getSizes(renderBadge({ items: ITEMS }))
    // six fewer pixels of box, the padding the default leaves, so the
    // contents come out the same size in a shorter pill
    const trimmed = getSizes(renderBadge({ items: ITEMS, height: 14, padY: 0 }))
    assert.deepEqual(trimmed, full)
  })

  test('iconSide=right swaps the pair without resizing the badge', () => {
    const ITEMS = [
      { icon: 'star', value: '12' },
      { icon: 'tag', value: 'v1' },
    ] satisfies BadgeItem[]
    const left = renderBadge({ items: ITEMS })
    const right = renderBadge({ items: ITEMS, iconSide: 'right' })

    const getDrawOrder = (svg: string) =>
      [...svg.matchAll(/<(g|text)\b/g)].map((m) => m[1]).join(' ')
    assert.equal(getDrawOrder(left), 'g text g text')
    assert.equal(getDrawOrder(right), 'text g text g')

    // the pair occupies the same run either way, so the box cannot move.
    // Only the boundary inside the pair does, since an icon and its value
    // are not the same width.
    assert.equal(getWidth(right), getWidth(left))
  })

  test('a value with no icon draws none, and takes no room for one', () => {
    const withIcon = renderBadge({ items: [{ icon: 'star', value: '12' }] })
    const alone = renderBadge({ items: [{ value: '12' }] })

    assert.match(withIcon, /<g fill=/)
    assert.doesNotMatch(alone, /<g fill=/)
    assert.match(alone, /<text /)

    // narrower by the icon and the gap that followed it, not merely by the
    // icon: an absent icon leaves no space behind
    const star = getIcon('star')
    const iconWidth = (star.width / star.height) * 14
    assert.equal(getWidth(alone), round(getWidth(withIcon) - iconWidth - 4))
  })

  test('iconScale shrinks the icon, and keeps it on the middle', () => {
    const ITEMS = [{ icon: 'star', value: '12' }] satisfies BadgeItem[]
    const getIconPlacement = (svg: string) => {
      const m = svg.match(/translate\([\d.]+ ([\d.]+)\) scale\(([\d.]+)\)/)
      return { y: Number(m?.[1]), scale: Number(m?.[2]) }
    }
    const full = getIconPlacement(renderBadge({ items: ITEMS }))
    const half = getIconPlacement(renderBadge({ items: ITEMS, iconScale: 0.5 }))

    assert.equal(half.scale, full.scale / 2)
    // narrower, by the width the icon gave up
    assert.ok(
      getWidth(renderBadge({ items: ITEMS, iconScale: 0.5 })) <
        getWidth(renderBadge({ items: ITEMS }))
    )

    // each is drawn half of its own leftover height from the top, so the
    // height it occupies is what its offset implies — and that halves with
    // it, which is what keeps the icon's middle on the badge's
    const getDrawnHeight = (y: number) => BASE_HEIGHT - 2 * y
    assert.equal(getDrawnHeight(half.y), getDrawnHeight(full.y) / 2)
  })

  test('underline draws a bar under each value, as long as the value', () => {
    const ITEMS = [
      { icon: 'star', value: '12' },
      { value: 'v1.0' },
    ] satisfies BadgeItem[]
    const plain = renderBadge({ items: ITEMS })
    const lined = renderBadge({ items: ITEMS, underline: true })
    const getBars = (svg: string) =>
      [
        ...svg.matchAll(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)"/g),
      ].map(([, x, y, width]) => ({
        x: Number(x),
        y: Number(y),
        width: Number(width),
      }))
    const getTexts = (svg: string) =>
      [...svg.matchAll(/<text x="([\d.]+)" y="([\d.]+)"/g)].map(([, x, y]) => ({
        x: Number(x),
        y: Number(y),
      }))

    // drawn, not left to the font's own placement, which sits tight under
    // the letters
    assert.equal(lined.match(/text-decoration/g), null)
    const bars = getBars(lined)
    const texts = getTexts(lined)
    assert.equal(bars.length, 2, 'one bar for every value')
    for (const [index, bar] of bars.entries()) {
      // starts where its value does, and sits clear of the baseline
      assert.equal(bar.x, texts[index].x)
      assert.ok(bar.y > texts[index].y + 1, `bar at ${bar.y} hugs the text`)
    }

    // as long as the value measures, letter spacing included but not the gap
    // after the last letter, so the line stops where the text does
    const spaced = getBars(
      renderBadge({ items: ITEMS, underline: true, letterSpacing: 2 })
    )
    // three gaps between the four characters of "v1.0"
    assert.equal(round(spaced[1].width - bars[1].width), 6)

    // still costs no width
    assert.equal(getWidth(lined), getWidth(plain))
  })

  test('underline thickens with the weight of the text above it', () => {
    const ITEMS = [{ value: 'react-toolkit' }] satisfies BadgeItem[]
    const getThickness = (svg: string) =>
      Number(
        svg.match(
          /<rect x="[\d.]+" y="[\d.]+" width="[\d.]+" height="([\d.]+)"/
        )?.[1]
      )
    const getBottom = (svg: string) => {
      const [, y, height] =
        svg.match(
          /<rect x="[\d.]+" y="([\d.]+)" width="[\d.]+" height="([\d.]+)"/
        ) ?? []
      return round(Number(y) + Number(height))
    }
    const regular = renderBadge({ items: ITEMS, underline: true })
    const semibold = renderBadge({
      items: ITEMS,
      underline: true,
      semibold: true,
    })
    const bold = renderBadge({ items: ITEMS, underline: true, bold: true })

    assert.ok(getThickness(regular) < getThickness(semibold))
    assert.ok(getThickness(semibold) < getThickness(bold))
    // a heavier line grows upward, so it still needs no more of the box;
    // within the hundredth each figure is rounded to
    for (const svg of [semibold, bold]) {
      assert.ok(round(Math.abs(getBottom(svg) - getBottom(regular))) <= 0.01)
    }
  })

  test('strikethrough crosses out the text without costing width', () => {
    const ITEMS = [
      { icon: 'star', value: '12' },
      { icon: 'tag', value: 'v1' },
    ] satisfies BadgeItem[]
    const plain = renderBadge({ items: ITEMS })
    const struck = renderBadge({ items: ITEMS, strikethrough: true })

    // every value, not just the first
    assert.equal(struck.match(/text-decoration="line-through"/g)?.length, 2)
    assert.equal(getWidth(struck), getWidth(plain))

    // with an underline too, both lines are drawn: the strikethrough by the
    // font, the underline as its own bar
    const both = renderBadge({
      items: ITEMS,
      underline: true,
      strikethrough: true,
    })
    assert.equal(both.match(/text-decoration="line-through"/g)?.length, 2)
    assert.equal(both.match(/<rect /g)?.length, 3, 'background and two bars')
  })

  test('bold marks every value, and is measured against its own face', () => {
    const ITEMS = [
      { icon: 'star', value: '12' },
      { icon: 'tag', value: 'v1' },
    ] satisfies BadgeItem[]
    const plain = renderBadge({ items: ITEMS })
    const heavy = renderBadge({ items: ITEMS, bold: true })

    assert.equal(plain.match(/font-weight/g), null)
    assert.equal(heavy.match(/font-weight="bold"/g)?.length, 2)

    // the bold face advances further, so the pill has to be wider — the
    // whole point of carrying a second table rather than reusing the first
    assert.ok(
      getWidth(heavy) > getWidth(plain),
      `${getWidth(heavy)} should exceed ${getWidth(plain)}`
    )
  })

  test('semibold outlines every value in its own colour, at no width', () => {
    const ITEMS = [
      { icon: 'star', value: '12' },
      { icon: 'tag', value: 'v1' },
    ] satisfies BadgeItem[]
    const plain = renderBadge({ items: ITEMS })
    const semi = renderBadge({ items: ITEMS, semibold: true, textColor: 'abc' })

    // the regular face thickened, not a font-weight a reader's system would
    // resolve to bold, since none of the families has a semibold face
    assert.equal(semi.match(/font-weight/g), null)
    assert.equal(
      semi.match(/fill="#abc" stroke="#abc" stroke-width="0.31"/g)?.length,
      2
    )
    // every glyph advances as the regular one does
    assert.equal(getWidth(semi), getWidth(plain))

    // the outline follows the text's size, so it reads the same when larger
    const large = renderBadge({ items: ITEMS, semibold: true, fontSize: 22 })
    assert.match(large, /stroke-width="0.61"/)
  })

  test('letterSpacing spaces every value, and widens the pill to match', () => {
    const ITEMS = [
      { icon: 'star', value: '12' },
      { value: 'v1.0' },
    ] satisfies BadgeItem[]
    const plain = renderBadge({ items: ITEMS })
    const spaced = renderBadge({ items: ITEMS, letterSpacing: 1.5 })

    // left out when unset, so existing badges keep their bytes
    assert.equal(plain.match(/letter-spacing/g), null)
    assert.equal(spaced.match(/letter-spacing="1.5"/g)?.length, 2)
    // one gap between each pair of characters: 1 in "12", 3 in "v1.0"
    assert.equal(round(getWidth(spaced) - getWidth(plain)), 6)
  })

  test('font draws in that face, and measures against its own metrics', () => {
    const ITEMS = [{ value: 'react-toolkit' }] satisfies BadgeItem[]
    const verdana = renderBadge({ items: ITEMS })
    const arial = renderBadge({ items: ITEMS, font: 'arial' })

    assert.match(verdana, /font-family="Verdana,DejaVu Sans,sans-serif"/)
    // the clone carrying the same advance widths is named before the generic,
    // so a reader without Arial still gets the metrics the table holds
    assert.match(
      arial,
      /font-family="Arial,Liberation Sans,Helvetica,sans-serif"/
    )
    // the pill is sized to the face it is drawn in, not to the default's
    assert.ok(
      getWidth(arial) < getWidth(verdana),
      `expected arial (${getWidth(arial)}) to measure narrower than verdana (${getWidth(verdana)})`
    )
  })

  test('font centres the text on its own cap height', () => {
    const ITEMS = [{ value: '370' }] satisfies BadgeItem[]
    const getBaseline = (svg: string) =>
      Number(svg.match(/<text[^>]*y="([\d.]+)"/)?.[1])

    // the baseline sits half a cap height below the middle of the box, so a
    // face whose capitals are shorter puts it nearer that middle
    const verdana = getBaseline(renderBadge({ items: ITEMS }))
    const times = getBaseline(renderBadge({ items: ITEMS, font: 'times' }))
    assert.ok(
      times < verdana,
      `expected times (${times}) to sit above verdana's baseline (${verdana})`
    )
    assert.ok(times > BASE_HEIGHT / 2, 'baseline should stay below the middle')
  })

  test('fontSize sets the text alone, leaving the box and its icons', () => {
    const ITEMS = [{ icon: 'star', value: 'abc' }] satisfies BadgeItem[]
    const base = renderBadge({ items: ITEMS, height: 30, padY: 0 })
    const bigger = renderBadge({
      items: ITEMS,
      height: 30,
      padY: 0,
      fontSize: 24,
    })

    const getFontSize = (svg: string) =>
      Number(svg.match(/font-size="([\d.]+)"/)?.[1])
    assert.equal(getFontSize(bigger), 24)
    assert.ok(
      getFontSize(base) < 24,
      'the box would otherwise set a smaller size'
    )

    // the icon follows the box, not the text, so a badge keeps the
    // proportions of the ones it sits beside
    const getIconScale = (svg: string) => svg.match(/scale\(([\d.]+)\)/)?.[1]
    assert.equal(getIconScale(bigger), getIconScale(base))
    // larger text needs more room, so the pill grows with it
    assert.ok(getWidth(bigger) > getWidth(base))
  })

  test('an icon with no value takes no room for text, nor the gap', () => {
    const icon = getIcon('star')
    const alone = renderBadge({ items: [{ icon: 'star' }] })
    const paired = renderBadge({ items: [{ icon: 'star', value: '9' }] })

    // the icon is drawn, and nothing else is
    assert.match(alone, /<g fill=/)
    assert.doesNotMatch(alone, /<text/)
    // and the badge is only as wide as the icon plus the pill's own ends
    const scale = BASE_HEIGHT / 20
    assert.equal(
      getWidth(alone),
      round(6 * scale * 2 + (icon.width * (14 * scale)) / icon.height)
    )
    assert.ok(
      getWidth(alone) < getWidth(paired),
      'a value and the gap before it should both cost width'
    )
    // and the badge reads as the icon it shows
    assert.match(alone, /aria-label="star"/)
  })

  test('escapes values rather than emitting raw markup', () => {
    const svg = renderBadge({ items: [{ icon: 'tag', value: '<b>&"' }] })
    assert.doesNotMatch(svg, /<b>/)
    assert.match(svg, /&#60;b&#62;&#38;&#34;/)
  })
})
