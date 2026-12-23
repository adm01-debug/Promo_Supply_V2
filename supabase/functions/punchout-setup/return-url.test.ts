/**
 * SEC-PUNCHOUT: o `return_url` chegava no corpo do punchout-setup sem nenhuma
 * conferencia de host e era gravado na sessao; o punchout-receive montava com
 * ele o `Location` de um 303. Qualquer chamador autenticado escolhia para onde
 * o navegador do comprador voltava com o id da solicitacao (open redirect).
 *
 * Falha se a validacao sair de qualquer uma das duas edges ou se a regra parar
 * de recusar host fora da allowlist do CORS.
 */
import { assert, assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { isAllowedReturnUrl } from '../_shared/allowed_origins.ts';

const comAllowlist = (valor: string | undefined, fn: () => void) => {
  const antes = Deno.env.get('ALLOWED_ORIGINS');
  if (valor === undefined) Deno.env.delete('ALLOWED_ORIGINS');
  else Deno.env.set('ALLOWED_ORIGINS', valor);
  try {
    fn();
  } finally {
    if (antes === undefined) Deno.env.delete('ALLOWED_ORIGINS');
    else Deno.env.set('ALLOWED_ORIGINS', antes);
  }
};

Deno.test('return_url de host estranho e recusado', () => {
  comAllowlist('https://app.promo.com.br', () => {
    assertEquals(isAllowedReturnUrl('https://evil.example/solicitacoes'), false);
    // Prefixo nao basta: so a origem inteira conta.
    assertEquals(isAllowedReturnUrl('https://app.promo.com.br.evil.example/x'), false);
    assertEquals(isAllowedReturnUrl('javascript:alert(document.cookie)'), false);
    assertEquals(isAllowedReturnUrl('/solicitacoes'), false);
    assertEquals(isAllowedReturnUrl(''), false);
    assertEquals(isAllowedReturnUrl(null), false);
  });
});

Deno.test('return_url da origem legitima passa', () => {
  comAllowlist('https://app.promo.com.br', () => {
    assert(isAllowedReturnUrl('https://app.promo.com.br/solicitacoes'));
    assert(isAllowedReturnUrl('https://app.promo.com.br'));
  });
});

Deno.test('curinga da allowlist vale para subdominio, nao para sufixo colado', () => {
  comAllowlist('*.lovable.app', () => {
    assert(isAllowedReturnUrl('https://preview.lovable.app/solicitacoes'));
    assertEquals(isAllowedReturnUrl('https://evil-lovable.app/solicitacoes'), false);
  });
});

Deno.test('sem ALLOWED_ORIGINS so o dev local passa', () => {
  comAllowlist(undefined, () => {
    assert(isAllowedReturnUrl('http://localhost:8080/solicitacoes'));
    assertEquals(isAllowedReturnUrl('https://app.promo.com.br/solicitacoes'), false);
  });
});

Deno.test('as duas edges do punchout validam o return_url', () => {
  const setup = Deno.readTextFileSync(new URL('./index.ts', import.meta.url));
  const receive = Deno.readTextFileSync(new URL('../punchout-receive/index.ts', import.meta.url));
  assert(/isAllowedReturnUrl\(returnUrl\)/.test(setup), 'punchout-setup precisa validar o return_url do corpo');
  assert(
    /isAllowedReturnUrl\(session\.return_url\)/.test(receive),
    'punchout-receive precisa revalidar antes de montar o Location',
  );
});
