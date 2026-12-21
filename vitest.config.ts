import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react-swc";
import path from "path";

// Testes rodam no fuso dos usuários (Brasil). Em UTC (CI) bugs de data sem hora
// ficavam invisíveis: "2024-06-15" exibido como 14/06 e "hoje" recusado no prazo
// de entrega. Fixar aqui torna o resultado igual em qualquer máquina e na CI.
// Workers herdam o ambiente, então todo arquivo de teste vê este fuso.
process.env.TZ = "America/Sao_Paulo";


export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    include: [
      "src/**/*.{test,spec}.{ts,tsx}",
    ],
    // src/vendor/promo-tarefas e copia literal do kit (pino em .promo-tarefas.lock,
    // conferido por scripts/check-promo-tarefas.mjs): os testes de la sao do repo
    // origem e importam `@/test/mocks/tarefas` do Zapp, que nao existe no Supply.
    // A integracao do hospedeiro e coberta pelos testes de src/features/tarefas.
    exclude: [
      "src/vendor/**",
      "**/node_modules/**",
      "**/dist/**",
    ],
    testTimeout: 10_000,
    // A CI nao tem .env: qualquer modulo que importe src/integrations/supabase/client.ts
    // (createClient no topo do arquivo) quebrava a suite com "supabaseUrl is required".
    // Valores ficticios bastam porque nenhum teste fala com o Supabase real.
    env: {
      VITE_SUPABASE_URL: "http://127.0.0.1:54321",
      VITE_SUPABASE_PUBLISHABLE_KEY: "chave-publica-de-teste",
      VITE_SUPABASE_PROJECT_ID: "projeto-de-teste",
    },
    pool: 'forks',
    isolate: true,
    css: false,
    // The fix-preview reporter is silent on success; on failures of any
    // date-fns related test file it appends a unified bun.lock diff and a
    // per-package "installed → would-install" table so the developer sees
    // exactly what `rm -rf node_modules && bun install --frozen-lockfile`
    // would change BEFORE running it.
    reporters: ["default"],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/test/**',
        'src/integrations/**',
        'src/vite-env.d.ts',
        'src/main.tsx',
        'src/components/ui/**',
        'src/vendor/**',
      ],
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      // Redirect Deno-style HTTPS zod import used in edge function shared contracts.
      // zod 4.6.7 nao tem lib/index.mjs: o compat v3 fica em zod/v3/index.js.
      // Sem isso o contrato real de supabase/functions nao e importavel no vitest.
      "https://esm.sh/zod@3.22.4": path.resolve(__dirname, "node_modules/zod/v3/index.js"),
    },
  },
});
