/**
 * Adaptador da ligação entre o login e a pessoa (0.23.4, `sql/promo_acessos_modelo.sql`, seção 3.5).
 *
 * Quem decide é o banco: a lista e as duas ações só respondem ao administrador de acessos (papel
 * `admin` do sistema `acesso`), e ninguém liga ou desliga a si mesmo.
 */
import type { ClienteSupabase } from './supabaseConversationTasks';

export interface LinhaLogin {
  /** Nulo em `login_sem_pessoa`: alguém entrou e nenhuma ficha foi reconhecida. */
  colaborador_id: string | null;
  nome: string | null;
  email: string | null;
  motivo: string;
  /** Login com o e-mail da ficha, quando há exatamente um; ou o que pediu. */
  conta: string | null;
  conta_email: string | null;
  login_esta_com: string | null;
  recado: string | null;
  pedido_em: string | null;
}

/** O que falta, na voz de quem lê a lista. */
export const MOTIVOS_LOGIN: Record<string, string> = {
  pode_ligar: 'Pronto para ligar: a rotina liga em instantes.',
  automatico_desligado: 'E-mail igual ao do login. Neste sistema a ligação é feita por você.',
  papel_de_administrador: 'É administrador: quem liga é sempre uma pessoa.',
  sem_login_com_este_email: 'Ainda não existe login com este e-mail.',
  sem_email: 'A ficha no Departamento Pessoal está sem e-mail da empresa.',
  email_fora_da_empresa: 'O e-mail da ficha não é da empresa.',
  email_de_mais_de_uma_pessoa: 'O mesmo e-mail está em mais de uma ficha.',
  mais_de_um_login: 'Há mais de um login com este e-mail.',
  login_de_outra_pessoa: 'O login com este e-mail já é de outra pessoa.',
  login_de_quem_saiu: 'Este e-mail foi de outra pessoa, que saiu. Troque a senha do login antes de ligar.',
  login_nao_confirmado: 'O login existe, mas não foi confirmado ou está bloqueado.',
  login_sem_pessoa: 'Entrou no sistema e não foi reconhecido.',
};

const ERROS_LOGIN: Record<string, string> = {
  sem_permissao: 'Só o administrador de acessos liga ou desliga um login.',
  nao_ligue_a_si_mesmo: 'Ninguém liga o próprio login. Peça a outro administrador.',
  nao_desligue_a_si_mesmo: 'Ninguém desliga o próprio login. Peça a outro administrador.',
  diga_quem_pediu: 'Diga quem pediu.',
  diga_o_motivo: 'Diga o motivo.',
  pessoa_inativa: 'Esta pessoa não está ativa no Departamento Pessoal.',
  pessoa_ja_tem_login: 'Esta pessoa já tem login. Desligue o atual antes.',
  pessoa_sem_login: 'Esta pessoa já está sem login.',
  login_nao_confirmado: 'Este login não foi confirmado ou está bloqueado.',
  login_de_outra_pessoa: 'Este login já é de outra pessoa. Desligue-o dela antes.',
};

export interface FonteDeLogins {
  /** `ligadas`: as que já têm login, para poder desligar. */
  listar(ligadas: boolean): Promise<LinhaLogin[]>;
  ligar(pedido: { colaborador_id: string; conta: string; pedido_por: string; motivo?: string }): Promise<void>;
  desligar(colaborador_id: string, motivo: string): Promise<void>;
  /** Quem entrou e não foi reconhecido pede a ligação. */
  pedir(recado?: string): Promise<'pedido' | 'ja_ligada'>;
}

export function mensagemDoErroDeLogin(erro: unknown): string {
  const texto = erro instanceof Error ? erro.message : String((erro as { message?: string })?.message ?? erro);
  const chave = Object.keys(ERROS_LOGIN).find((c) => texto.includes(c));
  return chave ? ERROS_LOGIN[chave] : 'Não foi possível concluir. Tente de novo.';
}

export function criarFonteDeLogins(supabase: ClienteSupabase): FonteDeLogins {
  async function chamar(fn: string, args: Record<string, unknown>): Promise<unknown> {
    if (!supabase.rpc) throw new Error('O cliente do hospedeiro precisa expor `rpc` para ligar logins.');
    const { data, error } = await supabase.rpc(fn, args);
    if (error) throw new Error(error.message ?? String(error));
    return data;
  }
  return {
    listar: async (ligadas) => ((await chamar('acesso_login_pendencias', { p_ligadas: ligadas })) ?? []) as LinhaLogin[],
    ligar: async (p) => {
      await chamar('acesso_login_ligar', {
        p_colaborador: p.colaborador_id, p_conta: p.conta, p_pedido_por: p.pedido_por, p_motivo: p.motivo || null,
      });
    },
    desligar: async (id, motivo) => { await chamar('acesso_login_desligar', { p_colaborador: id, p_motivo: motivo }); },
    pedir: async (recado) => (await chamar('acesso_login_pedir', { p_recado: recado || null })) as 'pedido' | 'ja_ligada',
  };
}
