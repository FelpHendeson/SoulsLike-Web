"""Uso: python3 art/construir.py [descartado|guarda|espadachim|mago2|assassino2|guardiao2|lamina2|ceifador2|mago3|assassino3|guardiao3|lamina3|ceifador3|cinzas|costelas|treino|cravo|esquecido|bento|zita|tome|colono|besteiro|ossario|lanceiro|acolita|portaosso|catraca|marga|crianca|aurel|othon|armas|armas2|ossos ...]  Precisa do módulo bpy 5.x, numpy, scipy e pillow."""
import os
import sys
import time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import bpy
from acabamento import finish

OUT = os.environ.get('ARTE_SAIDA') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '.cache', 'arte')

def main(names):
    os.makedirs(OUT, exist_ok=True)
    for n in names:
        t = time.time(); bpy.ops.wm.read_factory_settings(use_empty=True)
        if n in ('descartado', 'guarda', 'espadachim', 'mago2', 'assassino2', 'guardiao2', 'lamina2', 'ceifador2', 'mago3', 'assassino3', 'guardiao3', 'lamina3', 'ceifador3', 'cinzas', 'costelas', 'treino'):
            import heroi; B, P = heroi.build(n, np.random.default_rng(7)); print('modelado', round(time.time() - t, 1)); finish(P, n, OUT, nodes=B.nodes())
        elif n == 'cravo':
            import cravo; B, P = cravo.build(np.random.default_rng(11)); finish(P, n, OUT, nodes=B.nodes())
        elif n in ('esquecido', 'bento', 'zita', 'tome'):
            import gente; B, P = gente.build(n); finish(P, n, OUT, nodes=B.nodes())
        elif n in ('colono', 'besteiro'):
            import ossos; B, P = ossos.build(n); finish(P, n, OUT, nodes=B.nodes())
        elif n in ('ossario', 'lanceiro', 'acolita', 'portaosso', 'catraca'):
            import contados; B, P = contados.build(n); finish(P, n, OUT, nodes=B.nodes())
        elif n in ('marga', 'crianca', 'aurel', 'othon'):
            import prologo; B, P = prologo.build(n); finish(P, n, OUT, nodes=B.nodes())
        elif n == 'armas':
            import armas; armas.build(finish, OUT)
        elif n == 'ossos':
            import ossario_cena; ossario_cena.build(finish, OUT)
        elif n == 'armas2':
            import armas; armas.build2(finish, OUT)
        print(n, round(time.time() - t, 1), 's', flush=True)

main(sys.argv[1:] or ['descartado', 'guarda', 'espadachim', 'mago2', 'assassino2', 'guardiao2', 'lamina2', 'ceifador2', 'mago3', 'assassino3', 'guardiao3', 'lamina3', 'ceifador3', 'cinzas', 'costelas', 'treino', 'cravo', 'esquecido', 'bento', 'zita', 'tome', 'colono', 'besteiro', 'ossario', 'lanceiro', 'acolita', 'portaosso', 'catraca', 'marga', 'crianca', 'aurel', 'othon', 'armas', 'armas2', 'ossos'])
