import { Check, CircleAlert, FileText, Lock, User } from 'lucide-preact';
import { useEffect, useState } from 'preact/hooks';
import { avisar } from '../components/Avisos';
import { BotaoGovBr } from '../components/BotaoGovBr';
import { CabecalhoVoltar } from '../components/Estrutura';
import { SeletorTema } from '../components/SeletorTema';
import { diaHora } from '../lib/formato';
import { abrirLinkExterno } from '../lib/nativo';
import { href, navegar, type Rota } from '../rotas';
import {
  cancelarConsentimento,
  entrarComGovBrSimulado,
  registrarConsentimento,
  sair,
  useConsentimento,
  useUsuario,
} from '../sessao';

/** Só caminhos internos do app (evita redirecionar para fora). */
function destino(rota: Rota): string {
  const v = rota.params.get('volta') ?? '/';
  return v.startsWith('/') && !v.startsWith('//') ? v : '/';
}

/** A10 · Entrar com gov.br (opcional). */
export function Entrar({ rota }: { rota: Rota }) {
  const usuario = useUsuario();
  const volta = destino(rota);
  const [entrando, setEntrando] = useState(false);

  async function entrar() {
    setEntrando(true);
    // SIMULAÇÃO: aqui entraria o redirecionamento para o login oficial do gov.br
    // (OpenID Connect; ver entrarComGovBrSimulado em src/sessao.ts).
    await entrarComGovBrSimulado();
    setEntrando(false);
    navegar(`/cadunico?volta=${encodeURIComponent(volta)}`);
  }

  if (usuario) {
    return (
      <div class="tela">
        <CabecalhoVoltar titulo="Sua conta" voltarPara={volta} />
        <main id="conteudo" class="conteudo">
          <span class="chip chip--sucesso">
            <Check size={16} aria-hidden="true" />
            Você entrou com gov.br
          </span>
          <h2 class="titulo-tela">{usuario.nome}</h2>
          <p class="texto-2">
            Seus dados vêm preenchidos nos pedidos de laudo. Entrada em {diaHora(usuario.entrouEm)} (simulada nesta
            demonstração).
          </p>
          <a class="btn btn--sec" href={href(`/cadunico?volta=${encodeURIComponent(volta)}`)}>
            Cadastro Único
          </a>
          <SeletorTema />
        </main>
        <footer class="barra-acoes">
          <button
            type="button"
            class="btn btn--sec"
            onClick={() => {
              sair();
              avisar('Você saiu. Alertas, mapa e abrigos continuam funcionando.');
              navegar('/');
            }}
          >
            Sair da conta
          </button>
        </footer>
      </div>
    );
  }

  return (
    <div class="tela">
      <CabecalhoVoltar titulo="Entrar" voltarPara={volta} />
      <main id="conteudo" class="conteudo">
        <div class="secao" style={{ gap: '12px' }}>
          <span class="icone-quadrado" aria-hidden="true">
            <User size={28} />
          </span>
          <h2 class="titulo-tela">Entrar é opcional</h2>
          <p class="texto-2" style={{ lineHeight: 1.5 }}>
            Alertas, mapa e abrigos funcionam sem cadastro. Entrar ajuda a Defesa Civil a atender você mais rápido.
          </p>
        </div>
        <ul class="lista-check lista-check--sucesso">
          <li>
            <Check size={20} aria-hidden="true" />
            Seus dados vêm preenchidos nos pedidos de laudo.
          </li>
          <li>
            <Check size={20} aria-hidden="true" />
            Você acompanha seus pedidos em qualquer celular.
          </li>
          <li>
            <Check size={20} aria-hidden="true" />
            Com sua autorização, consultamos o Cadastro Único para dar prioridade a famílias em situação de
            vulnerabilidade.
          </li>
        </ul>
        <p class="aviso-info aviso-info--neutro">
          <Lock size={20} aria-hidden="true" />
          <span>Você entra no site gov.br com seu CPF e senha. O Minuano não vê sua senha.</span>
        </p>
        <SeletorTema />
      </main>
      <footer class="barra-acoes">
        <BotaoGovBr variante="primario" onClick={entrar} carregando={entrando} disabled={entrando} />
        <a class="btn btn--sec" href={href(volta)}>
          Continuar sem entrar
        </a>
      </footer>
    </div>
  );
}

/** A11 · Vincular Cadastro Único: consentimento explícito, salvo no aparelho. */
export function CadUnico({ rota }: { rota: Rota }) {
  const usuario = useUsuario();
  const consentimento = useConsentimento();
  const volta = destino(rota);
  const [marcado, setMarcado] = useState(false);
  const [tentou, setTentou] = useState(false);

  useEffect(() => {
    if (!usuario) navegar(`/entrar?volta=${encodeURIComponent(volta)}`, true);
  }, [usuario]);
  if (!usuario) return null;

  function autorizar() {
    setTentou(true);
    if (!marcado) {
      document.getElementById('autorizo')?.focus();
      return;
    }
    registrarConsentimento();
    avisar('Autorização registrada. Você pode cancelar quando quiser.');
    navegar(volta);
  }

  const erro = tentou && !marcado ? 'Marque a autorização para continuar, ou escolha "Agora não".' : null;

  return (
    <div class="tela">
      <CabecalhoVoltar titulo="Cadastro Único" voltarPara={`/entrar?volta=${encodeURIComponent(volta)}`} />
      <main id="conteudo" class="conteudo">
        <span class="chip chip--sucesso">
          <Check size={16} aria-hidden="true" />
          Você entrou com gov.br
        </span>
        <div class="secao" style={{ gap: '8px' }}>
          <h2 class="titulo-tela">Olá, {usuario.primeiroNome}. Quer vincular seu Cadastro Único?</h2>
          <p class="texto-2" style={{ lineHeight: 1.5 }}>
            Assim a Defesa Civil preenche os dados da sua família e dá prioridade a quem mais precisa nas entregas e nos
            laudos.
          </p>
        </div>
        <section aria-labelledby="t-consulta" class="secao">
          <h3 id="t-consulta" class="titulo-secao" style={{ fontSize: '18px' }}>
            O que será consultado
          </h3>
          <ul class="lista-check lista-check--azul">
            {[
              'Pessoas da família',
              'Endereço cadastrado',
              'Renda e programas sociais',
              'Data da última atualização do cadastro',
            ].map((t) => (
              <li key={t}>
                <FileText size={20} aria-hidden="true" />
                {t}
              </li>
            ))}
          </ul>
        </section>
        <p class="aviso-info">
          <Lock size={20} aria-hidden="true" />
          <span>Usado só para o atendimento da Defesa Civil. Você pode cancelar a autorização a qualquer momento.</span>
        </p>

        {consentimento ? (
          <div class="secao" style={{ gap: '8px' }}>
            <p role="status">
              <strong>Autorização ativa</strong> desde {diaHora(consentimento.registradoEm)}.
            </p>
            <button
              type="button"
              class="btn btn--sec btn--medio btn--auto"
              onClick={() => {
                cancelarConsentimento();
                setMarcado(false);
                avisar('Autorização cancelada. O Cadastro Único não será mais consultado.');
              }}
            >
              Cancelar autorização
            </button>
          </div>
        ) : (
          <div class="campo">
            <label class="confirmacao">
              <input
                id="autorizo"
                type="checkbox"
                checked={marcado}
                aria-invalid={erro ? 'true' : undefined}
                aria-describedby={erro ? 'erro-autorizo' : undefined}
                onChange={(e) => setMarcado((e.currentTarget as HTMLInputElement).checked)}
              />
              Autorizo a consulta ao meu Cadastro Único.
            </label>
            {erro && (
              <p class="campo__erro" id="erro-autorizo">
                <CircleAlert size={18} aria-hidden="true" />
                {erro}
              </p>
            )}
          </div>
        )}

        <p style={{ fontSize: '15px', color: 'var(--texto-2)' }}>
          Não tem Cadastro Único?{' '}
          {/* TODO(Prefeitura): confirmar o link oficial e, se houver, trocar pela página dos CRAS de Pelotas. */}
          <a
            href="https://www.gov.br/mds/pt-br/acoes-e-programas/cadastro-unico"
            target="_blank"
            rel="noopener"
            style={{ fontWeight: 700 }}
            onClick={(e) => {
              e.preventDefault();
              abrirLinkExterno('https://www.gov.br/mds/pt-br/acoes-e-programas/cadastro-unico');
            }}
          >
            Veja como se inscrever no CRAS
          </a>
          .
        </p>
      </main>
      <footer class="barra-acoes barra-acoes--dupla" style={{ gridTemplateColumns: '1fr 1fr' }}>
        <a class="btn btn--sec" href={href(volta)}>
          {consentimento ? 'Voltar' : 'Agora não'}
        </a>
        {consentimento ? (
          <a class="btn" href={href(volta)}>
            Continuar
          </a>
        ) : (
          <button type="button" class="btn" onClick={autorizar}>
            Autorizar
          </button>
        )}
      </footer>
    </div>
  );
}
