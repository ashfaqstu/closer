"""Line-art handshape pictures for the letters the first set (A B F I L M R U V W Y) lacked.

Same look as Assets/SignCheck/HandshapeSvg/Hand_A.svg etc.: front view of a right
hand, palm toward the viewer. Draws only simple shapes (no AI); drafts like the
rules in core/src/handshape.ts and need review by a fluent signer.

Run: python tools/handshapes/make_svgs.py  -> writes Assets/SignCheck/HandshapeSvg/Hand_<L>.svg
Then convert each to a 247x256 texture (Lens Studio ConvertSvgToTexture).
"""
import math, os, sys

SKIN, SHADE, LINE, CREASE = "#EBBE98", "#D59F78", "#7A4A2E", "#B9825E"
ARROW = "#3FB68E"
# finger x at the knuckles: little, ring, middle, index
FX = {"pinky": 56, "ring": 86, "middle": 116, "index": 146}
FULL = {"pinky": 80, "ring": 100, "middle": 108, "index": 100}
STUB = {"pinky": 23.7, "ring": 26.1, "middle": 27.0, "index": 26.1}


def up(name, rot=0.0, scale=1.0):
    L = FULL[name] * scale
    top = -L + 16
    s = f'<g transform="translate({FX[name]},128) rotate({rot})"><rect x="-13" y="{top:.1f}" width="26" height="{L:.1f}" rx="13" fill="{SKIN}" stroke="{LINE}" stroke-width="3"/>'
    s += f'<line x1="-7" x2="7" y1="{top + L * 0.36 + 6:.1f}" y2="{top + L * 0.36 + 6:.1f}" stroke="{CREASE}" stroke-width="2"/>'
    if scale > 0.75:
        s += f'<line x1="-7" x2="7" y1="{top + L * 0.12 + 6:.1f}" y2="{top + L * 0.12 + 6:.1f}" stroke="{CREASE}" stroke-width="2"/>'
    return s + "</g>"


def fold(name):
    """Folded into the palm: knuckle stub plus the folded finger shading the palm."""
    x = FX[name]
    shade = f'<g transform="translate({x},128)"><rect x="-12" y="2" width="24" height="40.0" rx="11" fill="{SHADE}" stroke="{LINE}" stroke-width="2.5"/></g>'
    stub = f'<g transform="translate({x},128) rotate(0)"><rect x="-13" y="{16 - STUB[name]:.1f}" width="26" height="{STUB[name]:.1f}" rx="13" fill="{SKIN}" stroke="{LINE}" stroke-width="3"/></g>'
    return shade, stub


def bent(name, rot=0.0, length=52):
    """Curved / hooked: a short finger with the curled tip (nail side) toward the viewer."""
    top = -length + 16
    s = f'<g transform="translate({FX[name]},128) rotate({rot})"><rect x="-13" y="{top:.1f}" width="26" height="{length:.1f}" rx="13" fill="{SKIN}" stroke="{LINE}" stroke-width="3"/>'
    s += f'<rect x="-10" y="{top + 2:.1f}" width="20" height="16" rx="8" fill="{SHADE}" stroke="{LINE}" stroke-width="2"/>'
    return s + "</g>"


def thumb(rot, length):
    return (
        f'<g transform="translate(160,214) rotate({rot})"><rect x="-15" y="{-length + 4}" width="30" height="{length + 4}" rx="15" '
        f'fill="{SKIN}" stroke="{LINE}" stroke-width="3"/><line x1="-8" x2="8" y1="{-length / 2:.0f}" y2="{-length / 2:.0f}" stroke="{CREASE}" stroke-width="2"/></g>'
    )


def touch(x, y):
    return f'<circle cx="{x}" cy="{y}" r="13" fill="none" stroke="{LINE}" stroke-width="3"/>'


def arrow(d, head):
    """A motion path with an arrow head (head = (x, y, angle_deg))."""
    hx, hy, a = head
    r = math.radians(a)
    p1 = (hx - 14 * math.cos(r - 0.5), hy - 14 * math.sin(r - 0.5))
    p2 = (hx - 14 * math.cos(r + 0.5), hy - 14 * math.sin(r + 0.5))
    return (
        f'<path d="{d}" fill="none" stroke="{ARROW}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>'
        f'<path d="M{p1[0]:.1f} {p1[1]:.1f} L{hx} {hy} L{p2[0]:.1f} {p2[1]:.1f}" fill="none" stroke="{ARROW}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>'
    )


def hand(fingers, th, extra="", turn=0, over=""):
    """fingers: {name: ('up', rot, scale) | ('fold',) | ('bent', rot, length)}; th: (rot, length); turn rotates the whole hand."""
    shades, parts = [], []
    for n in ["pinky", "ring", "middle", "index"]:
        f = fingers[n]
        if f[0] == "fold":
            sh, st = fold(n)
            shades.append(sh)
            parts.append(st)
        elif f[0] == "up":
            parts.append(up(n, *f[1:]))
        else:
            parts.append(bent(n, *f[1:]))
    body = (
        f'<rect x="66" y="216" width="68" height="70" rx="22" fill="{SKIN}" stroke="{LINE}" stroke-width="3"/>'
        f'<rect x="38" y="118" width="124" height="120" rx="32" fill="{SKIN}" stroke="{LINE}" stroke-width="3"/>'
        f'<path d="M70 200 Q100 186 136 196" fill="none" stroke="{CREASE}" stroke-width="2.5"/>'
        + "".join(shades)
        + "".join(parts)
        + thumb(*th)
        + extra
    )
    if turn:
        # Turned hands are scaled down a little so the fingers stay inside the picture.
        body = f'<g transform="translate(105 160) scale(0.78) rotate({turn}) translate(-100 -160)">{body}</g>'
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-30 20 270 280" width="270" height="280">{body}{over}</svg>'


F = ("fold",)
U = lambda rot=0, scale=1.0: ("up", rot, scale)
Bn = lambda rot=0, length=52: ("bent", rot, length)


def fingers(pinky, ring, middle, index):
    return {"pinky": pinky, "ring": ring, "middle": middle, "index": index}


LETTERS = {
    # C: all fingers curved together, thumb curved below: a C shape (seen from the side by others).
    "C": hand(fingers(Bn(-14, 50), Bn(-12, 58), Bn(-10, 60), Bn(-8, 56)), (38, 64)),
    # D: index up, the others curve to touch the thumb.
    "D": hand(fingers(Bn(0, 40), Bn(0, 44), Bn(0, 46), U(0)), (-38, 72), touch(112, 116)),
    # E: fingertips curled down onto the thumb, thumb tucked across under them.
    "E": hand(fingers(Bn(0, 36), Bn(0, 40), Bn(0, 40), Bn(0, 38)), (-80, 82)),
    # G: index and thumb point sideways, parallel; other fingers folded.
    "G": hand(fingers(F, F, F, U(0, 0.9)), (4, 72), turn=-90),
    # H: index and middle together, pointing sideways.
    "H": hand(fingers(F, F, U(1), U(-1)), (-78, 64), turn=-90),
    # J: I hand, then draw a J with the little finger.
    "J": hand(fingers(U(0), F, F, F), (-78, 64), over=arrow("M56 30 L56 70 Q56 104 26 100", (26, 100, 175))),
    # K: index up, middle out at an angle, thumb tip up between them.
    "K": hand(fingers(F, F, U(-16, 0.9), U(6)), (-22, 86), touch(132, 120)),
    # N: fingers folded over the thumb, thumb tip between middle and ring.
    "N": hand(fingers(F, F, F, F), (-50, 70)),
    # O: all fingertips curve to meet the thumb tip: an O.
    "O": hand(fingers(Bn(-16, 46), Bn(-12, 52), Bn(-8, 54), Bn(-4, 52)), (-30, 70), touch(142, 132)),
    # P: K hand pointing down.
    "P": hand(fingers(F, F, U(-16, 0.9), U(6)), (-22, 86), touch(132, 120), turn=150),
    # Q: G hand pointing down.
    "Q": hand(fingers(F, F, F, U(0, 0.9)), (4, 72), turn=165),
    # S: fist, thumb across the front of the fingers.
    "S": hand(fingers(F, F, F, F), (-72, 84)),
    # T: fist, thumb tip between index and middle.
    "T": hand(fingers(F, F, F, F), (-30, 66)),
    # X: index hooked, others folded, thumb across.
    "X": hand(fingers(F, F, F, Bn(-6, 58)), (-78, 64)),
    # Z: index up, draw a Z in the air.
    "Z": hand(fingers(F, F, F, U(0)), (-78, 64), over=arrow("M170 30 L230 30 L170 90 L230 90", (230, 90, 0))),
}

if __name__ == "__main__":
    out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), "..", "..", "Assets", "SignCheck", "HandshapeSvg")
    for k, v in LETTERS.items():
        with open(os.path.join(out, f"Hand_{k}.svg"), "w", encoding="utf-8") as f:
            f.write(v)
    print("wrote", "".join(LETTERS))
