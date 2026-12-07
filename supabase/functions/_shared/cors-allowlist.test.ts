/**
 * Allowlist de CORS (QA 045): cobre o furo do comparador de curinga e o
 * comportamento de buildCorsHeaders com e sem ALLOWED_ORIGINS.
 * Rodar: deno test supabase/functions/_shared/cors-allowlist.test.ts
 */
import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { buildCorsHeaders, responses } from './security.ts';
import * as security from './security.ts';

const ORIGEM = 'https://app.exemplo.com';

const comEnv = (valor: string | undefined, fn: () => void) => {
  const antes = Deno.env.get('ALLOWED_ORIGINS');
  if (valor === undefined) Deno.env.delete('ALLOWED_ORIGINS');
  else Deno.env.set('ALLOWED_ORIGINS', valor);
  try { fn(); } finally {
    if (antes === undefined) Deno.env.delete('ALLOWED_ORIGINS');
    else Deno.env.set('ALLOWED_ORIGINS', antes);
  }
};

const originDe = (origin: string) =>
  buildCorsHeaders(new Request('https://x/funcao', { headers: { Origin: origin } }))['Access-Control-Allow-Origin'];

// Auditoria 05/12 item #5: sem ALLOWED_ORIGINS o fallback era `*` para QUALQUER
// origem — perder o secret numa rotacao abria as 41 edges em silencio. Agora o
// ramo sem env e fail-closed e so o dev local recebe Allow-Origin.
Deno.test('sem ALLOWED_ORIGINS nenhuma origem remota recebe Allow-Origin', () => {
  comEnv(undefined, () => {
    assertEquals(originDe(ORIGEM), undefined);
    assertEquals(originDe('https://attacker.example'), undefined);
  });
});

Deno.test('sem ALLOWED_ORIGINS o dev local continua passando', () => {
  comEnv(undefined, () => {
    assertEquals(originDe('http://localhost:8080'), 'http://localhost:8080');
    assertEquals(originDe('http://127.0.0.1:5173'), 'http://127.0.0.1:5173');
    assertEquals(originDe('http://[::1]:3000'), 'http://[::1]:3000');
    // nao basta conter "localhost": o host tem de ser exatamente o local
    assertEquals(originDe('https://localhost.attacker.example'), undefined);
  });
});

Deno.test('ALLOWED_ORIGINS exata: origem da lista passa, outra e bloqueada', () => {
  comEnv(ORIGEM, () => {
    assertEquals(originDe(ORIGEM), ORIGEM);
    assertEquals(originDe('https://outro.com'), undefined);
  });
});

Deno.test('curinga *.dominio casa subdominio e NAO casa sufixo sem o ponto', () => {
  comEnv('*.lovable.app', () => {
    assertEquals(originDe('https://app.lovable.app'), 'https://app.lovable.app');
    assertEquals(originDe('https://a.b.lovable.app'), 'https://a.b.lovable.app');
    assertEquals(originDe('https://evil-lovable.app'), undefined);
    assertEquals(originDe('https://notlovable.app'), undefined);
  });
});

Deno.test('curinga nao casa o dominio raiz nem origem invalida', () => {
  comEnv('*.lovable.app', () => {
    assertEquals(originDe('https://lovable.app'), undefined);
    assertEquals(originDe('not-a-url'), undefined);
  });
});

// QA-INT12: `responses` deixou de usar a constante estatica e deriva o CORS da
// requisicao, igual as edges. Sem `req` nao ha origem para liberar (fail-closed).
Deno.test('responses deriva o CORS da requisicao', () => {
  comEnv('https://app.exemplo.com', () => {
    const permitido = new Request('https://x/f', { headers: { Origin: 'https://app.exemplo.com' } });
    assertEquals(
      responses.success({ ok: true }, 'r1', permitido).headers.get('Access-Control-Allow-Origin'),
      'https://app.exemplo.com',
    );
    assertEquals(
      responses.error('falhou', 400, 'r1', null, permitido).headers.get('Access-Control-Allow-Origin'),
      'https://app.exemplo.com',
    );
    const estranho = new Request('https://x/f', { headers: { Origin: 'https://outro.com' } });
    assertEquals(
      responses.error('falhou', 400, 'r1', null, estranho).headers.get('Access-Control-Allow-Origin'),
      null,
    );
  });
  comEnv(undefined, () => {
    // Sem env e sem req nao ha origem para liberar (fail-closed).
    assertEquals(responses.success({ ok: true }).headers.get('Access-Control-Allow-Origin'), null);
    assertEquals(responses.error('falhou').headers.get('Access-Control-Allow-Origin'), null);
  });
});

Deno.test('security.ts nao exporta mais a constante corsHeaders', () => {
  assertEquals(Object.keys(security).includes('corsHeaders'), false);
});

