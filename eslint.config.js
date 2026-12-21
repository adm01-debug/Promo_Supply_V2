import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import jsxA11y from "eslint-plugin-jsx-a11y-x";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";

export default tseslint.config(
  // src/vendor: codigo vendorizado (promo-tarefas) imutavel por contrato e
  // conferido por byte pelo check-promo-tarefas.
  { ignores: ["dist", "tests-e2e", "playwright.config.ts", "supabase/functions", "coverage", "src/vendor"] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      "jsx-a11y": jsxA11y,
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "jsx-a11y/alt-text": "error",
      "jsx-a11y/click-events-have-key-events": "error",
      "jsx-a11y/no-static-element-interactions": "error",
      "jsx-a11y/anchor-has-content": "error",
      "jsx-a11y/control-has-associated-label": [
        "error",
        // depth 5: o texto de um <Button asChild><Link><span>…</span></Link></Button>
        // mora 3-4 níveis abaixo do componente; com o default 2 a regra acusava
        // 18 falsos positivos de botão sem rótulo.
        { controlComponents: ["Button"], depth: 5 },
      ],
            "jsx-a11y/label-has-associated-control": [
              "error",
              {
                labelComponents: ["Label"],
                controlComponents: ["Input", "Textarea", "Button", "SelectTrigger"],
                assert: "either",
                depth: 3,
              },
            ],
      "react-refresh/only-export-components": "off",
      // "warn": regras novas do eslint-plugin-react-hooks@7 (React Compiler) e do
      // @eslint/js@10 -- apareceram so com o bump de eslint 9->10 (#969) e cobrem
      // ~136 pontos herdados ainda nao triados. Mesmo criterio do @typescript-eslint/
      // no-unused-vars abaixo: nao pode travar o Quality Gate numa PR de dependencia.
      "react-hooks/purity": "warn",
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/static-components": "warn",
      "react-hooks/immutability": "warn",
      "react-hooks/preserve-manual-memoization": "warn",
      "react-hooks/use-memo": "warn",
      "react-hooks/refs": "warn",
      "no-useless-assignment": "warn",
      // "warn" e nao "error": ha ~450 declaracoes herdadas nao usadas (HIG-05) e o
      // Quality Gate nao pode ficar vermelho em toda PR. `^_` marca descarte intencional.
      "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_" }],
      "@typescript-eslint/no-explicit-any": "warn",
      "no-unused-vars": "off",
      "no-console": "off",
      "@typescript-eslint/no-empty-object-type": "off",
      "@typescript-eslint/no-wrapper-object-types": "off",
      "@typescript-eslint/no-unused-expressions": "off",
      "@typescript-eslint/no-non-null-asserted-optional-chain": "off",
      "no-shadow-restricted-names": "off",
      "no-useless-escape": "off",
      "react-hooks/exhaustive-deps": "warn",
      "@typescript-eslint/no-require-imports": "off",
      "no-case-declarations": "off"
    },
  },
  {
    // Regras do React Compiler (purity/immutability/etc.) analisam semantica de
    // render de componente; nao se aplicam a mocks/fixtures mutados em testes.
    files: ["**/__tests__/**", "**/*.test.{ts,tsx}"],
    rules: {
      "react-hooks/purity": "off",
      "react-hooks/set-state-in-effect": "off",
      "react-hooks/static-components": "off",
      "react-hooks/immutability": "off",
      "react-hooks/preserve-manual-memoization": "off",
      "react-hooks/use-memo": "off",
      "react-hooks/refs": "off",
    },
  }
);
