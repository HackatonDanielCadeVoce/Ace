import { Check, Lock, MessageCircle } from 'lucide-preact';
import { avisar } from '../components/Avisos';
import { CabecalhoVoltar } from '../components/Estrutura';
import { linkWhatsApp } from '../config';

export function avisarSemNumero() {
  avisar('O número do WhatsApp da Defesa Civil ainda não foi configurado nesta versão de demonstração. Ligue 199.');
}

const TEXTO_INICIAL = 'Olá, quero relatar uma perda ou dano causado pelo temporal.';

/** A04 · Relatar perda ou dano. O relato é feito no chatbot do WhatsApp; o app não duplica o formulário. */
export function Relatar() {
  const link = linkWhatsApp(TEXTO_INICIAL);

  return (
    <div class="tela">
      <CabecalhoVoltar titulo="Relatar perda ou dano" voltarPara="/" />
      <main id="conteudo" class="conteudo">
        <div class="secao" style={{ gap: '8px' }}>
          <h2 style={{ fontSize: '24px', lineHeight: 1.25, fontWeight: 700 }}>
            O relato é feito pelo WhatsApp da Defesa Civil
          </h2>
          <p class="texto-2" style={{ fontSize: '17px', lineHeight: 1.5 }}>
            Um assistente faz as perguntas, uma de cada vez. As respostas chegam direto para a equipe da Defesa Civil.
          </p>
        </div>
        <section aria-labelledby="t-tenha" class="secao">
          <h3 id="t-tenha" class="titulo-secao" style={{ fontSize: '18px' }}>
            Tenha em mãos
          </h3>
          <ul class="lista-check lista-check--sucesso">
            {[
              'Endereço ou localização da casa',
              'Quantas pessoas moram com você',
              'Se há idosos, crianças ou pessoas com deficiência',
              'CPF e nome do responsável',
              'Fotos do dano ou da perda',
            ].map((t) => (
              <li key={t}>
                <Check size={20} aria-hidden="true" />
                {t}
              </li>
            ))}
          </ul>
        </section>
        <p class="aviso-info">
          <Lock size={20} aria-hidden="true" />
          <span>
            Seus dados são usados só para o atendimento. Eles podem ser consultados no CadÚnico para dar prioridade a
            famílias em situação de vulnerabilidade.
          </span>
        </p>
      </main>
      <footer class="barra-acoes">
        {link ? (
          <a class="btn btn--whatsapp" href={link} target="_blank" rel="noopener">
            <MessageCircle size={22} aria-hidden="true" />
            Abrir WhatsApp da Defesa Civil
          </a>
        ) : (
          // TODO(Defesa Civil): sem o número oficial (WHATSAPP_DEFESA_CIVIL em src/config.ts), o botão só explica.
          <button type="button" class="btn btn--whatsapp" onClick={avisarSemNumero}>
            <MessageCircle size={22} aria-hidden="true" />
            Abrir WhatsApp da Defesa Civil
          </button>
        )}
        <p style={{ textAlign: 'center', fontSize: '15px', color: 'var(--texto-2)' }}>
          Sem internet? Ligue{' '}
          <a href="tel:199" style={{ fontWeight: 700 }}>
            199
          </a>
          . Em perigo agora? Ligue{' '}
          <a href="tel:193" style={{ fontWeight: 700 }}>
            193
          </a>
          .
        </p>
      </footer>
    </div>
  );
}
