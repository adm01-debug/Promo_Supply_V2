CREATE OR REPLACE FUNCTION public.cron_intervalo_minutos(p_schedule text)
 RETURNS integer
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
DECLARE
  s      text;
  campos text[];
  mi     text;
  ho     text;
  dom    text;
  mon    text;
  dow    text;
  passo  integer;
BEGIN
  IF p_schedule IS NULL THEN RETURN NULL; END IF;
  -- Normaliza espacos repetidos para poder dividir por um separador unico.
  s := btrim(regexp_replace(p_schedule, '\s+', ' ', 'g'));
  IF s = '' THEN RETURN NULL; END IF;

  campos := string_to_array(s, ' ');
  IF array_length(campos, 1) <> 5 THEN RETURN NULL; END IF;

  mi  := campos[1];
  ho  := campos[2];
  dom := campos[3];
  mon := campos[4];
  dow := campos[5];

  -- Dia-do-mes e mes especificos sairiam da escala de minutos (mensal/anual):
  -- sem suporte, melhor NULL que um numero errado.
  IF dom <> '*' OR mon <> '*' THEN RETURN NULL; END IF;

  -- '*/N * * * *' -> a cada N minutos.
  IF mi ~ '^\*/[0-9]+$' AND ho = '*' AND dow = '*' THEN
    passo := substring(mi from 3)::integer;
    IF passo <= 0 OR passo > 59 THEN RETURN NULL; END IF;
    RETURN passo;
  END IF;

  -- '* * * * *' -> a cada minuto.
  IF mi = '*' AND ho = '*' AND dow = '*' THEN
    RETURN 1;
  END IF;

  -- 'M * * * *' -> de hora em hora.
  IF mi ~ '^[0-9]+$' AND ho = '*' AND dow = '*' THEN
    RETURN 60;
  END IF;

  -- 'M */N * * *' -> a cada N horas.
  IF mi ~ '^[0-9]+$' AND ho ~ '^\*/[0-9]+$' AND dow = '*' THEN
    passo := substring(ho from 3)::integer;
    IF passo <= 0 OR passo > 23 THEN RETURN NULL; END IF;
    RETURN passo * 60;
  END IF;

  -- 'M H * * *' -> 1x por dia.
  IF mi ~ '^[0-9]+$' AND ho ~ '^[0-9]+$' AND dow = '*' THEN
    RETURN 1440;
  END IF;

  -- 'M H * * D' -> 1x por semana (um unico dia da semana).
  IF mi ~ '^[0-9]+$' AND ho ~ '^[0-9]+$' AND dow ~ '^[0-7]$' THEN
    RETURN 10080;
  END IF;

  RETURN NULL;
EXCEPTION WHEN others THEN
  -- Um painel de saude nunca pode derrubar a consulta que o alimenta.
  RETURN NULL;
END;
$function$
