import { useState } from 'react';
import { Loader2, ShieldCheck, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp';
import { useMFA } from '@/hooks/useMFA';
import { toast } from '@/lib/feedbackToast';
import { registrarEventoSeguranca } from '@/lib/eventosSeguranca';

/** Tentativas antes de derrubar a sessao aal1 e voltar para email/senha. */
const MAX_TENTATIVAS = 3;

interface MfaDesafioProps {
  /** Chamado quando o codigo foi aceito e a sessao subiu para aal2. */
  onVerificado: () => void | Promise<void>;
  /** Desistiu ou errou demais: encerra a sessao de senha e volta para o login. */
  onCancelar: () => void | Promise<void>;
}

/**
 * Segundo passo do login de quem tem TOTP ativo.
 *
 * Usa `useMFA().verifyMFA`, que faz `listFactors` -> `challenge` -> `verify` no
 * proprio Supabase; aqui so entra a UI e o controle de tentativas. Codigo errado
 * nao abre o app: a sessao continua em aal1 e, no limite de tentativas, cai em
 * `onCancelar` (signOut) para nao deixar sessao meio-aberta.
 */
export const MfaDesafio = ({ onVerificado, onCancelar }: MfaDesafioProps) => {
  const { verifyMFA } = useMFA();
  const [codigo, setCodigo] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [tentativas, setTentativas] = useState(0);
  const [encerrando, setEncerrando] = useState(false);

  const enviando = verifyMFA.isPending;

  const cancelar = async () => {
    setEncerrando(true);
    await onCancelar();
  };

  const handleVerificar = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);

    if (!/^\d{6}$/.test(codigo)) {
      setErro('Digite os 6 dígitos que aparecem no seu app autenticador.');
      return;
    }

    try {
      await verifyMFA.mutateAsync(codigo);
      // secao-03:3.11: o login so termina aqui para quem tem TOTP; origem
      // distingue o segundo fator do login direto por senha.
      void registrarEventoSeguranca('login', 'mfa');
      await onVerificado();
    } catch (erroVerificacao) {
      // Fix MFA: o portao liga com QUALQUER fator verificado no AAL, mas esta
      // tela so sabe verificar TOTP. Fator de outro tipo (cadastrado fora do
      // app) cairia aqui 3 vezes e sairia em loop sem explicacao — melhor dizer
      // o que esta acontecendo e nao gastar tentativa.
      if (erroVerificacao instanceof Error && /No TOTP factor found/i.test(erroVerificacao.message)) {
        setErro(
          'Esta conta tem um fator de verificação que esta tela não sabe validar. Peça ao administrador do sistema para remover a verificação em duas etapas da sua conta.'
        );
        return;
      }
      const usadas = tentativas + 1;
      setTentativas(usadas);
      setCodigo('');
      if (usadas >= MAX_TENTATIVAS) {
        toast.error('Muitas tentativas. Entre novamente com e-mail e senha.');
        await cancelar();
        return;
      }
      setErro(
        `Código inválido ou expirado. Gere um novo código no app e tente de novo. ${
          MAX_TENTATIVAS - usadas
        } tentativa(s) restante(s).`
      );
    }
  };

  return (
    <div className="w-full space-y-5 animate-fade-in">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-violet-600 to-fuchsia-600 flex items-center justify-center shrink-0">
          <ShieldCheck className="w-5 h-5 text-white" />
        </div>
        <div>
          <h3 className="text-white font-semibold leading-tight">Verificação em duas etapas</h3>
          <p className="text-xs text-zinc-400">
            Digite o código de 6 dígitos do seu app autenticador para concluir o acesso.
          </p>
        </div>
      </div>

      {erro && (
        <Alert variant="destructive" className="animate-scale-in">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>{erro}</AlertDescription>
        </Alert>
      )}

      <form onSubmit={handleVerificar} className="space-y-4">
        <div className="flex justify-center">
          <InputOTP
            maxLength={6}
            value={codigo}
            onChange={setCodigo}
            disabled={enviando || encerrando}
            aria-label="Código de verificação"
          >
            <InputOTPGroup>
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <InputOTPSlot key={i} index={i} className="bg-white/[0.03] border-white/10 text-white" />
              ))}
            </InputOTPGroup>
          </InputOTP>
        </div>

        <Button
          type="submit"
          className="w-full h-12 text-sm font-semibold rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:opacity-90 text-white border-0 shadow-xl shadow-violet-600/25 active:scale-[0.98] transition-all"
          disabled={enviando || encerrando || codigo.length < 6}
        >
          {enviando ? (
            <>
              <Loader2 className="mr-2 h-5 w-5 animate-spin" />
              Verificando...
            </>
          ) : (
            'Confirmar código'
          )}
        </Button>

        <Button
          type="button"
          variant="ghost"
          className="w-full h-11 rounded-2xl text-zinc-400 hover:text-white hover:bg-white/[0.06]"
          disabled={enviando || encerrando}
          onClick={cancelar}
        >
          {encerrando ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Encerrando...
            </>
          ) : (
            'Voltar para o login'
          )}
        </Button>
      </form>

      {/* Fix MFA: nao prometer capacidade que nao existe. Nao ha codigo de
          recuperacao (QA-034) nem tela de admin que remova o fator de outro
          usuario; a unica saida e o administrador do sistema apagar o fator no
          Supabase (procedimento em docs/agentes/regras-dominio.md). */}
      <p className="text-[11px] leading-relaxed text-zinc-500 text-center">
        Perdeu o app autenticador? Não existe código de recuperação: peça ao administrador do
        sistema para remover a verificação em duas etapas da sua conta. Se ainda tem acesso a ela
        em outro dispositivo, entre e desative em Segurança antes de trocar de aparelho.
      </p>
    </div>
  );
};

export default MfaDesafio;
