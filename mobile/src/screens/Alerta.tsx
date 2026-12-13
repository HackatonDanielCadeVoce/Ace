import { Capacitor } from '@capacitor/core';
import { Share } from '@capacitor/share';
import {
  Bell,
  Check,
  ChevronLeft,
  FileText,
  House,
  MessageSquare,
  Navigation,
  Share2,
  ShieldCheck,
  TriangleAlert,
} from 'lucide-preact';
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { avisar } from '../components/Avisos';
import { BotoesLigar, IndicadorConexao } from '../components/Estrutura';
import { FaixaNivel, ROTULO_NIVEL } from '../components/Nivel';
import { TirinhasDefesaCivil } from '../components/TirinhasDefesaCivil';
import { POSICAO_PADRAO, SMS_ALERTAS } from '../config';
import { useAbrigos, useAlertas } from '../dados';
import { diaHora, distancia, hora, kmEntre, minutosAPe } from '../lib/formato';
import { pedirNotificacaoAlerta } from '../lib/nativo';
import { useSalvo } from '../armazenamento';
import { href } from '../rotas';
import type { Abrigo, Alerta as TAlerta } from '../tipos';

/** A02 · Detalhe do alerta. Ordem fixa: fonte, risco, local e horário, ação. */
export function Alerta() {
  const alertas = useAlertas();
  const abrigos = useAbrigos();
  const posicao = useSalvo('posicao', POSICAO_PADRAO);
  const alerta = alertas.dados[0];
  const [mostrarOficial, setMostrarOficial] = useState(false);
  const [statusNotif, setStatusNotif] = useState('');

  if (!alerta) {
    return (
      <div class="tela">
        <CabecalhoAlerta />
        <main id="conteudo" class="conteudo">
          <h1 class="titulo-tela" tabIndex={-1} data-foco>
            Nenhum alerta agora
          </h1>
          <p>Não há alerta da Defesa Civil para Pelotas neste momento.</p>
          <a class="btn btn--sec" href={href('/')}>
            Voltar ao início
          </a>
        </main>
      </div>
    );
  }

  const abrigo = abrigoMaisProximo(abrigos.dados, posicao);

  return (
    <div class="tela">
      <div class="tela__rolagem">
        <CabecalhoAlerta>
          <FaixaNivel nivel={alerta.nivel} texto={`${ROTULO_NIVEL[alerta.nivel]} · ${alerta.fonte}`} />
        </CabecalhoAlerta>
        <main id="conteudo" class="conteudo" style={{ paddingTop: '18px' }}>
          <section aria-labelledby="t-alerta" class="secao" style={{ gap: '8px' }}>
            <h1 id="t-alerta" class="titulo-tela" tabIndex={-1} data-foco>
              <span class="sr-only">{ROTULO_NIVEL[alerta.nivel]}: </span>
              {alerta.titulo}
            </h1>
            <p style={{ fontSize: '17px', lineHeight: 1.45 }}>
              <strong>{alerta.quando}</strong>, {alerta.onde}
            </p>
            <p class="texto-2" style={{ fontSize: '16px', lineHeight: 1.45 }}>
              {alerta.impacto}
            </p>
          </section>

          <section aria-labelledby="t-fazer" class="secao">
            <h2 id="t-fazer" class="titulo-secao">
              O que fazer agora
            </h2>
            <ol class="passos">
              {alerta.acoes.map((a, i) => (
                <li key={a}>
                  <span class="passos__num" aria-hidden="true">
                    {i + 1}
                  </span>
                  {a}
                </li>
              ))}
            </ol>
          </section>

          <TirinhasDefesaCivil tituloAlerta={alerta.titulo} />

          <section
            aria-label="Quem está acompanhando"
            class="aviso-info"
            style={{ padding: '14px 16px', gap: '12px', fontSize: '16px' }}
          >
            <ShieldCheck size={24} aria-hidden="true" />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <strong>A Defesa Civil está de plantão e acompanha o vento em tempo real.</strong>
              <span>A previsão pode mudar. Próxima atualização às {alerta.proximaAtualizacao}.</span>
              <span class="legenda-texto">
                Atualizado às {hora(alerta.atualizadoEm)} · válido até {hora(alerta.validoAte)}
              </span>
            </div>
          </section>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '10px' }}>
            <button type="button" class="btn btn--sec btn--medio" onClick={() => avisarFamilia(alerta)}>
              <Share2 size={20} aria-hidden="true" />
              Avisar a família
            </button>
            <button
              type="button"
              class="btn btn--sec btn--medio"
              aria-expanded={mostrarOficial}
              aria-controls="aviso-oficial"
              onClick={() => setMostrarOficial((v) => !v)}
            >
              <FileText size={20} aria-hidden="true" />
              Aviso oficial
            </button>
          </div>

          <div id="aviso-oficial" class="oficial" hidden={!mostrarOficial}>
            <strong>Texto oficial, igual ao SMS {SMS_ALERTAS}</strong>
            <blockquote>{alerta.textoOficial}</blockquote>
            <span class="legenda-texto">
              {alerta.fonte} · emitido em {diaHora(alerta.emitidoEm)}
            </span>
          </div>

          <section class="cartao sms-caixa" aria-labelledby="t-sms">
            <div class="sms-caixa__cab">
              <MessageSquare size={22} aria-hidden="true" />
              <div>
                <h2 id="t-sms" style={{ fontSize: '17px', fontWeight: 700 }}>
                  Receba alertas sem internet (SMS {SMS_ALERTAS})
                </h2>
                <p style={{ fontSize: '15px', color: 'var(--texto-2)', lineHeight: 1.45 }}>
                  Sem dados móveis, envie seu CEP por SMS para <strong>{SMS_ALERTAS}</strong> para receber os avisos
                  oficiais da Defesa Civil de graça.
                </p>
              </div>
            </div>
            <button
              type="button"
              class="btn btn--sec btn--medio btn--auto"
              onClick={async () => {
                const msg = await pedirNotificacaoAlerta(alerta);
                setStatusNotif(msg);
              }}
            >
              <Bell size={18} aria-hidden="true" />
              Ativar alerta neste celular
            </button>
            {statusNotif && (
              <p class="legenda-texto" role="status">
                {statusNotif}
              </p>
            )}
          </section>

          {abrigo && <CartaoAbrigo abrigo={abrigo.abrigo} km={abrigo.km} />}
        </main>
      </div>

      <nav aria-labelledby="t-ajuda" class="barra-acoes" style={{ gap: '8px' }}>
        <span id="t-ajuda" style={{ fontSize: '15px', fontWeight: 700, color: 'var(--texto-2)' }}>
          Precisa de ajuda agora?
        </span>
        <BotoesLigar />
      </nav>
    </div>
  );
}

function CabecalhoAlerta({ children }: { children?: ComponentChildren }) {
  return (
    <header class="cab">
      <div class="cab__linha" style={{ minHeight: '56px', padding: '0 12px 0 4px' }}>
        <a class="cab__voltar cab__voltar--texto" href={href('/')}>
          <ChevronLeft size={24} aria-hidden="true" />
          Voltar
        </a>
        <span class="cab__meta">
          <Check size={18} aria-hidden="true" />
          Salvo para ver sem internet
        </span>
      </div>
      <IndicadorConexao />
      {children}
    </header>
  );
}

/** Pessoa caminhando (mesmo desenho da tela A02 do canvas). */
function IconeAPe() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="13" cy="4" r="2" />
      <path d="m7 21 3-6 2 2v6" />
      <path d="m10 15 1-5 3 3h4" />
      <path d="m7 11 3-1" />
    </svg>
  );
}

export function abrigoMaisProximo(lista: Abrigo[], pos: { lat: number; lng: number }) {
  const abertos = lista
    .filter((a) => a.aberto && a.ocupadas < a.capacidade)
    .map((a) => ({ abrigo: a, km: kmEntre(pos, a) }))
    .sort((x, y) => x.km - y.km);
  return abertos[0];
}

function CartaoAbrigo({ abrigo, km }: { abrigo: Abrigo; km: number }) {
  const livres = Math.max(0, abrigo.capacidade - abrigo.ocupadas);
  const proporcao = abrigo.capacidade > 0 ? abrigo.ocupadas / abrigo.capacidade : 0;
  const pct = Math.min(100, Math.round(proporcao * 100));
  const quaseLotado = livres > 0 && proporcao >= 0.9;
  const atualizadoMs = Date.parse(abrigo.ocupacaoAtualizadaEm);
  const desatualizado = Number.isFinite(atualizadoMs) && Date.now() - atualizadoMs > 2 * 60 * 60 * 1000;
  return (
    <section
      aria-labelledby="t-abrigo"
      class="cartao"
      style={{ overflow: 'hidden', background: 'var(--superficie)', display: 'flex', flexDirection: 'column' }}
    >
      {abrigo.foto ? (
        <img class="foto-abrigo" src={abrigo.foto} alt={`Fachada do abrigo ${abrigo.nomeCurto}`} />
      ) : (
        // Espaço reservado para a foto real do abrigo (pendente no HANDOFF).
        <div class="foto-abrigo" role="img" aria-label={`Espaço para a foto do abrigo ${abrigo.nomeCurto}`}>
          Foto da {abrigo.nomeCurto}
        </div>
      )}
      <div style={{ padding: '14px 16px 16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <h2 id="t-abrigo" style={{ fontSize: '16px', fontWeight: 700, color: 'var(--texto-2)' }}>
          Se precisar sair de casa
        </h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
          <p style={{ fontSize: '19px', fontWeight: 700, lineHeight: 1.3 }}>{abrigo.nome}</p>
          <span style={{ fontSize: '15px', color: 'var(--texto-2)' }}>
            {abrigo.endereco} · {abrigo.bairro}
          </span>
        </div>
        <div class="capacidade">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '12px' }}>
            <span style={{ fontSize: '16px', fontWeight: 700 }}>Capacidade</span>
            <span class="num" style={{ fontSize: '16px', fontWeight: 700, color: 'var(--sucesso)' }}>
              {livres} vagas livres
            </span>
          </div>
          <span
            class="capacidade__barra"
            role="img"
            aria-label={`${abrigo.ocupadas} de ${abrigo.capacidade} vagas ocupadas`}
          >
            <span style={{ width: `${pct}%` }} />
          </span>
          <span class="num legenda-texto">
            {abrigo.ocupadas} de {abrigo.capacidade} ocupadas · atualizado às {hora(abrigo.ocupacaoAtualizadaEm)}
          </span>
          {desatualizado && (
            <p class="legenda-texto" style={{ color: 'var(--fase-durante-fg)', fontWeight: 600 }}>
              Atualizado há mais de 2 horas. Confirme as vagas pelo 199.
            </p>
          )}
        </div>
        <ul style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }} aria-label="Informações do abrigo">
          <li class="chip chip--contorno">
            <IconeAPe />
            {minutosAPe(km)} min a pé · {distancia(km)}
          </li>
          {quaseLotado && (
            <li class="chip chip--alto">
              <TriangleAlert size={16} aria-hidden="true" />
              Quase lotado
            </li>
          )}
          {abrigo.aberto && (
            <li class="chip chip--contorno">
              <Check size={16} aria-hidden="true" />
              Aberto agora
            </li>
          )}
          {abrigo.aceitaAnimais && (
            <li class="chip chip--contorno">
              <House size={16} aria-hidden="true" />
              Aceita animais
            </li>
          )}
        </ul>
        <p style={{ fontSize: '15px', lineHeight: 1.45 }}>{abrigo.recursos}</p>
        <a class="btn" href={href(`/mapa?abrigo=${abrigo.id}`)} style={{ minHeight: '48px' }}>
          <Navigation size={20} aria-hidden="true" />
          Como chegar
        </a>
      </div>
    </section>
  );
}

/** "Avisar a família": Share nativo no Android, Web Share API no navegador, cópia ou WhatsApp como fallback. */
async function avisarFamilia(alerta: TAlerta) {
  const texto =
    `${ROTULO_NIVEL[alerta.nivel]} da ${alerta.fonte}: ${alerta.titulo}. ` +
    `${alerta.quando}, ${alerta.onde} O que fazer: ${alerta.acoes.join(' ')} ` +
    `Emergência: 199 (Defesa Civil) ou 193 (Bombeiros).`;
  const url = location.href.split('#')[0];
  const titulo = `${ROTULO_NIVEL[alerta.nivel]}: ${alerta.titulo}`;
  if (Capacitor.isNativePlatform()) {
    try {
      await Share.share({ title: titulo, text: texto, url, dialogTitle: 'Avisar a família' });
      return;
    } catch (e) {
      const msg = String((e as { message?: string })?.message ?? '').toLowerCase();
      if (msg.includes('cancel')) return;
    }
  }
  if (navigator.share) {
    try {
      await navigator.share({ title: titulo, text: texto, url });
      return;
    } catch (e) {
      if ((e as DOMException).name === 'AbortError') return; // a pessoa cancelou
    }
  }
  try {
    await navigator.clipboard.writeText(`${texto} ${url}`);
    avisar('Mensagem copiada. Cole no WhatsApp ou no SMS para avisar sua família.');
  } catch {
    window.open(`https://wa.me/?text=${encodeURIComponent(`${texto} ${url}`)}`, '_blank', 'noopener');
  }
}
