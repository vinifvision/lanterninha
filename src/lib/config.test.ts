// @vitest-environment node
// O endereço do site e a versão do APK aparecem em arquivos que não conseguem importar o config.ts.
// Se um deles ficar para trás, o app abre o endereço errado ou pede uma atualização que não existe.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import gradle from '../../android/app/build.gradle?raw';
import cinemas from '../../api/cinemas.js?raw';
import capacitor from '../../capacitor.config.ts?raw';
import vite from '../../vite.config.ts?raw';

let config: typeof import('./config');
beforeAll(async () => {
  vi.stubGlobal('window', {});
  config = await import('./config');
});

describe('Endereço do site', () => {
  it.each([['capacitor.config.ts', capacitor], ['vite.config.ts', vite], ['api/cinemas.js', cinemas]])('%s usa o mesmo endereço do config.ts', (_nome, texto) => {
    const site = config.SITE_URL.replace(/\/$/, '');
    const achados = texto.match(/https:\/\/lanterninha\.[a-z.]+/g) ?? [];
    expect(achados.length).toBeGreaterThan(0);
    expect(new Set(achados)).toEqual(new Set([site]));
  });

  it('o APK baixa por http, para o celular abrir o navegador', () => {
    expect(config.APK_URL).toBe('http://lanterninha.com/lanterninha.apk');
  });

  it('o endereço antigo ainda conta como site publicado, e a prévia não', () => {
    const em = (origin: string) => { vi.stubGlobal('location', { origin }); return config.onPublishedSite(); };
    expect(em('https://lanterninha.com')).toBe(true);
    expect(em('https://lanterninha.vercel.app')).toBe(true);
    expect(em('https://lanterninha-git-fix.vercel.app')).toBe(false);
    expect(em('http://localhost:5173')).toBe(false);
  });
});

it('LATEST_APK é a versão que o Android gera', () => {
  expect(Number(/versionCode (\d+)/.exec(gradle)?.[1])).toBe(config.LATEST_APK.build);
  expect(/versionName "([^"]+)"/.exec(gradle)?.[1]).toBe(config.LATEST_APK.name);
});
