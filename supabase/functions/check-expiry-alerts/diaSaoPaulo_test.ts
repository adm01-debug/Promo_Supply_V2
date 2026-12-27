import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { dataBR, diaEmSaoPaulo, diaEmSaoPauloMais, diasAteVencimento } from "./diaSaoPaulo.ts";

Deno.test("diaEmSaoPaulo: entre 21h e 24h de Sao Paulo ainda e o mesmo dia", () => {
  // 22:00 de 26/12 em Sao Paulo ja e 27/12 01:00 em UTC.
  const noite = new Date("2026-12-27T01:00:00.000Z");
  assertEquals(diaEmSaoPaulo(noite), "2026-12-26");
  assertEquals(diaEmSaoPauloMais(noite, 3), "2026-12-29");
  // 01:30 de 27/12 em Sao Paulo (04:30Z) continua 27/12.
  assertEquals(diaEmSaoPaulo(new Date("2026-12-27T04:30:00.000Z")), "2026-12-27");
});

Deno.test("diasAteVencimento: conta no dia civil de Sao Paulo", () => {
  const madrugadaSP = new Date("2026-12-27T04:30:00.000Z");
  assertEquals(diasAteVencimento("2026-12-27", madrugadaSP), 0);
  assertEquals(diasAteVencimento("2026-12-26", madrugadaSP), -1);
  assertEquals(diasAteVencimento("2026-12-30", madrugadaSP), 3);

  const noiteSP = new Date("2026-12-27T01:00:00.000Z");
  assertEquals(diasAteVencimento("2026-12-26", noiteSP), 0);
  assertEquals(diasAteVencimento("2026-12-25", noiteSP), -1);
  assertEquals(diasAteVencimento("2026-12-27", noiteSP), 1);
});

Deno.test("dataBR: mostra o dia gravado, nao o dia de UTC", () => {
  assertEquals(dataBR("2026-12-01"), "01/12/2026");
  assertEquals(dataBR("2026-12-01T00:00:00Z"), "01/12/2026");
  assertEquals(dataBR(null), "—");
});
