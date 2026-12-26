"""Armas iniciais das classes e machado de Cravo. O cabo passa pela origem e a lâmina sobe em +Y, como nas armas da KayKit."""
import numpy as np
import pintura
from pecas import *

I = np.eye(3)
def tube(rows, mat, n=8, p=2.0, **kw): return loft([ellipse((0, y, 0), (1, 0, 0), (0, 0, 1), rx, rz, n, p) for y, rx, rz in rows], mat, **kw)


def sword(plain=False):
    """A de recruta é reta e gasta, sem enfeite; a melhorada tem latão, pedra e letras de luz."""
    blade, trim = ('lamina_gasta', 'ferro') if plain else ('lamina', 'latao')
    P = []; L = .96; y0 = .115; rows = []
    # Lâmina com vinco central e canal; corte vivo nos dois lados.
    for t, w, th in ((0, .030, .0065), (.12, .029, .0063), (.5, .0265, .0056), (.82, .023, .0046), (.94, .015, .0034), (1.0, .0015, .001)):
        y = y0 + L * t; k = .0 if t > .7 else .0022
        rows.append(np.array([(w, y, 0), (w * .55, y, th), (w * .16, y, th - k), (-w * .16, y, th - k), (-w * .55, y, th), (-w, y, 0), (-w * .55, y, -th), (-w * .16, y, -th + k), (w * .16, y, -th + k), (w * .55, y, -th)]))
    P.append(loft(rows, blade, uv=1.6)); P[-1].flat = True
    g = [(-.115, .012), (-.120, -.004), (-.106, -.016), (-.03, -.010), (0, -.014), (.03, -.010), (.106, -.016), (.120, -.004), (.115, .012), (.035, .012), (.018, .026), (-.018, .026), (-.035, .012)]; q = extrude(g, .026, .005, trim); P.append(q.move(t=(0, y0 - .014, 0)))
    for z in () if plain else (1, -1): P += gem((0, y0 - .012, z * .011), (0, 0, z), (0, 1, 0), .015)
    P.append(tube([(-.090, .0125, .0110), (-.05, .0150, .0130), (.0, .0160, .0140), (.05, .0150, .0130), (.100, .0135, .0115)], 'couro_escuro'))
    for y in np.linspace(-.078, .088, 8): P.append(tube([(y - .004, .0150, .0130), (y, .0178, .0158), (y + .004, .0150, .0130)], 'couro', n=7, caps=(False, False)))
    P.append(tube([(-.088, .010, .010), (-.094, .019, .019), (-.108, .022, .022), (-.124, .015, .015), (-.150, .006, .006), (-.160, .002, .002)], trim)); P.append(tube([(-.103, .0235, .0235), (-.108, .0255, .0255), (-.113, .0235, .0235)], trim, caps=(False, False)))
    return P


def axe():
    P = []; top, bot = 1.02, -.62
    P.append(tube([(bot, .021, .023), (-.3, .020, .022), (0, .019, .022), (.5, .020, .023), (top + .05, .021, .024)], 'madeira', n=8))
    for y in np.linspace(-.13, .13, 9): P.append(tube([(y - .013, .0225, .0250), (y, .0250, .0275), (y + .013, .0225, .0250)], 'couro_cravo', n=8, caps=(False, False)))
    P.append(tube([(bot - .015, .026, .028), (bot, .032, .034), (bot + .055, .030, .032), (bot + .06, .024, .026)], 'ferro_cravo')); 
    for y in (.36, .62): P.append(tube([(y, .024, .027), (y + .003, .030, .033), (y + .045, .030, .033), (y + .048, .024, .027)], 'ferro_cravo', caps=(False, False)))
    # Lâmina larga em meia-lua, com dentes de uso. O gume fica em -X, como no machado da KayKit.
    a = np.linspace(1.02, -1.02, 13); edge = [(.115 + .275 * np.cos(x * .93), .285 * np.sin(x) * 1.18) for x in a]; edge[4] = (edge[4][0] - .020, edge[4][1]); edge[9] = (edge[9][0] - .014, edge[9][1] - .006)
    poly = [(.03, .105), (.10, .115), (.165, .175)] + edge + [(.150, -.175), (.10, -.105), (.03, -.095)]; bev = [.006] * 3 + [.040] * 13 + [.006] * 3; bev[3] = bev[15] = .014
    q = extrude(poly, .030, bev, 'ferro_brasa', uv=1.4); q.v[:, 2] *= np.where(q.v[:, 0] > .24, .55, 1.0); R = np.diag([-1.0, 1.0, -1.0]); q.v = q.v @ R.T + [0, .86, 0]; P.append(fix(q))
    # Esporão atrás e luva de ferro com rebites.
    s = extrude([(-.02, .055), (-.02, -.055), (-.115, -.035), (-.205, .012), (-.120, .040)], .034, .009, 'ferro_cravo'); s.v = s.v @ R.T + [0, .87, 0]; P.append(fix(s)); P.append(box((-.006, .865, 0), I, (.092, .245, .066), 'ferro_cravo', bevel=.010, flat=True))
    for y in (.775, .865, .955):
        for sx in (1, -1): P.append(dome((-.018, y, sx * .033), (0, 0, sx), .011, .009, 'latao'))
    P.append(tube([(top + .02, .026, .028), (top + .03, .030, .032), (top + .075, .022, .024), (top + .12, .002, .002)], 'ferro_cravo', n=6))
    # Dois cravos atravessam o olho do machado.
    for y, d in ((.80, (1, .25, .0)), (.925, (1, .55, .0))): P.append(nail((.045, y, 0), d, .17, .015))
    pintura.BRASAS[:] = [(np.array([-.17, .90, z]), .17) for z in (.015, -.015)] + [(np.array([.05, y, 0]), .07) for y in (.80, .925)]
    return P


def staff():
    """Cajado de Freixo: galho torto, forquilha amarrada e uma pedra de mana bruta."""
    P = []; bot, top = -.90, .86; ys = np.linspace(bot, top, 13); bow = lambda y: np.array([.016 * np.sin(y * 4.1 + .6) - .016 * np.sin(.6), 0, .010 * np.sin(y * 5.3)]) * smooth(.10, .30, abs(y))
    P.append(loft([ellipse(np.array([0, y, 0]) + bow(y), (1, 0, 0), (0, 0, 1), r, r, 8, 2.0, i * .35) for i, y in enumerate(ys) for r in [.0165 + .003 * abs(np.sin(i * 1.7)) * (abs(y) > .12) + .003 * smooth(.5, .86, y)]], 'cabo_claro', uv=.9))
    # Forquilha: três galhos que fecham em volta da pedra.
    t0 = np.array([0, top - .02, 0]) + bow(top); mid = t0 + [0, .155, 0]
    for a, L, k in ((.3, .27, 1.0), (2.5, .235, .9), (4.4, .20, .85)):
        o = np.array([np.cos(a), 0, np.sin(a)]); path = [t0 + o * x * k + np.array([0, y * L / .27, 0]) for x, y in ((.004, -.03), (.030, .035), (.058, .100), (.064, .160), (.048, .220), (.016, .270))]; rr = []
        for i, p in enumerate(path): d = path[min(5, i + 1)] - path[max(0, i - 1)]; s, u, _ = frame(d, o); r = (.0150, .0140, .0120, .0100, .0075, .0025)[i]; rr.append(ellipse(p, s, u, r, r, 6))
        P.append(fix(loft(rr, 'cabo_claro', uv=.9)))
    P.append(fix(loft([ellipse(mid + [0, y, 0], (1, 0, 0), (0, 0, 1), r, r * .86, 6) for y, r in ((-.062, .004), (-.024, .032), (.018, .036), (.070, .004))], 'mana', flat=True, uv=1.3, line=.5)))
    for y0, n in ((-.075, 11), (top - .075, 5)):
        for i in range(n): y = y0 + i * .0145; c = np.array([0, y, 0]) + bow(y); r = .0185 if y0 < 0 else .0235; P.append(loft([ellipse(c + [0, z, 0], (1, 0, 0), (0, 0, 1), r + g, r + g, 8) for z, g in ((-.0075, -.003), (0, .003), (.0075, -.003))], 'couro_escuro' if y0 < 0 else 'corda', caps=(False, False), uv=.7, line=.5))
    P.append(tube([(bot - .012, .017, .017), (bot - .008, .023, .023), (bot + .05, .022, .022), (bot + .054, .018, .018)], 'ferro', uv=.7)); return P


def dagger():
    """Presa: lâmina curta e curva como um dente, sem guarda, com cabo de osso enrolado em pano."""
    P = []; rows = []
    for t, w, th in ((0, .021, .0060), (.10, .025, .0060), (.40, .023, .0054), (.72, .016, .0042), (.92, .007, .0028), (1, .001, .0010)):
        y = .068 + .34 * t; x = -.062 * t ** 2.1 + .006 * np.sin(t * 3.1); rows.append(np.array([(x + w, y, 0), (x + w * .45, y, th), (x - w * .35, y, th * .75), (x - w, y, 0), (x - w * .35, y, -th * .75), (x + w * .45, y, -th)]))
    q = loft(rows, 'lamina_gasta', uv=1.6); q.flat = True; P.append(q)
    P.append(tube([(.050, .015, .013), (.053, .024, .016), (.070, .025, .015), (.076, .018, .010)], 'ferro', uv=.8)); P.append(tube([(-.075, .0130, .0115), (0, .0150, .0130), (.056, .0135, .0120)], 'couro_escuro'))
    for y in np.linspace(-.062, .044, 7): P.append(tube([(y - .0075, .0135, .0118), (y, .0172, .0152), (y + .0075, .0135, .0118)], 'lenco', n=7, caps=(False, False), uv=.8))
    P.append(tube([(-.072, .012, .011), (-.078, .019, .017), (-.092, .018, .016), (-.104, .007, .006)], 'ferro', uv=.8)); return P


def hatchet():
    """Machado de Lenha: ferramenta, não arma. Cabo curvo, cunha de ferro e fio batido."""
    P = []; ys = np.linspace(-.17, .60, 10); P.append(loft([ellipse((.012 * np.sin((y + .17) * 5.2) - .012 * np.sin(.17 * 5.2), y, 0), (1, 0, 0), (0, 0, 1), .0195 + .006 * smooth(-.10, -.17, y), .0145 + .003 * smooth(-.10, -.17, y), 8, 2.3) for y in ys], 'cabo_claro', uv=.9)); hx_ = .012 * np.sin(.70 * 5.2) - .012 * np.sin(.17 * 5.2)
    a = np.linspace(1, -1, 9); edge = [(.185 + .030 * np.cos(x * 1.3), .512 + .105 * x - .012) for x in a]; edge[3] = (edge[3][0] - .009, edge[3][1])
    q = extrude([(-.050, .555), (.030, .560), (.095, .568)] + edge + [(.100, .462), (.030, .478), (-.050, .482)], .040, [.007] * 3 + [.024] * 9 + [.007] * 3, 'ferro_velho', uv=1.3); q.v[:, 2] *= np.interp(q.v[:, 0], [-.05, .03, .20], [1.05, 1.05, .30]); q.v = q.v @ np.diag([-1.0, 1.0, -1.0]) + [hx_, 0, 0]; P.append(fix(q))
    P.append(box((hx_, .602, 0), I, (.030, .012, .010), 'ferro', bevel=.002, flat=True, line=.3))
    for i in range(7): y = -.060 + i * .0165; P.append(loft([ellipse((.012 * np.sin((y + z + .17) * 5.2) - .012 * np.sin(.17 * 5.2), y + z, 0), (1, 0, 0), (0, 0, 1), .0200 + g, .0155 + g, 8) for z, g in ((-.0085, -.001), (0, .0030), (.0085, -.001))], 'couro', caps=(False, False), uv=.7, line=.5))
    return P


def shield():
    """Escudo remendado: tábuas redondas, aro de ferro partido, chapa pregada e corda. A frente é +Z e a mão fica na origem."""
    P = []; R = .36; z0 = .085; n = 24; t = np.linspace(0, 2 * np.pi, n, endpoint=False); wob = 1 + .018 * np.sin(t * 5 + 1) + np.where(np.abs(t - 1.05) < .2, -.055, 0); C = np.stack([np.cos(t), np.sin(t)], 1) * wob[:, None]
    lay = lambda k, z: np.concatenate([C * R * k, np.full((n, 1), z)], 1); P.append(loft([lay(.06, z0 - .002), lay(.55, z0 - .008), lay(.985, z0 - .026), lay(.985, z0), lay(.60, z0 + .024), lay(.06, z0 + .034)], 'tabua', uv=.95))
    rim = lay(1.0, z0 - .013); o = unit(rim * [1, 1, 0]); keep = slice(5, n); P.append(strap(rim[keep], o[keep], .044, .011, 'ferro_velho', uv=.7)); P += [dome(rim[i] * [.955, .955, 1] + [0, 0, .021], (0, 0, 1), .011, .008, 'ferro') for i in range(5, n, 3)]
    q = loft([ellipse((0, 0, z), (1, 0, 0), (0, 1, 0), r, r, 12) for z, r in ((z0 + .020, .108), (z0 + .034, .104), (z0 + .036, .078), (z0 + .064, .060), (z0 + .080, .026))], 'ferro_velho', uv=1.1); P.append(q)
    # Remendos: chapa torta pregada, tábua atravessada e a rachadura costurada com corda.
    a = np.radians(24); M = np.array([[np.cos(a), -np.sin(a), 0], [np.sin(a), np.cos(a), 0], [0, 0, 1]]); pl = np.array([-.175, .145, z0 + .020]); P.append(box(pl, M.T, (.165, .120, .010), 'ferro', bevel=.004, flat=True, uv=1.0))
    for x in (-.064, .064):
        for y in (-.042, .042): P.append(dome(pl + M @ np.array([x, y, .005]), (0, 0, 1), .009, .007, 'latao'))
    b = np.radians(-12); M2 = np.array([[np.cos(b), -np.sin(b), 0], [np.sin(b), np.cos(b), 0], [0, 0, 1]]); pb = np.array([.03, -.205, z0 + .017]); P.append(box(pb, M2.T, (.40, .062, .016), 'cabo_claro', bevel=.004, uv=.9))
    for x in (-.165, .165): P.append(dome(pb + M2 @ np.array([x, 0, .008]), (0, 0, 1), .010, .008, 'ferro'))
    for i, y in enumerate(np.linspace(.04, .25, 5)): x = .196 - i * .008; s_ = .030 * (1 if i % 2 else -1); path = np.array([[x - .030, y - s_ * .5, z0 + .010], [x, y, z0 + .030 - .02 * y], [x + .030, y + s_ * .5, z0 + .006]]); d = path[2] - path[0]; P.append(loft([ellipse(p, unit(np.cross(d, (0, 0, 1))), (0, 0, 1), .0065, .0065, 6) for p in path], 'corda', uv=.6, line=.4))
    # Atrás: travessa, alça de couro para o braço e o cabo.
    for y in (-.150, .150): P.append(box((0, y, z0 - .018), I, (.50, .050, .018), 'cabo_claro', bevel=.004, uv=.7))
    P.append(tube([(-.150, .013, .012), (-.075, .0155, .0145), (.075, .0155, .0145), (.150, .013, .012)], 'cabo_claro'))
    for y in (-.140, .140): P.append(box((0, y, .034), I, (.030, .022, .072), 'ferro', bevel=.003, flat=True, uv=.6))
    return P


def glass_sword():
    """Espada de Vidro: lâmina facetada como cristal lascado, presa em uma guarda fina de prata."""
    P = []; rows = []; y0 = .100
    for t, l, r, th in ((0, .024, .026, .0090), (.07, .041, .036, .0110), (.24, .034, .040, .0105), (.31, .041, .036, .0105), (.52, .034, .035, .0095), (.60, .038, .029, .0090), (.80, .027, .028, .0075), (.90, .021, .016, .0055), (1, .002, .001, .0010)):
        y = y0 + .98 * t; m = .006 * np.sin(t * 11); rows.append(np.array([(r, y, 0), (m + r * .30, y, th), (m - l * .35, y, th * .8), (-l, y, 0), (m - l * .30, y, -th), (m + r * .35, y, -th * .8)]))
    q = loft(rows, 'vidro', uv=1.5, line=.7); q.flat = True; P.append(q)
    # Guarda em duas garras que seguram o vidro.
    for sg in (1, -1):
        g = extrude([(.0, -.012), (.060, -.016), (.108, .006), (.122, .052), (.094, .022), (.050, .010), (.034, .046), (.022, .012), (.0, .012)], .020, .005, 'ferro'); g.v = g.v @ np.diag([sg, 1, sg]) + [0, y0 - .010, 0]; P.append(fix(g))
    P += gem((0, y0 - .008, .010), (0, 0, 1), (0, 1, 0), .013, rim='ferro')[1:]; P.append(tube([(-.095, .0125, .0110), (.0, .0158, .0138), (.092, .0135, .0115)], 'couro_runa'))
    for y in np.linspace(-.080, .078, 7): P.append(tube([(y - .005, .0145, .0125), (y, .0176, .0156), (y + .005, .0145, .0125)], 'couro_escuro', n=7, caps=(False, False)))
    P.append(tube([(-.090, .011, .011), (-.096, .018, .018), (-.108, .018, .018), (-.112, .010, .010)], 'ferro')); k = tube([(-.108, .006, .006), (-.124, .014, .014), (-.150, .001, .001)], 'vidro', n=5); k.flat = True; P.append(k)
    return P


def scythe():
    """Foice de Tecelão: haste torta, lâmina de tear e o fio que prende uma na outra. O gume aponta para -X, como nos machados."""
    P = []; bot, top = -.82, 1.02; bow = lambda y: np.array([.030 * np.sin((y - .1) * 2.6) * smooth(.12, .5, abs(y)), 0, 0]); ys = np.linspace(bot, top, 14)
    P.append(loft([ellipse(np.array([0, y, 0]) + bow(y), (1, 0, 0), (0, 0, 1), r, r, 8, 2.0, i * .3) for i, y in enumerate(ys) for r in [.0165 + .0025 * abs(np.sin(i * 2.1)) * (abs(y) > .35) + .004 * smooth(.6, 1, y)]], 'bainha', uv=.9))
    h = np.array([0, top - .07, 0]) + bow(top - .07); a = np.linspace(0, 1, 11); outer = [(.72 * t - .02, .115 + .10 * np.sin(t * 2.2) - .47 * t ** 2.3) for t in a]; inner = [(.72 * t + .02, .115 + .10 * np.sin(t * 2.2) - .47 * t ** 2.3 - .135 * (1 - t) ** .75 - .012) for t in a[:-1]]
    poly = [(-.06, .02), (-.05, .10)] + outer + inner[::-1]; bev = [.005] * 2 + [.006] * 11 + [.030 * (1 - .6 * t) for t in a[:-1]][::-1]
    q = extrude(poly, .022, bev, 'lamina_foice', uv=1.3); q.v[:, 2] *= np.interp(q.v[:, 0], [0, .7], [1.1, .45]); q.v = q.v @ np.diag([-1.0, 1.0, -1.0]) + h; P.append(fix(q))
    # O fio amarra a lâmina e a haste; dois anéis de ferro seguram as pontas.
    for y0, n, m, r in ((top - .150, 13, 'fio', .0275), (-.075, 10, 'couro_escuro', .0185), (.27, 8, 'fio_escuro', .0190), (-.40, 8, 'fio', .0195)):
        for i in range(n): y = y0 + i * .0150; c = np.array([0, y, 0]) + bow(y); P.append(loft([ellipse(c + [0, z, 0], (1, 0, 0), (0, 0, 1), r + g, r + g, 8) for z, g in ((-.0078, -.003), (0, .003), (.0078, -.003))], m, caps=(False, False), uv=.7, line=.5))
    c = bow(top); P.append(tube([(top - .01, .020, .020), (top, .029, .029), (top + .035, .027, .027), (top + .075, .003, .003)], 'ferro', n=6).move(t=c)); c = bow(bot)
    # Na outra ponta, um fuso faz de contrapeso.
    P += [tube([(bot - .10, .003, .003), (bot - .06, .012, .012), (bot + .03, .022, .022), (bot + .04, .016, .016)], 'ferro').move(t=c), tube([(bot + .045, .019, .019), (bot + .075, .034, .034), (bot + .115, .034, .034), (bot + .155, .018, .018)], 'fio', n=9).move(t=c)]
    return P


def guard_sword():
    """Espada de Guarda: lâmina larga e curta, lascada, com guarda quadrada de ferro."""
    P = []; rows = []; y0 = .110
    for t, l, r, th in ((0, .037, .037, .0075), (.10, .036, .036, .0072), (.30, .034, .035, .0068), (.34, .028, .035, .0066), (.38, .034, .034, .0065), (.60, .032, .032, .0060), (.64, .032, .027, .0058), (.69, .031, .031, .0056), (.88, .028, .028, .0048), (1, .002, .002, .0010)):
        y = y0 + .80 * t; rows.append(np.array([(r, y, 0), (r * .45, y, th), (-l * .45, y, th), (-l, y, 0), (-l * .45, y, -th), (r * .45, y, -th)]))
    q = loft(rows, 'lamina_gasta', uv=1.5); q.flat = True; P.append(q); P.append(extrude([(-.105, -.016), (.105, -.016), (.112, .0), (.105, .016), (.040, .018), (0, .030), (-.040, .018), (-.105, .016), (-.112, .0)], .030, .006, 'ferro_guarda').move(t=(0, y0 - .012, 0)))
    P.append(tube([(-.095, .0150, .0135), (0, .0180, .0160), (.095, .0165, .0145)], 'couro_escuro'))
    for y in np.linspace(-.080, .080, 7): P.append(tube([(y - .005, .0165, .0145), (y, .0196, .0176), (y + .005, .0165, .0145)], 'couro', n=7, caps=(False, False)))
    q = tube([(-.092, .012, .012), (-.098, .024, .020), (-.120, .026, .022), (-.128, .012, .010)], 'ouro_velho', n=6); q.flat = True; P.append(q); return P


def tower_shield():
    """Escudo de torre do Conclave: chapa curva, aro grosso e o selo raspado. A frente é +Z e a mão fica na origem."""
    P = []; W, H, z0 = .235, .335, .105; u = np.linspace(-1, 1, 9); ys = [(-1.0, .80), (-.90, .95), (-.5, 1.0), (0, 1.0), (.5, 1.0), (.90, .98), (1.0, .90)]
    f = lambda x, y, d=0: np.array([x * W, y * H + (.050 * (1 - abs(x)) if y > .99 else -.075 * (1 - abs(x)) if y < -.99 else 0), z0 - .075 * x * x + d]); g = np.array([[f(x * k, y) for x in u] for y, k in ys]); n = len(u); m = len(ys); v = np.concatenate([g.reshape(-1, 3), g.reshape(-1, 3) - [0, 0, .016]]); k = n * m; F = []
    for j in range(m - 1):
        for i in range(n - 1): q = [j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i]; F += [q, [a + k for a in q[::-1]]]
    rim = list(range(n)) + [j * n + n - 1 for j in range(1, m)] + [(m - 1) * n + i for i in range(n - 2, -1, -1)] + [j * n for j in range(m - 2, 0, -1)]
    for a, b in zip(rim, rim[1:] + rim[:1]): F.append([b, a, a + k, b + k])
    P.append(fix(Part(v, F, 'escudo_selo', uv=1.5))); e = v[rim]; mid = np.array([0, 0, z0 - .03]); out = unit((e - mid) * [1, 1, 0]); st = strap(e + [0, 0, -.008], out, .040, .013, 'ferro_velho', closed=True, uv=.8); P.append(st)
    P += [dome(e[i] * [.93, .945, 1] + [0, 0, .001], (e[i][0] * 1.2, 0, 1), .0125, .009, 'ferro_velho') for i in range(0, len(rim), 2)]
    P.append(tube([(0, .062, .062), (.014, .058, .058), (.034, .040, .040), (.042, .014, .014)], 'ferro_velho', n=8, caps=(False, True)).move(np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]]), (0, .03, z0 - .002)))
    for y in (-.62, .68): P.append(strap(np.array([f(x, y, .001) for x in u]), np.array([(x * .5, 0, 1) for x in u]), .030, .007, 'ferro_velho', uv=.8, line=.5))
    P.append(tube([(-.120, .014, .013), (0, .0175, .0160), (.120, .014, .013)], 'couro_escuro'))
    for y in (-.115, .115): P.append(box((0, y, .040), I, (.032, .022, .084), 'ferro', bevel=.003, flat=True, uv=.6))
    return P


def hammer():
    """Martelo de forja: cabeça quadrada de um lado, cunha do outro. É ferramenta de quem bate o dia todo."""
    P = [loft([ellipse((0, y, 0), (1, 0, 0), (0, 0, 1), rx, rz, 8, 2.4) for y, rx, rz in ((-.130, .022, .018), (-.110, .021, .017), (0, .0180, .0155), (.12, .0165, .0140), (.285, .0175, .0150))], 'cabo_claro', uv=.9)]; y = .262
    sec = lambda x, h, d: np.array([(x, y + a * h, b * d) for a, b in ((1, .72), (.72, 1), (-.72, 1), (-1, .72), (-1, -.72), (-.72, -1), (.72, -1), (1, -.72))]); q = loft([sec(x, h, d) for x, h, d in ((-.092, .029, .029), (-.086, .034, .034), (-.058, .034, .034), (-.046, .027, .027), (-.028, .033, .030), (.028, .033, .030), (.050, .024, .027), (.096, .006, .028))], 'ferro_velho', uv=1.4); q.flat = True; P.append(q)
    P.append(box((0, y + .036, 0), I, (.026, .010, .010), 'ferro', bevel=.002, flat=True, line=.3))
    for i in range(6): z = -.070 + i * .016; P.append(tube([(z - .008, .0190, .0165), (z, .0222, .0195), (z + .008, .0190, .0165)], 'couro', caps=(False, False), uv=.7, line=.5))
    return P


def crossbow():
    """Besta de vigia: coronha de madeira, arco de aço curvo, corda armada e virote no trilho. Aponta para +Z e a mão fecha no punho, na origem."""
    P = []; sec = lambda z, y, w, h, p=3.0: ellipse((0, y, z), (1, 0, 0), (0, 1, 0), w, h, 8, p)
    P.append(loft([sec(*r) for r in ((-.300, .066, .020, .030), (-.292, .066, .026, .037), (-.240, .068, .025, .035), (-.215, .074, .020, .027), (-.060, .079, .023, .030), (.060, .080, .027, .034), (.200, .078, .026, .031), (.420, .080, .024, .027), (.560, .082, .026, .029), (.575, .082, .020, .022))], 'madeira', uv=.9))
    P.append(loft([ellipse((0, y, z), (1, 0, 0), (0, 0, 1), w, d, 8, 2.4) for y, z, w, d in ((.060, .012, .017, .024), (.0, .0, .0165, .0195), (-.060, -.010, .0165, .0190), (-.082, -.014, .020, .023), (-.092, -.015, .014, .016))], 'cabo_claro', uv=.8))
    for y, z in ((.034, .006), (-.050, -.008)): P.append(tube([(y - .007, .0185, .0225), (y, .0205, .0245), (y + .007, .0185, .0225)], 'couro_escuro', caps=(False, False), uv=.7, line=.5).move(t=(0, 0, z)))
    P.append(strap(np.array([(0, .054, .070), (0, .010, .062), (0, -.050, .050), (0, -.105, .010)]), np.array([(0, 0, 1), (0, 0, 1), (0, -.2, 1), (0, -.5, 1)]), .010, .006, 'ferro', uv=.7, line=.4))
    # Arco: aço achatado, grosso no meio, com as pontas para trás.
    x = np.linspace(-1, 1, 13); path = np.stack([x * .400, .084 + .012 * (1 - x ** 2), .520 - .150 * np.abs(x) ** 1.8], 1); rr = []
    for q, u, d in zip(path, x, np.gradient(path, axis=0)): s, up, _ = frame(d); k = 1 - .52 * abs(u); rr.append(ellipse(q, s, up, .0125 * k + .002, .0260 * k + .003, 6, 2.8))
    q = loft(rr, 'ferro_velho', uv=1.2); q.flat = True; P.append(q)
    for sg in (-1, 1): P.append(dome(path[0 if sg < 0 else -1] + [0, 0, .004], (sg, 0, -.3), .017, .014, 'ferro', seg=6))
    P.append(box((0, .086, .512), I, (.074, .086, .046), 'ferro', bevel=.008, flat=True, uv=1.0))
    for z in (.488, .536): P.append(strap(np.array([(-.034, .040, z), (-.036, .086, z), (-.026, .126, z), (.026, .126, z), (.036, .086, z), (.034, .040, z)]), np.array([(-1, -.3, 0), (-1, 0, 0), (-.5, 1, 0), (.5, 1, 0), (1, 0, 0), (1, -.3, 0)]), .013, .006, 'corda', uv=.7, line=.4))
    nut = np.array([0, .116, .125]); t = np.linspace(0, 1, 5)[:, None]
    for sg in (-1, 1): tip = path[0 if sg < 0 else -1]; a = tip + (nut + [sg * .012, 0, 0] - tip) * t; rr = [ellipse(p, *frame(nut - tip)[:2], .0042, .0042, 4) for p in a]; P.append(loft(rr, 'corda', uv=.8, line=.6))
    P.append(tube([(-.016, .017, .017), (.016, .017, .017)], 'ferro', n=8).move(np.array([[0, 1, 0], [1, 0, 0], [0, 0, 1]]), nut - [0, .010, .004]))
    # Virote no trilho.
    e = np.array([0, .118, 0]); P.append(loft([ellipse(e + [0, 0, z], (1, 0, 0), (0, 1, 0), .0062, .0062, 5) for z in (.130, .590)], 'cabo_claro', uv=.8, line=.5)); q = loft([np.array([e + [a * w, b * w, z] for a, b in ((1, 0), (0, 1), (-1, 0), (0, -1))]) for z, w in ((.580, .007), (.596, .017), (.680, .001))], 'ferro', uv=1.0); q.flat = True; P.append(q)
    for g in (0, 1.57, 3.14): n = np.array([np.cos(g), np.sin(g), 0]); k = np.array([-n[1], n[0], 0]); v = [e + [0, 0, .142], e + [0, 0, .150] + n * .021, e + [0, 0, .215] + n * .017, e + [0, 0, .232]]; P.append(Part([p + k * .0012 for p in v] + [p - k * .0012 for p in v], [[0, 1, 2, 3], [7, 6, 5, 4]], 'pena', uv=.8, line=0))
    # Estribo na ponta e alavanca do lado.
    x = np.linspace(-.35, np.pi + .35, 9); a = np.stack([np.cos(x) * .040, 0 * x + .082, .600 + np.sin(x) * .052], 1); P.append(loft([ellipse(p, *frame(d)[:2], .0062, .0062, 5) for p, d in zip(a, np.gradient(a, axis=0))], 'ferro', uv=.8, line=.6))
    return P


def build(finish, out):
    pintura.BRASAS.clear(); finish(sword(True), 'arma_simples', out, size=512, rigid=True, ao_dist=.05); finish(sword(), 'arma_recruta', out, size=512, rigid=True, ao_dist=.05); finish(axe(), 'arma_cravo', out, size=512, rigid=True, ao_dist=.08)
    pintura.BRASAS.clear()
    for name, parts in (('arma_cajado', staff()), ('arma_adaga', dagger()), ('arma_machado', hatchet()), ('arma_escudo', shield()), ('arma_vidro', glass_sword()), ('arma_foice', scythe()), ('arma_guarda', guard_sword()), ('arma_torre', tower_shield()), ('arma_martelo', hammer()), ('arma_besta', crossbow())): finish(parts, name, out, size=512, rigid=True, ao_dist=.06)
