// The backdrop: a flat, layered dusk landscape. Pink sky (from the body gradient), a pale sun and moon,
// Mount Fuji, ridges, a lakeside pagoda with lit windows and cherry trees. Static and deterministic;
// colours come from CSS variables so the day and dusk themes share one drawing (see styles.css, .land).
// viewBox 1600x900; anchored to the bottom centre so phones keep Fuji, the pagoda and the left tree.

const rng = (seed: number) => () => (seed = (seed * 9301 + 49297) % 233280) / 233280

/** A blossom canopy: overlapping discs, dark at the back, light on top-left for a lit edge. */
function Canopy({ cx, cy, rx, ry, n, seed }: { cx: number; cy: number; rx: number; ry: number; n: number; seed: number }) {
  const r = rng(seed)
  const dots = Array.from({ length: n }, () => {
    const a = r() * Math.PI * 2, d = Math.sqrt(r())
    return [cx + Math.cos(a) * rx * d, cy + Math.sin(a) * ry * d, 14 + r() * 26] as const
  })
  return (
    <g>
      {dots.map(([x, y, s], i) => <circle key={`d${i}`} cx={x} cy={y + 6} r={s} className="bl-deep" />)}
      {dots.map(([x, y, s], i) => i % 3 !== 2 && <circle key={`m${i}`} cx={x - 3} cy={y - 2} r={s * 0.8} className="bl-mid" />)}
      {dots.map(([x, y, s], i) => i % 2 === 0 && <circle key={`l${i}`} cx={x - 8} cy={y - 9} r={s * 0.45} className="bl-light" />)}
    </g>
  )
}

const FUJI = 'M330 650 C520 520 680 300 760 185 L800 165 L845 190 C930 310 1090 520 1300 650 Z'

export default function Landscape() {
  return (
    <svg className="land" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice">
      <defs>
        <linearGradient id="ld-fuji" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" className="st-fuji-top" />
          <stop offset="1" className="st-fuji-base" />
        </linearGradient>
        <linearGradient id="ld-lake" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" className="st-lake-top" />
          <stop offset="1" className="st-lake-bottom" />
        </linearGradient>
        <radialGradient id="ld-glow">
          <stop offset="0" className="st-glow" stopOpacity="0.55" />
          <stop offset="1" className="st-glow" stopOpacity="0" />
        </radialGradient>
        <clipPath id="ld-water"><rect x="0" y="700" width="1600" height="200" /></clipPath>
      </defs>

      {/* sky details */}
      <circle cx="965" cy="228" r="122" className="sun" />
      <circle cx="1190" cy="140" r="24" className="sun" />
      <g className="cloud">
        <path d="M60 160 Q300 128 560 168" strokeWidth="5" />
        <path d="M140 200 Q330 182 470 205" strokeWidth="3" />
        <path d="M1120 110 Q1340 88 1570 122" strokeWidth="5" />
        <path d="M1240 150 Q1390 136 1520 156" strokeWidth="3" />
        <path d="M600 260 Q690 248 780 262" strokeWidth="3" />
      </g>

      {/* far range */}
      <path className="far" d="M0 600 L120 545 L220 575 L340 525 L460 580 L560 560 L640 600 L980 600 L1080 560 L1200 590 L1320 540 L1440 575 L1600 545 L1600 720 L0 720 Z" />

      {/* Fuji: body, shaded right flank, snow cap with a jagged hem */}
      <path d={FUJI} fill="url(#ld-fuji)" />
      <path className="shade" d="M800 165 L845 190 C930 310 1090 520 1300 650 L905 650 C875 520 832 330 800 165 Z" />
      <path className="snow" d="M760 185 L800 165 L845 190 C875 233 905 275 935 318 L905 300 L885 332 L860 305 L835 348 L815 308 L790 352 L770 312 L745 342 L730 305 L703 328 C722 282 744 222 760 185 Z" />
      <path className="snow-shade" d="M800 165 L845 190 C875 233 905 275 935 318 L905 300 L885 332 L860 305 L835 348 L822 300 C814 250 807 200 800 165 Z" />

      {/* near ridges, a small snowy peak on the right */}
      <path className="mid" d="M0 650 L90 605 L170 628 L260 588 L380 640 L470 622 L580 676 L600 720 L0 720 Z" />
      <path className="mid" d="M1120 680 L1250 610 L1330 568 L1380 590 L1450 545 L1525 592 L1600 572 L1600 720 L1100 720 Z" />
      <path className="snow" d="M1427 558 L1450 545 L1475 562 L1462 570 L1450 560 L1440 571 Z" />

      {/* a distant town on the far shore */}
      <g className="town">
        {[[420, 676, 22, 24], [446, 668, 16, 32], [466, 682, 26, 18], [498, 664, 14, 36], [516, 678, 30, 22], [552, 686, 20, 14], [600, 680, 24, 20], [630, 688, 34, 12]]
          .map(([x, y, w, h], i) => <rect key={i} x={x} y={y} width={w} height={700 - y} />)}
      </g>
      <g className="town-lights">
        {[[426, 684], [452, 676], [452, 690], [502, 674], [504, 690], [524, 688], [606, 690]].map(([x, y], i) => <rect key={i} x={x} y={y} width="3" height="3" />)}
      </g>

      {/* lake, with Fuji mirrored faintly in it */}
      <rect x="0" y="700" width="1600" height="200" fill="url(#ld-lake)" />
      <g clipPath="url(#ld-water)" className="reflect">
        <path d={FUJI} transform="translate(0 1350) scale(1 -1)" fill="url(#ld-fuji)" />
      </g>
      <path className="shore" d="M0 700 L1600 700" />

      {/* pagoda: deck and stairs into the water, two storeys, upturned eaves, warm windows */}
      <ellipse cx="1140" cy="640" rx="230" ry="150" fill="url(#ld-glow)" />
      <g className="pagoda">
        <rect x="995" y="712" width="290" height="9" />
        {[1005, 1045, 1240, 1275].map((x) => <rect key={x} x={x} y="720" width="7" height="22" />)}
        <path d="M1000 721 L978 721 L955 760 L975 760 Z" />
        <rect x="1038" y="648" width="204" height="64" />
        <rect x="1072" y="568" width="136" height="44" />
        <path d="M982 640 Q1008 643 1030 628 L1065 600 L1215 600 L1250 628 Q1272 643 1298 640 Q1278 654 1252 650 L1028 650 Q1002 654 982 640 Z" />
        <path d="M1032 563 Q1054 566 1072 553 L1102 530 L1178 530 L1208 553 Q1226 566 1248 563 Q1230 575 1208 572 L1072 572 Q1050 575 1032 563 Z" />
        <rect x="1100" y="520" width="80" height="11" />
        <rect x="1137" y="486" width="6" height="36" />
        <path d="M1005 712 L1005 700 L1275 700 L1275 712" fill="none" strokeWidth="3" className="rail" />
      </g>
      <g className="window">
        <rect x="1050" y="659" width="180" height="40" />
        <rect x="1082" y="578" width="116" height="26" />
      </g>
      <g className="mullion">
        {[1080, 1110, 1140, 1170, 1200].map((x) => <rect key={x} x={x} y="659" width="3" height="40" />)}
        {[1110, 1140, 1170].map((x) => <rect key={x} x={x} y="578" width="3" height="26" />)}
      </g>
      <g className="glint">
        {[[1090, 760, 40], [1150, 772, 60], [1110, 790, 30], [1180, 800, 44], [1130, 818, 26], [1165, 836, 34], [900, 840, 22], [930, 856, 36], [880, 870, 18]]
          .map(([x, y, w], i) => <rect key={i} x={x} y={y} width={w} height="3" rx="1.5" />)}
      </g>

      {/* cherry trees */}
      <g className="trunk">
        <path d="M300 900 C310 820 300 720 318 640 C300 600 260 570 205 556" strokeWidth="26" />
        <path d="M318 640 C340 590 380 560 440 545" strokeWidth="18" />
        <path d="M312 690 C270 670 230 668 185 676" strokeWidth="12" />
        <path d="M330 600 C350 540 340 500 330 470" strokeWidth="11" />
        <path d="M1475 760 C1478 720 1470 690 1480 660 C1462 640 1440 632 1418 630" strokeWidth="13" />
        <path d="M1480 660 C1498 640 1520 630 1548 626" strokeWidth="9" />
      </g>
      <Canopy cx={320} cy={500} rx={230} ry={100} n={46} seed={11} />
      <Canopy cx={180} cy={640} rx={90} ry={45} n={12} seed={23} />
      <Canopy cx={1482} cy={610} rx={110} ry={55} n={18} seed={5} />

      {/* foreground rocks */}
      <path className="rock" d="M0 900 L0 770 L60 748 L150 776 L240 760 L330 796 L420 808 L490 846 L530 900 Z" />
      <path className="rock-top" d="M0 770 L60 748 L150 776 L240 760 L330 796 L420 808 L330 812 L240 778 L150 792 L60 764 L0 786 Z" />
      <path className="rock" d="M1600 900 L1600 775 L1530 784 L1440 822 L1390 862 L1365 900 Z" />
    </svg>
  )
}
