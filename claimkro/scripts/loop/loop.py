#!/usr/bin/env python3
"""The loop figure, drawn from the register payload.

One drawing function, two axis orientations, two themes. The horizontal cut puts
weeks on x and money on y; the vertical cut swaps the two. Every mark is placed
through the axis object, so the two files cannot disagree about the data, and a
new sweep only means a new register.json.

    python3 loop.py            # loop-1440.svg, loop-1440-paper.svg, loop-390.svg
"""
import json, re
from dataclasses import dataclass

THEMES = {
    "ink":   {"fg": "#FAF9F4", "deficit": "#E06B57"},
    "paper": {"fg": "#141312", "deficit": "#B03A2E"},
}

def inr(n):
    s = str(int(round(n)))
    if len(s) <= 3:
        return s
    head, tail = s[:-3], s[-3:]
    parts = []
    while len(head) > 2:
        parts.insert(0, head[-2:])
        head = head[:-2]
    if head:
        parts.insert(0, head)
    return ",".join(parts) + "," + tail

@dataclass
class Axis:
    w: int; h: int
    x0: float; x1: float; y0: float; y1: float
    m_min: float; m_max: float
    weeks: int
    swap: bool

    def money(self, v):
        t = (v - self.m_min) / (self.m_max - self.m_min)
        a, b = (self.x0, self.x1) if self.swap else (self.y1, self.y0)
        return a + t * (b - a)

    def week(self, k):
        t = (k - 1) / max(1, self.weeks - 1)
        a, b = (self.y0, self.y1) if self.swap else (self.x0, self.x1)
        return a + t * (b - a)

    def box(self, wf, wt, mf, mt):
        a, b = self.week(wf), self.week(wt)
        c, d = self.money(mf), self.money(mt)
        if self.swap:
            return (min(c, d), min(a, b), abs(c - d), abs(b - a))
        return (min(a, b), min(c, d), abs(b - a), abs(c - d))

def draw(p, ax, theme="ink"):
    t = THEMES[theme]
    reg, cover = p["register"]["value"], p["cover"]
    carried, raised = p["carried"], p["raised"]
    weeks, loss = p["weeks"], p["loss_week"]
    S = []
    a = S.append
    a(f'<svg xmlns="http://www.w3.org/2000/svg" width="{ax.w}" height="{ax.h}" '
      f'viewBox="0 0 {ax.w} {ax.h}" fill="none" style="color:{t["fg"]};--deficit:{t["deficit"]}">')
    a('<defs><pattern id="gap" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">'
      '<line x1="0" y1="0" x2="0" y2="7" stroke="var(--deficit)" stroke-opacity=".26"/></pattern></defs>')

    # what is covered: a faint block from zero, so the gap reads as a slice of a whole
    cx, cy, cw, ch = ax.box(1, weeks, 0, cover)
    a(f'<rect x="{cx:.1f}" y="{cy:.1f}" width="{cw:.1f}" height="{ch:.1f}" fill="currentColor" fill-opacity=".028"/>')
    # the gap: the only colour in the drawing
    bx, by, bw, bh = ax.box(1, weeks, cover, reg)
    a(f'<rect x="{bx:.1f}" y="{by:.1f}" width="{bw:.1f}" height="{bh:.1f}" fill="url(#gap)"/>')
    a(f'<rect x="{bx:.1f}" y="{by:.1f}" width="{bw:.1f}" height="{bh:.1f}" stroke="var(--deficit)" stroke-opacity=".5"/>')

    # the two edges of the gap
    for v in (cover, reg):
        if ax.swap:
            a(f'<path d="M{ax.money(v):.1f} {ax.week(1):.1f} V{ax.week(weeks):.1f}" stroke="currentColor" stroke-opacity=".75"/>')
        else:
            a(f'<path d="M{ax.week(1):.1f} {ax.money(v):.1f} H{ax.week(weeks):.1f}" stroke="currentColor" stroke-opacity=".75"/>')

    # the week rail
    if not ax.swap:
        ry = ax.y1 + 30
        a(f'<path d="M{ax.x0} {ry} H{ax.x1}" stroke="currentColor" stroke-opacity=".4"/>')
        for k in range(1, weeks + 1):
            a(f'<path d="M{ax.week(k):.1f} {ry} v-5" stroke="currentColor" stroke-opacity=".4"/>')
        a(f'<text x="{ax.x0-14}" y="{ry+4}" font-family="Geist Mono,monospace" font-size="9" fill="currentColor" fill-opacity=".5" text-anchor="end">WEEK</text>')
    else:
        a(f'<path d="M{ax.x0-16} {ax.y0} V{ax.y1}" stroke="currentColor" stroke-opacity=".4"/>')
        for k in range(1, weeks + 1):
            a(f'<path d="M{ax.x0-16} {ax.week(k):.1f} h5" stroke="currentColor" stroke-opacity=".4"/>')
            a(f'<text x="{ax.x0-24}" y="{ax.week(k)+3:.1f}" font-family="Geist Mono,monospace" font-size="7" fill="currentColor" fill-opacity=".45" text-anchor="end">{k}</text>')

    # the raised sum insured, which starts after the loss and not at it
    if not ax.swap:
        xr, yr = ax.x1, ax.money(raised)
        a(f'<path d="M{ax.x1:.1f} {ax.money(reg):.1f} V{yr:.1f} H{ax.w-12:.1f}" stroke="currentColor" stroke-opacity=".55"/>')
        a(f'<text x="{ax.w-12}" y="{yr-20:.1f}" font-family="Geist Mono,monospace" font-size="8" fill="currentColor" fill-opacity=".45" text-anchor="end">starts after 15 days</text>')
        a(f'<text x="{ax.w-12}" y="{yr-7:.1f}" font-family="Geist Mono,monospace" font-size="9" fill="currentColor" fill-opacity=".85" text-anchor="end">Raised to Rs {inr(raised)}</text>')
    else:
        xr, yb = ax.money(raised), ax.week(loss) + 34
        a(f'<path d="M{ax.money(reg):.1f} {ax.week(loss):.1f} H{xr:.1f} V{yb:.1f}" stroke="currentColor" stroke-opacity=".55"/>')
        a(f'<text x="{xr:.1f}" y="{yb+14:.1f}" font-family="Geist Mono,monospace" font-size="8" fill="currentColor" fill-opacity=".55" text-anchor="end">starts after 15 days</text>')

    # labels
    if not ax.swap:
        a(f'<text x="{ax.x0+8}" y="{ax.money(reg)-9:.1f}" font-family="Geist Mono,monospace" font-size="9" fill="currentColor" fill-opacity=".85">Rs {inr(reg)}, the register at the loss</text>')
        a(f'<text x="{ax.x0+8}" y="{ax.money(cover)-8:.1f}" font-family="Geist Mono,monospace" font-size="9" fill="currentColor" fill-opacity=".8">Cover bought, Rs {inr(cover)}</text>')
        a(f'<text x="{ax.x0+8}" y="{(ax.money(0)+ax.money(cover))/2+4:.1f}" font-family="Geist Mono,monospace" font-size="8" fill="currentColor" fill-opacity=".35">covered</text>')
        a(f'<text x="{(ax.x0+ax.x1)/2:.1f}" y="{(ax.money(cover)+ax.money(reg))/2+4:.1f}" font-family="Geist Mono,monospace" font-size="10" fill="var(--deficit)" text-anchor="middle">Rs {inr(carried)} carried</text>')
        a(f'<text x="{ax.x1-8:.1f}" y="{ax.money(reg)-9:.1f}" font-family="Geist Mono,monospace" font-size="8" fill="currentColor" fill-opacity=".5" text-anchor="end">range Rs {inr(p["register"]["range_low"])} to Rs {inr(p["register"]["range_high"])}</text>')
    else:
        a(f'<text x="{ax.money(cover)-5:.1f}" y="{ax.y0-34:.1f}" font-family="Geist Mono,monospace" font-size="8" fill="currentColor" fill-opacity=".8" text-anchor="end">cover {inr(cover)}</text>')
        a(f'<text x="{ax.money(reg)+5:.1f}" y="{ax.y0-34:.1f}" font-family="Geist Mono,monospace" font-size="8" fill="currentColor" fill-opacity=".85">register {inr(reg)}</text>')
        a(f'<text x="{ax.x1:.1f}" y="{ax.y0-16:.1f}" font-family="Geist Mono,monospace" font-size="8" fill="currentColor" fill-opacity=".55" text-anchor="end">raised {inr(raised)}, after 15 days</text>')
        a(f'<text x="{ax.money(0)+6:.1f}" y="{(ax.y0+ax.y1)/2:.1f}" font-family="Geist Mono,monospace" font-size="7" fill="currentColor" fill-opacity=".35">covered</text>')
        cyc = (ax.week(3) + ax.week(8)) / 2
        a(f'<text transform="translate({(ax.money(cover)+ax.money(reg))/2+3:.1f} {cyc:.1f}) rotate(-90)" font-family="Geist Mono,monospace" font-size="8" fill="var(--deficit)" text-anchor="middle">Rs {inr(carried)} carried</text>')

    # the loss
    if not ax.swap:
        a(f'<path d="M{ax.x1:.1f} {ax.y1+30} V{ax.money(cover):.1f}" stroke="currentColor" stroke-opacity=".35" stroke-dasharray="3 3"/>')
        a(f'<text x="{ax.x1:.1f}" y="{ax.y1+48}" font-family="Geist Mono,monospace" font-size="8" fill="currentColor" fill-opacity=".75" text-anchor="end">LOSS, {p["as_of"]}</text>')
    else:
        a(f'<path d="M{ax.x0-16} {ax.week(loss):.1f} H{ax.money(reg):.1f}" stroke="currentColor" stroke-opacity=".45" stroke-dasharray="3 3"/>')
        a(f'<text x="{ax.x0+2}" y="{ax.week(loss)+19:.1f}" font-family="Geist Mono,monospace" font-size="8" fill="currentColor" fill-opacity=".75">LOSS, {p["as_of"]}</text>')

    # the pack, and the loop back to week one
    if not ax.swap:
        pw, ph = 104, 40
        px, py = ax.x1 - pw, ax.y1 + 66
        a(f'<rect x="{px:.1f}" y="{py:.1f}" width="{pw}" height="{ph}" fill="currentColor" fill-opacity=".045" stroke="currentColor" stroke-opacity=".45"/>')
        for k in range(3):
            a(f'<path d="M{px+8:.1f} {py+9+k*8:.1f} H{px+pw-10:.1f}" stroke="currentColor" stroke-opacity=".3"/>')
        a(f'<rect x="{px+pw-22:.1f}" y="{py+4:.1f}" width="11" height="11" stroke="var(--deficit)" stroke-opacity=".85" transform="rotate(-4 {px+pw-16.5:.1f} {py+9.5:.1f})"/>')
        a(f'<text x="{px-14:.1f}" y="{py+14:.1f}" font-family="Geist Mono,monospace" font-size="9" fill="currentColor" fill-opacity=".8" text-anchor="end">Evidence pack, sealed {p["pack"]["sealed_at"]}</text>')
        a(f'<text x="{px-14:.1f}" y="{py+28:.1f}" font-family="Geist Mono,monospace" font-size="9" fill="currentColor" fill-opacity=".5" text-anchor="end">to the surveyor, and the insurer decides</text>')
        ly = py + ph + 36
        a(f'<path d="M{px:.1f} {ly} H{ax.x0}" stroke="currentColor" stroke-opacity=".35"/>')
        a(f'<path d="M{ax.x0} {ly} v-9" stroke="currentColor" stroke-opacity=".35"/>')
        a(f'<text x="{(px+ax.x0)/2:.1f}" y="{ly-8}" font-family="Geist Mono,monospace" font-size="9" fill="currentColor" fill-opacity=".5" text-anchor="middle">the register continues. Next sweep in {p["next_sweep_days"]} days</text>')
    else:
        pw, ph = 84, 32
        px, py = ax.x0 - 12, ax.y1 + 74
        a(f'<rect x="{px:.1f}" y="{py:.1f}" width="{pw}" height="{ph}" fill="currentColor" fill-opacity=".045" stroke="currentColor" stroke-opacity=".45"/>')
        for k in range(3):
            a(f'<path d="M{px+8:.1f} {py+9+k*7:.1f} H{px+pw-10:.1f}" stroke="currentColor" stroke-opacity=".3"/>')
        a(f'<rect x="{px+pw-20:.1f}" y="{py+4:.1f}" width="11" height="11" stroke="var(--deficit)" stroke-opacity=".85" transform="rotate(-4 {px+pw-14.5:.1f} {py+9.5:.1f})"/>')
        a(f'<text x="{px+pw+12:.1f}" y="{py+13:.1f}" font-family="Geist Mono,monospace" font-size="8" fill="currentColor" fill-opacity=".8">Evidence pack, sealed {p["pack"]["sealed_at"]}</text>')
        a(f'<text x="{px+pw+12:.1f}" y="{py+25:.1f}" font-family="Geist Mono,monospace" font-size="8" fill="currentColor" fill-opacity=".5">to the surveyor, and the insurer decides</text>')
        ly = py + ph
        a(f'<path d="M{px:.1f} {ly} H{ax.x0-42} V{ax.week(1):.1f}" stroke="currentColor" stroke-opacity=".35"/>')
        a(f'<path d="M{ax.x0-42} {ax.week(1):.1f} h8" stroke="currentColor" stroke-opacity=".35"/>')
        a(f'<text transform="translate({ax.x0-48} {(ly+ax.week(1))/2:.1f}) rotate(-90)" font-family="Geist Mono,monospace" font-size="8" fill="currentColor" fill-opacity=".45" text-anchor="middle">next sweep in {p["next_sweep_days"]} days</text>')

    a('</svg>')
    return "\n".join(S)

def rescale(svg, scale):
    """Print needs strokes in points, not device pixels: a 1px hairline at 174mm
    wide is 0.37pt, which most printers drop. Scale every stroke by one factor."""
    if scale == 1:
        return svg
    svg = re.sub(r'stroke-width="([\d.]+)"', lambda m: 'stroke-width="%.2f"' % (float(m.group(1)) * scale), svg)
    i = svg.index('>') + 1
    j = svg.rindex('</svg>')
    return svg[:i] + f'<g stroke-width="{scale}">' + svg[i:j] + '</g>' + svg[j:]

def main():
    p = json.load(open("register.json"))
    top = max(p["raised"], p["register"]["range_high"]) * 1.08
    hz = Axis(w=1336, h=470, x0=96, x1=1180, y0=52, y1=300, m_min=0, m_max=top, weeks=p["weeks"], swap=False)
    vt = Axis(w=358, h=480, x0=58, x1=300, y0=64, y1=330, m_min=0, m_max=top, weeks=p["weeks"], swap=True)
    open("loop-1440.svg", "w").write(draw(p, hz, "ink"))
    open("loop-1440-paper.svg", "w").write(draw(p, hz, "paper"))
    open("loop-1440-paper-print.svg", "w").write(rescale(draw(p, hz, "paper"), 1.5))
    open("loop-390.svg", "w").write(draw(p, vt, "ink"))
    print("register", inr(p["register"]["value"]), "| cover", inr(p["cover"]),
          "| carried", inr(p["carried"]), "| raised", inr(p["raised"]))

if __name__ == "__main__":
    main()
