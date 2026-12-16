"""The UI map, generated from the links the pages actually carry.

Run order:
  1. node measure.js          crawls every route, splits body links from chrome
                              links, writes links-measured.json   (~26 seconds)
  2. python3 make_map.py      lays the figure out from that file and writes
                              public/ui-map.svg                   (~1 second)

Nothing in the layout is hand placed: lanes are the distance from the landing in
the measured link graph, boxes are sorted inside a lane, and every arrow is a
body link that exists on a rendered page. Links that only exist in the site
chrome are counted, not drawn, because a footer link is not a journey.

Two classes of finding are printed rather than tidied away: pages nothing links
to, and pages whose only inbound links are chrome links.
"""
import json
import os

SRC = '/downloads/arc/links-measured.json'
OUT = '/downloads/claimkro/claimkro/public/ui-map.svg'

INK = '#090D10'
BOX = '#121A1E'
EDGE = 'rgba(255,255,255,0.10)'
ACCENT = '#42F58D'
TEXT = '#F2F6F4'
TEXT2 = '#A9B6B4'
TEXT3 = '#71807F'
BRICK = '#A05C55'

SUB = {
    '/': 'the landing', '/app': 'the dashboard', '/sweep': 'the camera',
    '/demo': 'the register', '/demo/pack': 'the evidence pack', '/demo/clause': 'the clause',
    '/start': 'the account', '/start/setup': 'install and policy', '/start/merchant': 'onboarding',
    '/pay': 'the premium sheet', '/proof': 'what was measured', '/sources': 'where it comes from',
    '/policy': 'the policy read', '/privacy': 'privacy', '/terms': 'terms', '/about': 'about',
}

data = json.load(open(SRC))
routes = [r for r, v in data.items() if not r.startswith('_') and 'error' not in v]
dead = data.get('_dead', [])
body = {r: [t for t in data[r]['body'] if t in routes] for r in routes}
chrome = {r: [t for t in data[r]['chrome'] if t in routes and t != r] for r in routes}
head = {r: [t for t in data[r].get('head', []) if t in routes and t != r] for r in routes}
foot = {r: [t for t in data[r].get('foot', []) if t in routes and t != r] for r in routes}

# inbound, counted separately for the two kinds of link
in_body = {r: [] for r in routes}
in_chrome = {r: [] for r in routes}
for r in routes:
    for t in body[r]:
        in_body[t].append(r)
    for t in chrome[r]:
        in_chrome[t].append(r)

# lanes: distance from the landing across every measured link, chrome included,
# because that is how a person actually arrives at a page
dist = {'/': 0}
frontier = ['/']
while frontier:
    nxt = []
    for r in frontier:
        for t in body[r] + chrome[r]:
            if t not in dist:
                dist[t] = dist[r] + 1
                nxt.append(t)
    frontier = nxt

lanes = {}
for r in routes:
    lanes.setdefault(dist.get(r, 99), []).append(r)
for d in lanes:
    lanes[d].sort()

unreached = sorted(r for r in routes if r not in dist)
in_head = {r: [] for r in routes}
in_foot = {r: [] for r in routes}
for r in routes:
    for t in head[r]:
        in_head[t].append(r)
    for t in foot[r]:
        in_foot[t].append(r)

findings = {
    'no inbound link at all': sorted(r for r in routes if not in_body[r] and not in_chrome[r]),
    'only from the footer': sorted(r for r in routes if not in_body[r] and not in_head[r] and in_foot[r]),
    'only from a screen header': sorted(r for r in routes if not in_body[r] and not in_foot[r] and in_head[r]),
    'not reachable from the landing': unreached,
    'links into nothing': [d['href'] for d in dead],
}

# ---- layout
BOXW, BOXH, GAPX, GAPY, PADX, TOP = 168, 96, 22, 48, 40, 132
lane_order = sorted(d for d in lanes if d != 99)
widest = max(len(lanes[d]) for d in lane_order)
W = max(1240, PADX * 2 + widest * BOXW + (widest - 1) * GAPX)
pos = {}
rows = lane_order + ([99] if 99 in lanes else [])
for i, d in enumerate(rows):
    y = TOP + i * (BOXH + GAPY + 26)
    for j, r in enumerate(lanes[d]):
        pos[r] = (PADX + j * (BOXW + GAPX), y)
band_y = TOP + len(rows) * (BOXH + GAPY + 26) + 6
H = band_y + 150

parts = [
    f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" font-family="Archivo, system-ui, sans-serif">',
    f'<defs><marker id="a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M 0 0 L 10 5 L 0 10 z" fill="{ACCENT}"/></marker></defs>',
    f'<rect width="{W}" height="{H}" fill="{INK}"/>',
    '<style>'
    f'.h{{fill:{TEXT};font-size:26px;font-weight:600;letter-spacing:-0.02em}}'
    f'.s{{fill:{TEXT2};font-size:12px}}'
    f'.k{{fill:{TEXT3};font-size:10px;letter-spacing:0.1em;text-transform:uppercase;font-weight:500}}'
    f'.t{{fill:{TEXT};font-size:14px;font-weight:600;letter-spacing:-0.01em}}'
    f'.u{{fill:{BRICK};font-size:10px;letter-spacing:0.07em;text-transform:uppercase;font-weight:600}}'
    f'.v{{fill:{TEXT3};font-size:9.5px;letter-spacing:0.04em}}'
    f'.e{{fill:{TEXT};font-size:15px;font-style:italic;font-family:"Instrument Serif",Georgia,serif}}'
    '</style>',
    f'<text class="h" x="{PADX}" y="50">The pages, and the links between them</text>',
    f'<text class="s" x="{PADX}" y="74">Drawn from the rendered pages, not from a plan. Each row is one step further from the landing across every measured link. Every arrow is a link in a page body.</text>',
]

for i, d in enumerate(rows):
    y = TOP + i * (BOXH + GAPY + 26)
    label = 'NO WAY IN' if d == 99 else ('THE LANDING' if d == 0 else f'ONE STEP FURTHER' if d == 1 else f'{d} STEPS FURTHER')
    parts.append(f'<text class="k" x="{PADX}" y="{y - 14}">{label}</text>')

for r, (x, y) in pos.items():
    dead = not in_body[r] and not in_chrome[r]
    stroke = BRICK if dead else EDGE
    dash = ' stroke-dasharray="6 5"' if dead else ''
    parts.append(
        f'<g><rect x="{x}" y="{y}" width="{BOXW}" height="{BOXH}" rx="13" fill="{BOX}" stroke="{stroke}" stroke-opacity="0.9"{dash}/>'
        f'<text class="t" x="{x+14}" y="{y+28}">{r}</text>'
        f'<text class="s" x="{x+14}" y="{y+46}">{SUB.get(r, "")}</text>'
    )
    parts.append(f'<text class="v" x="{x+14}" y="{y+64}">{len(in_body[r])} in the page, {len(in_chrome[r])} from a bar</text>')
    also = [t for t in body[r] if dist.get(t, 99) != dist.get(r, 99) + 1]
    if also and not dead:
        label = 'also opens ' + also[0]
        if len(also) > 1:
            label += f' and {len(also) - 1} more'
        parts.append(f'<text class="v" x="{x+14}" y="{y+78}">{label}</text>')
    if dead:
        parts.append(f'<text class="u" x="{x+14}" y="{y+92}">no inbound link</text>')
    parts.append('</g>')


def arrow(x1, y1, x2, y2, curve=0.0):
    """An elbow, not a diagonal: down out of the source, along a bus between the
    two lanes, then down into the target. A diagonal would cut across whatever
    sits between the two boxes, and every crossing makes the figure harder to
    read than the finding it carries."""
    mid = y1 + (y2 - y1) / 2
    r = 8
    if abs(x2 - x1) < 6:
        parts.append(
            f'<path d="M {x1} {y1} L {x2} {y2}" fill="none" stroke="{ACCENT}" '
            f'stroke-opacity="0.5" stroke-width="1.5" marker-end="url(#a)"/>'
        )
        return
    sx = 1 if x2 > x1 else -1
    parts.append(
        f'<path d="M {x1} {y1} L {x1} {mid - r} Q {x1} {mid}, {x1 + sx * r} {mid} '
        f'L {x2 - sx * r} {mid} Q {x2} {mid}, {x2} {mid + r} L {x2} {y2}" '
        f'fill="none" stroke="{ACCENT}" stroke-opacity="0.5" stroke-width="1.5" marker-end="url(#a)"/>'
    )


# every body link, drawn between the boxes it connects
for r in routes:
    if r not in pos:
        continue
    for t in body[r]:
        if t not in pos:
            continue
        if dist.get(t, 99) != dist.get(r, 99) + 1:
            continue
        ax, ay = pos[r]
        bx, by = pos[t]
        arrow(ax + BOXW / 2, ay + BOXH, bx + BOXW / 2, by, curve=16 if bx > ax else -16)

parts.append(f'<text class="k" x="{PADX}" y="{band_y}">WHAT THE MEASUREMENT FOUND</text>')
note_y = band_y + 26
parts.append(f'<text class="e" x="{PADX}" y="{note_y}">Every page, and where a person can reach it from.</text>')
lines = []
for label, rs in findings.items():
    if rs:
        lines.append(f'{label}: {", ".join(rs)}')
for i, line in enumerate(lines[:6]):
    parts.append(f'<text class="s" x="{PADX + 470}" y="{note_y - 6 + i * 18}">{line}</text>')

if dead:
    parts.append(f'<text class="u" x="{PADX}" y="{note_y + len(lines[:6]) * 18 + 6}">dead links found: {", ".join(d["href"] for d in dead)}</text>')

parts.append('</svg>')
open(OUT, 'w').write('\n'.join(parts))
print('wrote', OUT, f'{W}x{H}')
for k, v in findings.items():
    print(f'{k}: {v}')
print('lanes:', {d: lanes[d] for d in rows})
# this figure is a test, not a document: a page with no way in fails it
fails = [r for r in routes if not in_body[r] and not in_chrome[r]]
if dead or fails:
    for r in fails:
        print(f'FAIL no way in: {r}')
    for d in dead:
        print(f'FAIL dead link: {d["href"]} ({d["status"]})')
    raise SystemExit(1)
print('PASS every page has a way in, and every link points at a page that answers')
