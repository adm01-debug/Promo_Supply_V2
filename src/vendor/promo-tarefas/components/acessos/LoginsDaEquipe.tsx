/**
 * Tela do administrador de acessos (0.23.4): quem veio do Departamento Pessoal e ainda não tem
 * login neste sistema, quem entrou e não foi reconhecido, e quem já está ligado.
 *
 * Recebe a fonte por propriedade, sem o adaptador de tarefas: serve a sistema que usa só acessos.
 */
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { type FonteDeLogins, type LinhaLogin, mensagemDoErroDeLogin, MOTIVOS_LOGIN } from '../../adapters/supabaseLogins';

const CHAVE = ['acesso-logins'] as const;
const SELECT = 'rounded border bg-background px-2 py-2';

type Aberto = { linha: LinhaLogin; acao: 'ligar' | 'desligar' };

export function LoginsDaEquipe({ fonte }: { fonte: FonteDeLogins }) {
  const cliente = useQueryClient();
  const pendentes = useQuery({ queryKey: [...CHAVE, false], queryFn: () => fonte.listar(false), retry: false });
  const ligadas = useQuery({ queryKey: [...CHAVE, true], queryFn: () => fonte.listar(true), retry: false });
  const [aberto, setAberto] = useState<Aberto | null>(null);

  const acao = useMutation({
    mutationFn: (f: () => Promise<void>) => f(),
    onSuccess: () => { setAberto(null); return cliente.invalidateQueries({ queryKey: CHAVE }); },
  });
  const abrir = (a: Aberto | null) => { acao.reset(); setAberto(a); };

  if (pendentes.isLoading || ligadas.isLoading) return <p className="text-sm text-muted-foreground">Carregando logins…</p>;
  if (pendentes.error || ligadas.error) {
    return (
      <div role="alert" className="text-sm text-destructive">
        <p>{mensagemDoErroDeLogin(pendentes.error ?? ligadas.error)}</p>
        <Button variant="outline" size="sm" onClick={() => void cliente.invalidateQueries({ queryKey: CHAVE })}>Tentar de novo</Button>
      </div>
    );
  }
  const linhas = pendentes.data ?? [];
  const pessoas = linhas.filter((l) => l.colaborador_id);
  const desconhecidos = linhas.filter((l) => !l.colaborador_id);

  const item = (l: LinhaLogin, tipo: Aberto['acao']) => {
    const chave = `${l.colaborador_id ?? ''}|${l.conta ?? ''}`;
    const este = aberto?.linha === l;
    return (
      <li key={chave} className="flex flex-col gap-2 rounded-md border p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-sm font-medium">{l.nome ?? l.conta_email ?? 'Sem nome'}</p>
            <p className="text-xs text-muted-foreground">
              {tipo === 'desligar' ? `Entra com ${l.conta_email ?? 'login sem e-mail'}` : MOTIVOS_LOGIN[l.motivo] ?? l.motivo}
            </p>
            {l.recado && <p className="text-xs">Recado: {l.recado}</p>}
          </div>
          {!este && (
            <Button variant={tipo === 'ligar' ? 'outline' : 'ghost'} size="sm" onClick={() => abrir({ linha: l, acao: tipo })}>
              {tipo === 'ligar' ? 'Ligar' : 'Desligar'}
            </Button>
          )}
        </div>
        {este && (tipo === 'ligar'
          ? <Ligar linha={l} pessoas={pessoas} desconhecidos={desconhecidos} ocupado={acao.isPending} aoCancelar={() => abrir(null)}
                   aoLigar={(p) => acao.mutate(() => fonte.ligar(p))} />
          : <Desligar ocupado={acao.isPending} aoCancelar={() => abrir(null)}
                      aoDesligar={(m) => acao.mutate(() => fonte.desligar(l.colaborador_id!, m))} />)}
        {este && acao.error && <p role="alert" className="text-sm text-destructive">{mensagemDoErroDeLogin(acao.error)}</p>}
      </li>
    );
  };
  const secao = (titulo: string, vazio: string, itens: LinhaLogin[], tipo: Aberto['acao']) => (
    <section aria-label={titulo} className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold">{titulo} ({itens.length})</h3>
      {itens.length === 0 ? <p className="text-sm text-muted-foreground">{vazio}</p>
        : <ul className="flex flex-col gap-2">{itens.map((l) => item(l, tipo))}</ul>}
    </section>
  );

  return (
    <div className="flex flex-col gap-6" data-testid="logins-da-equipe">
      {secao('Entraram e não foram reconhecidos', 'Ninguém esperando.', desconhecidos, 'ligar')}
      {secao('Pessoas sem login', 'Todas as pessoas ativas têm login.', pessoas, 'ligar')}
      {secao('Pessoas com login', 'Nenhuma pessoa ligada ainda.', ligadas.data ?? [], 'desligar')}
    </div>
  );
}

function Ligar({ linha, pessoas, desconhecidos, ocupado, aoCancelar, aoLigar }: {
  linha: LinhaLogin; pessoas: LinhaLogin[]; desconhecidos: LinhaLogin[]; ocupado: boolean;
  aoCancelar: () => void; aoLigar: (pedido: Parameters<FonteDeLogins['ligar']>[0]) => void;
}) {
  const [pessoa, setPessoa] = useState(linha.colaborador_id ?? '');
  const [conta, setConta] = useState(linha.conta ?? '');
  const [pedidoPor, setPedidoPor] = useState('');
  const [motivo, setMotivo] = useState('');
  const semOpcao = (!linha.colaborador_id && pessoas.length === 0) || (!linha.conta && desconhecidos.length === 0);
  if (semOpcao) {
    return (
      <div className="flex items-center justify-between gap-2 text-sm">
        <p>{linha.colaborador_id
          ? 'Não há login para escolher. Peça à pessoa que entre no sistema uma vez.'
          : 'Não há pessoa sem login para escolher. Confira a ficha no Departamento Pessoal.'}</p>
        <Button variant="ghost" size="sm" onClick={aoCancelar}>Fechar</Button>
      </div>
    );
  }
  return (
    <form className="flex flex-col gap-3 rounded border p-3"
          onSubmit={(e) => { e.preventDefault(); aoLigar({ colaborador_id: pessoa, conta, pedido_por: pedidoPor.trim(), motivo: motivo.trim() }); }}>
      {!linha.colaborador_id && (
        <div className="flex flex-col gap-1">
          <Label htmlFor="login-pessoa">De quem é este login</Label>
          <select id="login-pessoa" className={SELECT} value={pessoa} onChange={(e) => setPessoa(e.target.value)}>
            <option value="">Escolha a pessoa</option>
            {pessoas.map((p) => <option key={p.colaborador_id} value={p.colaborador_id!}>{p.nome ?? p.email}</option>)}
          </select>
        </div>
      )}
      {linha.colaborador_id && !linha.conta && (
        <div className="flex flex-col gap-1">
          <Label htmlFor="login-conta">Login desta pessoa</Label>
          <select id="login-conta" className={SELECT} value={conta} onChange={(e) => setConta(e.target.value)}>
            <option value="">Escolha o login</option>
            {desconhecidos.map((d) => <option key={d.conta} value={d.conta!}>{d.conta_email}</option>)}
          </select>
        </div>
      )}
      {linha.colaborador_id && linha.conta && <p className="text-sm">Login: {linha.conta_email}</p>}
      <div className="flex flex-col gap-1">
        <Label htmlFor="login-pedido">Quem pediu</Label>
        <Input id="login-pedido" value={pedidoPor} onChange={(e) => setPedidoPor(e.target.value)} />
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor="login-motivo">Como você conferiu que é a pessoa (opcional)</Label>
        <Input id="login-motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} />
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={aoCancelar}>Cancelar</Button>
        <Button type="submit" disabled={ocupado || !pessoa || !conta || !pedidoPor.trim()}>{ocupado ? 'Ligando…' : 'Ligar login'}</Button>
      </div>
    </form>
  );
}

function Desligar({ ocupado, aoCancelar, aoDesligar }: { ocupado: boolean; aoCancelar: () => void; aoDesligar: (motivo: string) => void }) {
  const [motivo, setMotivo] = useState('');
  return (
    <form className="flex flex-col gap-3 rounded border p-3" onSubmit={(e) => { e.preventDefault(); aoDesligar(motivo.trim()); }}>
      <p className="text-sm">A pessoa continua entrando, mas deixa de ser reconhecida e perde os papéis até alguém ligar de novo.</p>
      <div className="flex flex-col gap-1">
        <Label htmlFor="login-desligar">Motivo</Label>
        <Input id="login-desligar" value={motivo} onChange={(e) => setMotivo(e.target.value)} />
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={aoCancelar}>Cancelar</Button>
        <Button type="submit" variant="destructive" disabled={ocupado || !motivo.trim()}>{ocupado ? 'Desligando…' : 'Desligar login'}</Button>
      </div>
    </form>
  );
}
