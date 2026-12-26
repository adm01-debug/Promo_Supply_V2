import { describe, expect, it } from 'vitest';
import i18n from '@/i18n/config';

/**
 * O i18n traduz 77 chaves e apenas 5 dos 775 arquivos .tsx chamam `t()`: na
 * pratica o sistema e em portugues. Mesmo assim a deteccao olhava o idioma do
 * NAVEGADOR, e `sincronizarIdiomaDoDocumento` marcava o documento como `en` ou
 * `es` -- medido no Chromium: com locale en-US o documento saia com lang="en" e
 * todo o texto da tela em portugues.
 *
 * Leitor de tela usa esse atributo para escolher a pronuncia: marcado como
 * ingles, ele le "Gerencie suas compras" com fonetica inglesa (WCAG 3.1.1).
 *
 * Idioma passa a ser escolha explicita (LanguageSwitcher -> localStorage), nao
 * palpite do navegador.
 */
describe('deteccao de idioma', () => {
  it('nao usa o idioma do navegador', () => {
    const ordem = (i18n.options.detection?.order ?? []) as string[];
    expect(ordem).not.toContain('navigator');
    expect(ordem).toContain('localStorage');
  });

  it('sem escolha salva, o idioma e o portugues -- nao o do ambiente', () => {
    expect(i18n.resolvedLanguage ?? i18n.language).toBe('pt');
    expect(document.documentElement.lang).toBe('pt-BR');
  });

  it('a escolha explicita continua funcionando nos tres idiomas', async () => {
    for (const [lng, tag] of [['en', 'en'], ['es', 'es'], ['pt', 'pt-BR']] as const) {
      await i18n.changeLanguage(lng);
      expect(i18n.resolvedLanguage).toBe(lng);
      expect(document.documentElement.lang).toBe(tag);
    }
  });
});
