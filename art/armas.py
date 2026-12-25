"""Espada de recruta e machado de Cravo. O cabo passa pela origem e a lâmina sobe em +Y, como nas armas da KayKit."""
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


def build(finish, out):
    pintura.BRASAS.clear(); finish(sword(True), 'arma_simples', out, size=512, rigid=True, ao_dist=.05); finish(sword(), 'arma_recruta', out, size=512, rigid=True, ao_dist=.05); finish(axe(), 'arma_cravo', out, size=512, rigid=True, ao_dist=.08)
