const DIR = "/home/joaquim_ataides/projetos/_tmp/e630/par";
const env = (k: string) => Deno.env.get(k) ?? "";
const SCHEMA_SQL = env("E630_SCHEMA_SQL");
const RESET_CMD = env("E630_RESET_CMD");
if (!RESET_CMD || !SCHEMA_SQL) throw new Error("faltou env");

function psql(sql: string): unknown {
  void sql;
  const r = new Deno.Command("bash", { args: ["-c", RESET_CMD], env: { T_SQL: sql }, stdout: "piped", stderr: "piped" }).outputSync();
  Deno.writeTextFileSync(`${DIR}/min-trace.txt`, `outputSync success=${r.success}\n`);
  return null;
}
Deno.test("outputSync", () => {
  psql("select 1");
});
