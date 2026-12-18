import type { Fx } from './tactics'

/** Stylized manga-sketchbook banner announcing tactics & checkmates cleanly over the board. */
export function FxBanner({ fx }: { fx: Fx & { prismatic?: boolean } }) {
  return (
    <div className={`fx-banner ${fx.prismatic ? 'prismatic' : ''}`} data-kind={fx.kind} style={{ ['--c' as string]: fx.color }}>
      <div className="t">{fx.title}</div>
      <div className="s">{fx.sub}</div>
    </div>
  )
}
