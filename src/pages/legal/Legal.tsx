import { Link, useLocation, useNavigate } from "react-router-dom";
import { ShieldCheck } from "lucide-react";

type Documento = "termos" | "privacidade";

const CONTATO_PRIVACIDADE = "privacidade@promobrindes.com.br";

const Seccao = ({ titulo, children }: { titulo: string; children: React.ReactNode }) => (
  <section className="space-y-2">
    <h2 className="text-lg font-semibold text-white">{titulo}</h2>
    <p className="text-sm leading-relaxed text-zinc-400">{children}</p>
  </section>
);

const Termos = () => (
  <div className="space-y-6">
    <Seccao titulo="1. Objeto">
      Este sistema e a plataforma de compras corporativas da Promo Brindes, disponibilizada as
      empresas contratantes e aos seus usuarios autorizados para solicitar, cotar, aprovar e
      acompanhar compras de insumos e brindes.
    </Seccao>
    <Seccao titulo="2. Acesso">
      O acesso e concedido por convite do administrador da empresa contratante. O usuario e
      responsavel por manter a confidencialidade das suas credenciais e por toda acao registrada
      em seu nome no sistema.
    </Seccao>
    <Seccao titulo="3. Uso permitido">
      E vedado usar a plataforma para finalidade diversa da compra corporativa, tentar acessar
      dados de outras empresas, automatizar requisicoes que comprometam a disponibilidade do
      servico ou reproduzir o software (Lei no 9.609/98).
    </Seccao>
    <Seccao titulo="4. Responsabilidades">
      A empresa contratante responde pela veracidade das informacoes cadastradas e pelos pedidos
      aprovados em seu nome. A Promo Brindes responde pela disponibilidade da plataforma nas
      condicoes contratadas e pelo tratamento dos dados conforme a Politica de Privacidade.
    </Seccao>
    <Seccao titulo="5. Vigencia e alteracoes">
      Estes termos valem enquanto durar o acesso. Alteracoes relevantes sao comunicadas no
      proprio sistema antes de passarem a valer.
    </Seccao>
  </div>
);

const Privacidade = () => (
  <div className="space-y-6">
    <Seccao titulo="1. Quais dados tratamos">
      Dados de identificacao e contato de usuarios (nome, e-mail, cargo), dados das empresas
      (razao social, CNPJ, endereco de entrega), conteudo das solicitacoes, cotacoes e pedidos, e
      registros de acesso e de auditoria gerados pelo uso do sistema.
    </Seccao>
    <Seccao titulo="2. Para que usamos">
      Executar o processo de compras da empresa contratante, emitir documentos fiscais, prestar
      suporte, cumprir obrigacoes legais e manter a seguranca da plataforma. O tratamento tem como
      base a execucao do contrato, o cumprimento de obrigacao legal e o legitimo interesse na
      prevencao a fraudes.
    </Seccao>
    <Seccao titulo="3. Com quem compartilhamos">
      Apenas com quem e necessario para a compra acontecer: fornecedores cotados, transportadoras
      dos pedidos e prestadores de infraestrutura (banco de dados, hospedagem e envio de e-mail),
      sempre limitados a finalidade do servico.
    </Seccao>
    <Seccao titulo="4. Por quanto tempo guardamos">
      Dados de compras e documentos fiscais sao mantidos pelos prazos legais aplicaveis. Dados de
      acesso sao mantidos pelo periodo necessario a seguranca e a auditoria. Apos os prazos, sao
      eliminados ou anonimizados.
    </Seccao>
    <Seccao titulo="5. Seus direitos">
      Nos termos da Lei no 13.709/2018 (LGPD), o titular pode solicitar confirmacao de tratamento,
      acesso, correcao, portabilidade, anonimizacao ou eliminacao dos dados, e revogar
      consentimentos. O pedido pode ser feito pelo e-mail{" "}
      <a className="text-amber-400 underline" href={`mailto:${CONTATO_PRIVACIDADE}`}>
        {CONTATO_PRIVACIDADE}
      </a>
      .
    </Seccao>
    <Seccao titulo="6. Seguranca">
      O acesso de cada empresa e isolado por regras de seguranca no banco de dados, as acoes
      relevantes ficam registradas em log de auditoria e o acesso administrativo exige
      autenticacao reforcada.
    </Seccao>
  </div>
);

export default function Legal() {
  const location = useLocation();
  const navigate = useNavigate();
  const doc: Documento = location.pathname.endsWith("/privacidade") ? "privacidade" : "termos";

  const abaClasse = (ativo: boolean) =>
    `px-4 py-2 rounded-xl text-xs font-black uppercase tracking-widest border ${
      ativo
        ? "bg-white text-zinc-950 border-white"
        : "border-white/10 text-zinc-400 hover:text-white"
    }`;

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-300 px-6 py-12">
      <div className="max-w-3xl mx-auto">
        <Link
          to="/auth"
          className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-zinc-500 hover:text-zinc-300"
        >
          <ShieldCheck className="w-4 h-4" /> Promo Brindes
        </Link>

        <div className="flex gap-2 mt-6 mb-8">
          <button
            type="button"
            onClick={() => navigate("/termos")}
            aria-pressed={doc === "termos"}
            className={abaClasse(doc === "termos")}
          >
            Termos de uso
          </button>
          <button
            type="button"
            onClick={() => navigate("/privacidade")}
            aria-pressed={doc === "privacidade"}
            className={abaClasse(doc === "privacidade")}
          >
            Politica de privacidade
          </button>
        </div>

        <h1 className="text-3xl font-bold text-white mb-2">
          {doc === "termos" ? "Termos de Uso" : "Politica de Privacidade"}
        </h1>
        <p className="text-xs text-zinc-500 mb-10">Atualizado em dezembro de 2026.</p>

        {doc === "termos" ? <Termos /> : <Privacidade />}
      </div>
    </main>
  );
}