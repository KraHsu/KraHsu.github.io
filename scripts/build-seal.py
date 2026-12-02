#!/usr/bin/env python3
"""Extract a glyph outline from a CFF-flavoured OpenType font (.otf/.ttc) and write
the flattened contours used by the footer seal (WebGL anamorphic lines + SSR SVG).

Dependency-free on purpose: the repository has no Python requirements and the glyph
only needs to be regenerated when the character or font changes.

    python3 scripts/build-seal.py                       # defaults below
    python3 scripts/build-seal.py --char 枢 --font /usr/share/fonts/noto-cjk/NotoSerifCJK-Bold.ttc

Noto Serif CJK SC Bold is the same design as Noto Serif SC 700 (SIL Open Font License).
"""
import argparse
import json
import math
import struct
from pathlib import Path

DEFAULT_FONT = "/usr/share/fonts/noto-cjk/NotoSerifCJK-Bold.ttc"
DEFAULT_FACE = "Noto Serif CJK SC"
OUT = Path(__file__).resolve().parent.parent / "src" / "concept" / "seal-paths.json"


# ---------------------------------------------------------------- sfnt / ttc

def u16(b, o): return struct.unpack_from(">H", b, o)[0]
def i16(b, o): return struct.unpack_from(">h", b, o)[0]
def u32(b, o): return struct.unpack_from(">I", b, o)[0]


def face_offsets(data):
    if data[:4] == b"ttcf":
        return [u32(data, 12 + 4 * i) for i in range(u32(data, 8))]
    return [0]


def tables(data, off):
    n = u16(data, off + 4)
    out = {}
    for i in range(n):
        rec = off + 12 + 16 * i
        out[data[rec:rec + 4].decode("latin-1")] = (u32(data, rec + 8), u32(data, rec + 12))
    return out


def family_names(data, name_off):
    count, str_off = u16(data, name_off + 2), u16(data, name_off + 4)
    names = set()
    for i in range(count):
        r = name_off + 6 + 12 * i
        pid, eid, _lang, nid, length, offset = struct.unpack_from(">HHHHHH", data, r)
        if nid not in (1, 16):
            continue
        raw = data[name_off + str_off + offset: name_off + str_off + offset + length]
        names.add(raw.decode("utf-16-be", "ignore") if pid in (0, 3) else raw.decode("latin-1", "ignore"))
    return names


def cmap_lookup(data, cmap_off, codepoint):
    n = u16(data, cmap_off + 2)
    subtables = []
    for i in range(n):
        pid, eid, off = struct.unpack_from(">HHI", data, cmap_off + 4 + 8 * i)
        subtables.append((pid, eid, cmap_off + off))
    # Prefer full-repertoire format 12, then BMP format 4.
    for pid, eid, st in sorted(subtables, key=lambda s: -u16(data, s[2])):
        fmt = u16(data, st)
        if fmt == 12:
            groups = u32(data, st + 12)
            for g in range(groups):
                start, end, gid = struct.unpack_from(">III", data, st + 16 + 12 * g)
                if start <= codepoint <= end:
                    return gid + codepoint - start
        elif fmt == 4 and codepoint <= 0xFFFF:
            segx2 = u16(data, st + 6)
            ends = st + 14
            starts = ends + segx2 + 2
            deltas = starts + segx2
            ranges = deltas + segx2
            for s in range(segx2 // 2):
                end, start = u16(data, ends + 2 * s), u16(data, starts + 2 * s)
                if start <= codepoint <= end:
                    delta, ro = i16(data, deltas + 2 * s), u16(data, ranges + 2 * s)
                    if ro == 0:
                        return (codepoint + delta) & 0xFFFF
                    gid = u16(data, ranges + 2 * s + ro + 2 * (codepoint - start))
                    return (gid + delta) & 0xFFFF if gid else 0
    raise SystemExit(f"U+{codepoint:04X} is not mapped in this face")


# ---------------------------------------------------------------- CFF

def read_index(b, o):
    count = u16(b, o)
    if count == 0:
        return [], o + 2
    off_size = b[o + 2]
    def off(i):
        p = o + 3 + i * off_size
        return int.from_bytes(b[p:p + off_size], "big")
    base = o + 3 + (count + 1) * off_size - 1
    items = [b[base + off(i): base + off(i + 1)] for i in range(count)]
    return items, base + off(count)


def read_dict(d):
    out, ops, i = {}, [], 0
    while i < len(d):
        b0 = d[i]
        if b0 <= 21:
            key = b0
            if b0 == 12:
                key = 1200 + d[i + 1]
                i += 1
            out[key] = ops
            ops = []
            i += 1
        elif b0 == 28:
            ops.append(struct.unpack_from(">h", d, i + 1)[0]); i += 3
        elif b0 == 29:
            ops.append(struct.unpack_from(">i", d, i + 1)[0]); i += 5
        elif b0 == 30:  # real number: skip nibbles
            i += 1
            while True:
                byte = d[i]; i += 1
                if (byte & 0x0F) == 0x0F or (byte >> 4) == 0x0F:
                    break
            ops.append(0.0)
        elif 32 <= b0 <= 246:
            ops.append(b0 - 139); i += 1
        elif 247 <= b0 <= 250:
            ops.append((b0 - 247) * 256 + d[i + 1] + 108); i += 2
        elif 251 <= b0 <= 254:
            ops.append(-(b0 - 251) * 256 - d[i + 1] - 108); i += 2
        else:
            raise ValueError(f"bad DICT byte {b0}")
    return out


def bias(subrs):
    n = len(subrs)
    return 107 if n < 1240 else 1131 if n < 33900 else 32768


def fd_index(cff, fdselect_off, gid):
    fmt = cff[fdselect_off]
    if fmt == 0:
        return cff[fdselect_off + 1 + gid]
    if fmt == 3:
        n = u16(cff, fdselect_off + 1)
        p = fdselect_off + 3
        for r in range(n):
            first, fd = u16(cff, p + 3 * r), cff[p + 3 * r + 2]
            nxt = u16(cff, p + 3 * (r + 1))
            if first <= gid < nxt:
                return fd
    raise ValueError("FDSelect lookup failed")


class Outline:
    """Type 2 charstring interpreter collecting absolute contours (lines + cubics)."""

    def __init__(self, gsubrs, lsubrs):
        self.gsubrs, self.lsubrs = gsubrs, lsubrs
        self.gbias, self.lbias = bias(gsubrs), bias(lsubrs)
        self.stack, self.contours, self.cur = [], [], None
        self.x = self.y = 0.0
        self.stems, self.have_width = 0, False

    # path building
    def move(self, dx, dy):
        self.close()
        self.x += dx; self.y += dy
        self.cur = [("M", (self.x, self.y))]

    def line(self, dx, dy):
        self.x += dx; self.y += dy
        self.cur.append(("L", (self.x, self.y)))

    def curve(self, d1, d2, d3):
        p1 = (self.x + d1[0], self.y + d1[1])
        p2 = (p1[0] + d2[0], p1[1] + d2[1])
        p3 = (p2[0] + d3[0], p2[1] + d3[1])
        self.x, self.y = p3
        self.cur.append(("C", (p1, p2, p3)))

    def close(self):
        if self.cur and len(self.cur) > 1:
            self.contours.append(self.cur)
        self.cur = None

    def width(self, expected_parity_even):
        # The first stack-clearing operator may carry an extra leading width operand.
        if not self.have_width:
            self.have_width = True
            if (len(self.stack) % 2 == 1) == expected_parity_even:
                self.stack.pop(0)

    def run(self, code):
        i = 0
        while i < len(code):
            b0 = code[i]
            if b0 >= 32 or b0 == 28:
                if b0 == 28:
                    self.stack.append(struct.unpack_from(">h", code, i + 1)[0]); i += 3
                elif b0 <= 246:
                    self.stack.append(b0 - 139); i += 1
                elif b0 <= 250:
                    self.stack.append((b0 - 247) * 256 + code[i + 1] + 108); i += 2
                elif b0 <= 254:
                    self.stack.append(-(b0 - 251) * 256 - code[i + 1] - 108); i += 2
                else:
                    self.stack.append(struct.unpack_from(">i", code, i + 1)[0] / 65536); i += 5
                continue
            i += 1
            s = self.stack
            if b0 in (1, 3, 18, 23):          # stems
                self.width(True)
                self.stems += len(s) // 2
                s.clear()
            elif b0 in (19, 20):              # hintmask / cntrmask
                self.width(True)
                self.stems += len(s) // 2
                s.clear()
                i += (self.stems + 7) // 8
            elif b0 == 21:                    # rmoveto
                self.width(True); self.move(s[-2], s[-1]); s.clear()
            elif b0 == 22:                    # hmoveto
                self.width(False); self.move(s[-1], 0); s.clear()
            elif b0 == 4:                     # vmoveto
                self.width(False); self.move(0, s[-1]); s.clear()
            elif b0 == 5:                     # rlineto
                for k in range(0, len(s), 2): self.line(s[k], s[k + 1])
                s.clear()
            elif b0 in (6, 7):                # hlineto / vlineto
                horizontal = b0 == 6
                for v in s:
                    self.line(v, 0) if horizontal else self.line(0, v)
                    horizontal = not horizontal
                s.clear()
            elif b0 == 8:                     # rrcurveto
                for k in range(0, len(s) - 5, 6):
                    self.curve((s[k], s[k + 1]), (s[k + 2], s[k + 3]), (s[k + 4], s[k + 5]))
                s.clear()
            elif b0 == 24:                    # rcurveline
                for k in range(0, len(s) - 2, 6):
                    self.curve((s[k], s[k + 1]), (s[k + 2], s[k + 3]), (s[k + 4], s[k + 5]))
                self.line(s[-2], s[-1]); s.clear()
            elif b0 == 25:                    # rlinecurve
                for k in range(0, len(s) - 6, 2): self.line(s[k], s[k + 1])
                k = len(s) - 6
                self.curve((s[k], s[k + 1]), (s[k + 2], s[k + 3]), (s[k + 4], s[k + 5])); s.clear()
            elif b0 == 26:                    # vvcurveto
                args = list(s); s.clear(); dx1 = 0
                if len(args) % 2: dx1, args = args[0], args[1:]
                for k in range(0, len(args), 4):
                    self.curve((dx1, args[k]), (args[k + 1], args[k + 2]), (0, args[k + 3])); dx1 = 0
            elif b0 == 27:                    # hhcurveto
                args = list(s); s.clear(); dy1 = 0
                if len(args) % 2: dy1, args = args[0], args[1:]
                for k in range(0, len(args), 4):
                    self.curve((args[k], dy1), (args[k + 1], args[k + 2]), (args[k + 3], 0)); dy1 = 0
            elif b0 in (30, 31):              # vhcurveto / hvcurveto
                args = list(s); s.clear()
                vertical = b0 == 30
                while len(args) >= 4:
                    a, b, c, d = args[:4]; args = args[4:]
                    last = args[0] if len(args) == 1 else 0
                    if len(args) == 1: args = []
                    if vertical: self.curve((0, a), (b, c), (d, last))
                    else: self.curve((a, 0), (b, c), (last, d))
                    vertical = not vertical
            elif b0 == 10:                    # callsubr
                idx = s.pop() + self.lbias; self.run(self.lsubrs[idx])
            elif b0 == 29:                    # callgsubr
                idx = s.pop() + self.gbias; self.run(self.gsubrs[idx])
            elif b0 == 11:                    # return
                return
            elif b0 == 14:                    # endchar
                self.width(True)
                self.close(); s.clear()
                return "end"
            elif b0 == 12:
                op = code[i]; i += 1
                a = list(s); s.clear()
                if op == 35:   # flex
                    self.curve((a[0], a[1]), (a[2], a[3]), (a[4], a[5]))
                    self.curve((a[6], a[7]), (a[8], a[9]), (a[10], a[11]))
                elif op == 34:  # hflex
                    self.curve((a[0], 0), (a[1], a[2]), (a[3], 0))
                    self.curve((a[4], 0), (a[5], -a[2]), (a[6], 0))
                elif op == 36:  # hflex1
                    self.curve((a[0], a[1]), (a[2], a[3]), (a[4], 0))
                    self.curve((a[5], 0), (a[6], a[7]), (a[8], -(a[1] + a[3] + a[7])))
                elif op == 37:  # flex1
                    dx = a[0] + a[2] + a[4] + a[6] + a[8]
                    dy = a[1] + a[3] + a[5] + a[7] + a[9]
                    self.curve((a[0], a[1]), (a[2], a[3]), (a[4], a[5]))
                    if abs(dx) > abs(dy): self.curve((a[6], a[7]), (a[8], a[9]), (a[10], -dy))
                    else: self.curve((a[6], a[7]), (a[8], a[9]), (-dx, a[10]))
                else:
                    raise ValueError(f"unsupported escape operator 12 {op}")
            else:
                raise ValueError(f"unsupported operator {b0}")


def glyph_contours(data, face_off, gid):
    t = tables(data, face_off)
    cff_off, cff_len = t["CFF "]
    cff = data[cff_off: cff_off + cff_len]
    hdr = cff[2]
    _names, p = read_index(cff, hdr)
    top_dicts, p = read_index(cff, p)
    _strings, p = read_index(cff, p)
    gsubrs, _ = read_index(cff, p)
    top = read_dict(top_dicts[0])
    charstrings, _ = read_index(cff, top[17][0])
    if 1236 in top:  # FDArray (CID-keyed)
        fds, _ = read_index(cff, top[1236][0])
        fd = read_dict(fds[fd_index(cff, top[1237][0], gid)])
        priv_size, priv_off = fd[18]
    else:
        priv_size, priv_off = top[18]
    private = read_dict(cff[priv_off: priv_off + priv_size])
    lsubrs = read_index(cff, priv_off + private[19][0])[0] if 19 in private else []
    outline = Outline(gsubrs, lsubrs)
    outline.run(charstrings[gid])
    outline.close()
    return outline.contours


# ---------------------------------------------------------------- flattening

def flatten_cubic(p0, p1, p2, p3, tol, out, depth=0):
    def dist(p, a, b):
        dx, dy = b[0] - a[0], b[1] - a[1]
        l = math.hypot(dx, dy)
        if l < 1e-9: return math.hypot(p[0] - a[0], p[1] - a[1])
        return abs((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / l
    if depth > 12 or max(dist(p1, p0, p3), dist(p2, p0, p3)) <= tol:
        out.append(p3); return
    m = lambda a, b: ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
    p01, p12, p23 = m(p0, p1), m(p1, p2), m(p2, p3)
    p012, p123 = m(p01, p12), m(p12, p23)
    mid = m(p012, p123)
    flatten_cubic(p0, p01, p012, mid, tol, out, depth + 1)
    flatten_cubic(mid, p123, p23, p3, tol, out, depth + 1)


def simplify(points, tol):
    """Douglas–Peucker on a closed polyline (first point kept)."""
    if len(points) < 4: return points
    def rdp(pts):
        a, b = pts[0], pts[-1]
        dx, dy = b[0] - a[0], b[1] - a[1]
        l = math.hypot(dx, dy) or 1e-9
        best, idx = 0, 0
        for i in range(1, len(pts) - 1):
            d = abs((pts[i][0] - a[0]) * dy - (pts[i][1] - a[1]) * dx) / l
            if d > best: best, idx = d, i
        if best <= tol: return [a, b]
        return rdp(pts[:idx + 1])[:-1] + rdp(pts[idx:])
    half = len(points) // 2
    return rdp(points[:half + 1])[:-1] + rdp(points[half:] + [points[0]])[:-1]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--char", default="枢")
    ap.add_argument("--font", default=DEFAULT_FONT)
    ap.add_argument("--face", default=DEFAULT_FACE)
    ap.add_argument("--size", type=float, default=128, help="display size in CSS px used for the flattening tolerance")
    ap.add_argument("--tolerance", type=float, default=0.25, help="max deviation in CSS px at --size")
    args = ap.parse_args()

    data = Path(args.font).read_bytes()
    face = None
    for off in face_offsets(data):
        t = tables(data, off)
        if "name" in t and args.face in family_names(data, t["name"][0]):
            face = off; break
    if face is None:
        raise SystemExit(f"face {args.face!r} not found in {args.font}")
    t = tables(data, face)
    gid = cmap_lookup(data, t["cmap"][0], ord(args.char))
    contours = glyph_contours(data, face, gid)

    # CJK em box: 1000 units, ideographic box from -120 to 880 → centre (500, 380).
    units_per_px = 1000 / args.size
    tol = args.tolerance * units_per_px
    out = []
    for c in contours:
        pts = [c[0][1]]
        for kind, val in c[1:]:
            if kind == "L": pts.append(val)
            else: flatten_cubic(pts[-1], *val, tol, pts)
        if math.hypot(pts[0][0] - pts[-1][0], pts[0][1] - pts[-1][1]) < 1e-6:
            pts.pop()
        pts = simplify(pts, tol * 0.5)
        flat = []
        for x, y in pts:
            flat += [round((x - 500) / 500, 4), round(-(y - 380) / 500, 4)]
        out.append(flat)

    payload = {
        "glyph": args.char,
        "font": f"{args.face} Bold (= Noto Serif SC 700)",
        "space": "em box normalised to [-1, 1], y down; closed contours as flat [x0, y0, x1, y1, ...]",
        "contours": out,
    }
    OUT.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"{args.char}: gid {gid}, {len(out)} contours, {sum(len(c) // 2 for c in out)} points → {OUT}")


if __name__ == "__main__":
    main()
