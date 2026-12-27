import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');

/** Modelo em segundo plano que faltar no cache não chega sem rede; se entrar no primeiro download, passa do teto. */
describe('modelos em segundo plano', () => {
  const list = read('src/render/assets.ts').match(/const LATE: Sculpted\[\] = \[([^\]]*)\]/)![1]!;
  const late = [...list.matchAll(/'(\w+)'/g)].map((m) => m[1]!);
  const config = read('vite.config.ts');
  const ignored = config.match(/globIgnores: \['\*\*\/\{([^}]*)\}/)![1]!.split(','), cached = config.match(/urlPattern: \/\(([^)]*)\)/)![1]!.split('|');

  it('têm arquivo e ficam fora do primeiro download, mas no cache', () => {
    expect(late.length).toBeGreaterThan(20);
    for (const m of late) {
      expect(existsSync(new URL(`../../public/assets/${m}.glb`, import.meta.url)), m).toBe(true);
      expect(ignored, m).toContain(m);
      expect(cached, m).toContain(m);
    }
  });
  it('incluem as pessoas do prólogo', () => {
    for (const m of ['marga', 'crianca', 'aurel', 'othon']) expect(late).toContain(m);
  });
});
