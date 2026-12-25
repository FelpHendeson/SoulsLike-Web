"""Peças de cenário do Ossuário: crânios, ossos, fichas, velas e o balcão. Uma pintura só para todas; o jogo separa cada peça pela posição em X."""
import numpy as np
import pintura
from armas import long_bone, token, tube
from contados import gear
from pecas import *

I = np.eye(3); X = np.array
PASSO = 20.0  # distância entre as peças no arquivo; src/render/assets.ts usa o mesmo número e a mesma ordem
ORDEM = ['cranio', 'femur', 'ficha', 'vela', 'chama', 'nicho', 'placa', 'lustre', 'balcao', 'prego', 'caveira', 'mural']


def head_():
    r = .105; rows = ((-.95, .42, .50, .28), (-.55, .62, .82, .14), (-.05, .88, 1.10, .0), (.45, .84, 1.02, -.04), (.82, .52, .66, -.08), (1.0, .10, .14, -.08)); P = [loft([ellipse((0, r + y * r, z * r), (1, 0, 0), (0, 0, 1), r * a, r * b, 8) for y, a, b, z in rows], 'osso_claro', uv=1.3)]
    P += [dome((s * r * .36, r * .88, r * .93), (s * .3, 0, 1), r * .25, .004, 'vazio', seg=6) for s in (-1, 1)] + [dome((0, r * .52, r * 1.02), (0, 0, 1), r * .12, .004, 'vazio', seg=3)]; return P
def small(c=(0, 0, 0), s=1.0, turn=0.0):
    """Crânio de poucas faces, para as paredes e prateleiras."""
    r = .105; P = [loft([ellipse((0, r + y * r, z * r), (1, 0, 0), (0, 0, 1), r * a, r * b, 6) for y, a, b, z in ((-.95, .46, .62, .22), (-.35, .76, 1.0, .08), (.45, .86, 1.04, -.04), (.98, .30, .40, -.08))], 'osso_claro', caps=(False, True), uv=1.3)]
    for q in (-1, 1):
        n = np.array([q * .42, .02, .9]); n /= np.linalg.norm(n); u = np.array([n[2], 0, -n[0]]); o = np.array([q * r * .38, r * .92, r * .96])
        P.append(Part(np.array([o + u * r * x + np.array([0, r * y, 0]) for x, y in ((-.24, -.20), (.24, -.20), (.20, .24), (-.20, .24))]), [[0, 1, 2, 3]], 'vazio'))
    M = np.array([[np.cos(turn), 0, np.sin(turn)], [0, 1, 0], [-np.sin(turn), 0, np.cos(turn)]])
    return [q.move(R=M * s, t=c) for q in P]
def mural():
    """Friso de quatro metros: três fiadas de crânios entre dois lintéis de osso."""
    rng = np.random.default_rng(5); P = []
    for row in range(3):
        for k in range(13): P += small((-1.86 + k * .305 + (row % 2) * .07, .34 + row * .275, .09), 1.28, float(rng.normal(0, .16)))
    for y in (.27, 1.19): P += [box((x, y, .12), I, (1.9, .10, .17), 'osso_roupa', bevel=.02, uv=.9) for x in (-.96, .96)]
    return P
def shelf():
    """Prateleira de quatro metros com três andares."""
    P = [box((0, y, .16), I, (3.5, .07, .34), 'gaveta', bevel=0, uv=.8) for y in (.62, 1.28, 1.94)] + [box((x, 1.22, .10), I, (.09, 1.75, .20), 'gaveta', bevel=0, uv=.8) for x in (-1.72, 0, 1.72)]
    return P + [box((x, y - .09, .33), I, (.26, .11, .016), 'papel', bevel=0, uv=1.2) for y in (.62, 1.28, 1.94) for x in (-1.2, -.42, .48, 1.25)]
def sign():
    """A senha do balcão: três zeros."""
    P = [box((0, 0, 0), I, (1.5, .72, .09), 'gaveta', bevel=.02, uv=1.0), box((0, 0, .035), I, (1.34, .56, .05), 'vazio', bevel=.006)]
    for x in (-.40, 0, .40): P.append(loft([ellipse((x, 0, z), (1, 0, 0), (0, 1, 0), a, b, 12) for a, b, z in ((.150, .220, .055), (.140, .210, .085), (.088, .152, .085), (.078, .142, .055))], 'gema', caps=(False, False), uv=1.0))
    return P + [tube([(.36, .012, .012), (1.4, .012, .012)], 'ferro_velho', n=5).move(t=(x, 0, 0)) for x in (-.6, .6)]
def lamp():
    """Lustre: roda dentada deitada, com fêmures e correntes."""
    P = gear(X([0, 0, 0]), X([[1, 0, 0], [0, 0, 1], [0, 1, 0]]).astype(float), 1.25, 18, .06, 'osso_claro', hole=.84)
    for i in range(8): a = i * np.pi / 4; c = X([np.cos(a), 0, np.sin(a)]); P.append(tube([(.05, .05, .05), (.26, .045, .045)], 'cera', n=6).move(t=c * 1.12)); P.append(tube([(-.42, .010, .010), (-.36, .05, .05), (-.05, .035, .035)], 'osso_claro', n=5).move(t=c * 1.12))
    for i in range(3): a = i * 2 * np.pi / 3; c = X([np.cos(a) * 1.0, 0, np.sin(a) * 1.0]); P.append(strap(X([c, X([0, 2.4, 0])]), X([c, c]), .05, .03, 'ferro_velho', uv=.6))
    return P
def counter():
    """Balcão de atendimento: tampo gasto, grade e a pilha de senhas."""
    P = [box((0, .52, 0), I, (3.0, 1.04, .62), 'gaveta', bevel=.02, uv=.7, flat=True), box((0, 1.08, .02), I, (3.2, .09, .80), 'cabo_claro', bevel=.018, uv=.8, flat=True)]
    P += [box((x, .52, .325), I, (.86, .74, .03), 'cabo_claro', bevel=.010, uv=.7, flat=True) for x in (-.98, 0, .98)] + [dome((x, .52, .34), (0, 0, 1), .05, .04, 'ferro_velho', seg=7) for x in (-.98, 0, .98)]
    P += [box((.95, 1.15 + i * .02, .05 + (i % 2) * .01), I, (.26, .018, .18), 'papel', bevel=.002) for i in range(5)]
    P += [tube([(1.12, .10, .10), (1.15, .12, .12), (1.18, .05, .05), (1.24, .055, .055), (1.29, .012, .012)], 'latao', n=9).move(t=(-.9, 0, .1))]
    return P + [tube([(1.12, .016, .016), (2.5, .016, .016)], 'ferro_velho', n=5).move(t=(x, 0, -.24)) for x in np.linspace(-1.5, 1.5, 9)] + [box((0, 2.5, -.24), I, (3.2, .07, .07), 'ferro_velho', bevel=.01)]


def build(finish, out):
    pintura.BRASAS.clear(); L = {
        'cranio': head_(), 'femur': [q.move(t=(0, .38, 0)) for q in long_bone(-.38, .30, .032)] + [dome((s * .035, .015, 0), (s * .5, -1, 0), .045, .05, 'osso_claro', seg=6) for s in (-1, 1)],
        'ficha': [token((0, 0, 0), .15, .085), tube([(-.01, .004, .004), (.34, .004, .004)], 'corda', n=3)],
        'vela': [tube([(0, .070, .070), (.04, .045, .045), (.20, .040, .040), (.22, .030, .030)], 'cera', n=5)], 'chama': [tube([(.23, .006, .006), (.27, .021, .021), (.37, .001, .001)], 'gema', n=4)],
        'nicho': shelf(), 'placa': sign(), 'lustre': lamp(), 'balcao': counter(), 'prego': [tube([(0, .055, .055), (.10, .040, .040), (.62, .004, .004)], 'osso_roupa', n=5)], 'caveira': small(), 'mural': mural()}
    parts = []
    for i, n in enumerate(ORDEM): parts += [fix(q).move(t=(i * PASSO, 0, 0)) for q in L[n]]
    finish(parts, 'ossos', out, size=1024, rigid=True, ao_dist=.12)
