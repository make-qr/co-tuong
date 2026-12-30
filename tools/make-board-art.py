"""python3 tools/make-board-art.py [van|chu]
Sinh hình cho bàn cờ: van -> img/{wood,stone,paper}.webp (vân trong suốt, đặt chồng lên màu của từng bộ);
chu -> nét chữ trên quân, ghi vào cuối js/board.js. Cần numpy, Pillow (có WebP) và libfreetype.
Chữ lấy từ Noto Serif CJK Bold (giấy phép SIL OFL), đổi sẵn thành nét vẽ nên máy nào cũng hiện giống nhau."""
import ctypes as C, json, os, re, sys
import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
W, H = 1128, 1379  # cùng tỉ lệ với khung 940 x 1149 của bàn cờ
Y, X = np.mgrid[0:H, 0:W].astype(np.float32); Y /= W; X /= W


def noise(fx, fy, seed, x=None, y=None):
    """Nhiễu mượt: fx, fy là số ô trên một bề ngang bàn cờ."""
    x = (X if x is None else x) * fx + 64; y = (Y if y is None else y) * fy + 64
    g = np.random.default_rng(seed).random((int(y.max()) + 3, int(x.max()) + 3), dtype=np.float32)
    ix, iy = np.floor(x).astype(int), np.floor(y).astype(int); a, b = x - ix, y - iy
    a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b)
    return (g[iy, ix] * (1 - a) + g[iy, ix + 1] * a) * (1 - b) + (g[iy + 1, ix] * (1 - a) + g[iy + 1, ix + 1] * a) * b - .5


def fbm(fx, fy, seed, n=4, **k):
    return sum(noise(fx * 2 ** i, fy * 2 ** i, seed + i, **k) / 2 ** i for i in range(n))


def save(name, dark, light, dcol, lcol, q, aq):
    """dark, light: độ đậm 0..1 của lớp tối và lớp sáng, gộp thành một ảnh có độ trong suốt."""
    a = np.clip(dark + light, 0, 1); t = np.where(a > 0, dark / np.maximum(a, 1e-5), .5)[..., None]
    rgb = np.array(dcol) * t + np.array(lcol) * (1 - t)
    im = Image.fromarray(np.dstack([rgb, a * 255]).clip(0, 255).astype(np.uint8), 'RGBA')
    p = f'{ROOT}/img/{name}.webp'; im.save(p, quality=q, alpha_quality=aq, method=6)
    print(name, os.path.getsize(p) // 1024, 'KB', 'đậm trung bình', round(float(a.mean()), 3))


def wood():
    # Vòng tuổi cắt dọc thân cây: những đường vòm dài, uốn theo nhiễu tần số thấp.
    wx = X + .055 * fbm(1.6, .55, 1) + .012 * fbm(7, 1.1, 9)
    d = np.sqrt((wx - .43) ** 2 + (.085 * (Y - 1.75)) ** 2 + .0009)
    ring = d * 30 + 1.1 * noise(2.2, .5, 21)
    f = ring - np.floor(ring)
    late = np.exp(-((1 - f) / .16) ** 2) + np.exp(-(f / .05) ** 2)          # gỗ muộn: sẫm dần rồi ngắt gọn
    weight = .55 + .9 * noise(5, .8, 31)                                    # vòng đậm vòng nhạt
    fibre = fbm(150, 3.2, 41, 2)                                            # thớ mịn
    pores = np.clip(noise(420, 16, 51) - .27, 0, 1) * np.clip(1.2 * late + .35, 0, 1) * 2.6
    tone = fbm(2.2, .7, 61, 3)
    dark = np.clip(.20 * late * weight + .10 * np.clip(fibre, 0, 1) + .55 * pores + .13 * np.clip(tone, 0, 1), 0, .6)
    light = np.clip(.16 * np.clip(-fibre, 0, 1) + .22 * np.clip(-tone, 0, 1), 0, .35)
    save('wood', dark, light, (70, 32, 8), (255, 236, 196), 40, 62)


def stone():
    wx, wy = X + .16 * fbm(2, 2, 101), Y + .16 * fbm(2, 2, 111)
    v1 = np.abs(fbm(2.1, 1.5, 121, 5, x=wx + .5 * wy, y=wy)); v2 = np.abs(fbm(4.2, 3.4, 131, 4, x=wx, y=wy - .4 * wx))
    vein = np.exp(-(v1 / .017) ** 2) * (.35 + fbm(3, 3, 141, 2)).clip(0, 1) + .35 * np.exp(-(v2 / .012) ** 2) * (.2 + fbm(3, 3, 151, 2)).clip(0, 1)
    cloud = fbm(2.4, 2.4, 161, 5, x=wx, y=wy)
    save('stone', np.clip(.55 * vein + .20 * np.clip(cloud, 0, 1), 0, .6), np.clip(.55 * np.clip(-cloud, 0, 1), 0, .5), (38, 54, 56), (255, 255, 255), 40, 96)


def paper():
    rng = np.random.default_rng(7); fib = np.zeros((H, W), np.float32)
    for _ in range(520):                                                     # sợi giấy dó
        x, y, a = rng.random() * W, rng.random() * H, rng.random() * 6.28
        for _ in range(int(rng.integers(20, 90))):
            a += rng.normal(0, .09); x += np.cos(a); y += np.sin(a)
            if 0 <= x < W and 0 <= y < H: fib[int(y), int(x)] = max(fib[int(y), int(x)], .2)
    cloud = fbm(2, 2, 201, 3)
    save('paper', np.clip(.16 * np.clip(cloud, 0, 1) + fib * .55, 0, .4), np.clip(.35 * np.clip(-cloud, 0, 1), 0, .4), (84, 70, 48), (255, 255, 255), 40, 92)


# ---- Nét chữ ----
class Vec(C.Structure): _fields_ = [('x', C.c_long), ('y', C.c_long)]
class Gen(C.Structure): _fields_ = [('d', C.c_void_p), ('f', C.c_void_p)]
class Bmp(C.Structure): _fields_ = [('rows', C.c_uint), ('width', C.c_uint), ('pitch', C.c_int), ('buf', C.c_void_p), ('ng', C.c_ushort), ('pm', C.c_ubyte), ('plm', C.c_ubyte), ('pal', C.c_void_p)]
class Outline(C.Structure): _fields_ = [('nc', C.c_short), ('np', C.c_short), ('pts', C.c_void_p), ('tags', C.c_void_p), ('ct', C.c_void_p), ('flags', C.c_int)]
class Slot(C.Structure): _fields_ = [('lib', C.c_void_p), ('face', C.c_void_p), ('next', C.c_void_p), ('gi', C.c_uint), ('gen', Gen), ('met', C.c_long * 8), ('lh', C.c_long), ('lv', C.c_long), ('adv', Vec), ('fmt', C.c_int), ('bmp', Bmp), ('bl', C.c_int), ('bt', C.c_int), ('outline', Outline)]
class Face(C.Structure): _fields_ = [(n, C.c_long) for n in ('nf', 'fi', 'ff', 'sf', 'ng')] + [('fam', C.c_char_p), ('sty', C.c_char_p), ('nfs', C.c_int), ('as_', C.c_void_p), ('ncm', C.c_int), ('cm', C.c_void_p), ('gen', Gen), ('bbox', C.c_long * 4), ('upm', C.c_ushort), ('asc', C.c_short), ('desc', C.c_short), ('hei', C.c_short), ('maw', C.c_short), ('mah', C.c_short), ('up', C.c_short), ('ut', C.c_short), ('glyph', C.POINTER(Slot))]
MOVE = C.CFUNCTYPE(C.c_int, C.POINTER(Vec), C.c_void_p); CONIC = C.CFUNCTYPE(C.c_int, C.POINTER(Vec), C.POINTER(Vec), C.c_void_p); CUBIC = C.CFUNCTYPE(C.c_int, C.POINTER(Vec), C.POINTER(Vec), C.POINTER(Vec), C.c_void_p)
class Funcs(C.Structure): _fields_ = [('m', MOVE), ('l', MOVE), ('q', CONIC), ('c', CUBIC), ('shift', C.c_int), ('delta', C.c_long)]


def glyphs():
    ft = C.CDLL('libfreetype.so.6'); lib = C.c_void_p(); ft.FT_Init_FreeType(C.byref(lib))
    path = b'/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc'; faces = {}
    for i in range(8):
        f = C.POINTER(Face)()
        if ft.FT_New_Face(lib, path, C.c_long(i), C.byref(f)) == 0: faces.setdefault(f.contents.fam.decode(), f)
    sets = {'Noto Serif CJK TC': '帥仕相俥炮兵將士象馬車砲卒', 'Noto Serif CJK SC': '帅马车将'}
    out = {}
    for fam, chars in sets.items():
        f = faces[fam]
        for ch in chars:
            ft.FT_Load_Glyph(f, ft.FT_Get_Char_Index(f, C.c_ulong(ord(ch))), 1)  # NO_SCALE: toạ độ gốc của phông
            ops = []
            def p(v): return (v.contents.x, v.contents.y)
            fn = Funcs(MOVE(lambda a, _: ops.append(('M', p(a))) or 0), MOVE(lambda a, _: ops.append(('L', p(a))) or 0), CONIC(lambda a, b, _: ops.append(('Q', p(a), p(b))) or 0), CUBIC(lambda a, b, c, _: ops.append(('C', p(a), p(b), p(c))) or 0), 0, 0)
            ft.FT_Outline_Decompose(C.byref(f.contents.glyph.contents.outline), C.byref(fn), None)
            xs = [q[0] for o in ops for q in o[1:]]; ys = [q[1] for o in ops for q in o[1:]]
            cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2; big = max(max(xs) - min(xs), max(ys) - min(ys))
            k = 100 / f.contents.upm * min(1.06, 960 / big)                      # cỡ 100, chữ nhỏ được nới cho đều nhau
            d = ''.join(('Z' if o[0] == 'M' and i else '') + o[0] + ' '.join(f'{round((q[0] - cx) * k, 1):g} {round((cy - q[1]) * k, 1):g}' for q in o[1:]) for i, o in enumerate(ops)) + 'Z'
            out[ch] = d.replace(' -', '-')
    js = f'{ROOT}/js/board.js'; s = open(js, encoding='utf8').read()
    s = re.sub(r'\n?/\* Nét chữ:.*\Z', '', s, flags=re.S).rstrip() + '\n/* Nét chữ: sinh bởi tools/make-board-art.py từ Noto Serif CJK Bold (SIL OFL 1.1), khung 100 x 100 quanh gốc toạ độ. */\nBoard.strokes = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n'
    open(js, 'w', encoding='utf8').write(s); print('chữ', len(out), 'nét', sum(map(len, out.values())) // 1024, 'KB')


what = sys.argv[1:] or ['van', 'chu']
if 'van' in what: wood(); stone(); paper()
if 'chu' in what: glyphs()
