import { Capacitor } from '@capacitor/core';
import { Camera, Check, ChevronRight, CircleAlert, CloudOff, MapPin, Search, X } from 'lucide-preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { gravar, useOnline } from '../armazenamento';
import { avisar } from '../components/Avisos';
import { LogoGovBr } from '../components/BotaoGovBr';
import { Campo } from '../components/Campo';
import { CabecalhoSimples, CabecalhoVoltar } from '../components/Estrutura';
import { buscarCep, buscarEnderecoPorCoordenadas } from '../lib/cep';
import {
  erroCep,
  erroCpf,
  erroNome,
  erroTelefone,
  mascaraCep,
  mascaraCpf,
  mascaraTelefone,
  soDigitos,
} from '../lib/formato';
import { capturarFotoNativa, comprimirFoto } from '../lib/fotos';
import { obterLocalizacao } from '../lib/localizacao';
import { vibrarLeve } from '../lib/nativo';
import { estaOnline, SemConexao } from '../lib/rede';
import { criarPedido, lerRascunho, salvarRascunho, TEXTO_SITUACAO, usePedidos, useRascunho } from '../pedidos';
import { href, navegar, type Rota } from '../rotas';
import { useConsentimento, useUsuario } from '../sessao';
import type { RascunhoLaudo, SituacaoMoradia } from '../tipos';

const MAX_FOTOS = 3;

/** Atualiza o rascunho salvo (salvo a cada alteração: nada se perde se o app fechar). */
function alterar(f: (r: RascunhoLaudo) => RascunhoLaudo): void {
  if (!salvarRascunho(f(lerRascunho()))) {
    avisar('O celular está sem espaço para salvar o rascunho. Tente remover uma foto.');
  }
}

/** Leva o foco ao primeiro campo com erro. */
function focarPrimeiroErro() {
  setTimeout(() => {
    const el = document.querySelector<HTMLElement>('[aria-invalid="true"] input, input[aria-invalid="true"]');
    el?.focus();
    el?.scrollIntoView({ block: 'center' });
  }, 0);
}

function Rodape({
  voltar,
  rotuloVoltar,
  aoContinuar,
  rotuloContinuar = 'Continuar',
  ocupado = false,
}: {
  voltar: string;
  rotuloVoltar: string;
  aoContinuar: () => void;
  rotuloContinuar?: string;
  ocupado?: boolean;
}) {
  return (
    <footer class="barra-acoes barra-acoes--dupla">
      <a class="btn btn--sec" href={href(voltar)}>
        {rotuloVoltar}
      </a>
      <button type="button" class="btn" onClick={aoContinuar} disabled={ocupado} aria-disabled={ocupado}>
        {rotuloContinuar}
      </button>
    </footer>
  );
}

/* ------------------------------------------------------------------ */
/** A05 · Pedir laudo · 1 de 3: situação da moradia e endereço. */
export function LaudoSituacao() {
  const r = useRascunho();
  const usuario = useUsuario();
  const [tentou, setTentou] = useState(false);
  const [buscando, setBuscando] = useState(false);
  const [buscandoCep, setBuscandoCep] = useState(false);
  const [statusLocal, setStatusLocal] = useState('');
  const [statusCep, setStatusCep] = useState('');
  const ultimoCepConsultado = useRef('');
  const ultimoLogradouroAuto = useRef('');
  const ultimoBairroAuto = useRef('');

  const temLocal = r.endereco.lat !== undefined;
  const erros = {
    situacao: r.situacao ? null : 'Escolha a situação da sua moradia.',
    cep: temLocal && !r.endereco.cep ? null : erroCep(r.endereco.cep),
    logradouro: r.endereco.logradouro.trim()
      ? null
      : 'Digite a rua e o número da casa. Se não tiver número, escreva "sem número".',
  };
  const mostrar = (k: keyof typeof erros) => (tentou ? erros[k] : null);

  function continuar() {
    setTentou(true);
    if (Object.values(erros).some(Boolean)) {
      focarPrimeiroErro();
      return;
    }
    navegar('/laudo/2');
  }

  async function consultarCep(valorCep: string, forcar = false) {
    const digitos = soDigitos(valorCep);
    if (digitos.length !== 8) {
      if (forcar) setStatusCep('Digite os 8 números do CEP para buscar o endereço.');
      return;
    }
    if (!forcar && ultimoCepConsultado.current === digitos) return;
    ultimoCepConsultado.current = digitos;
    setBuscandoCep(true);
    setStatusCep('Buscando endereço pelo CEP…');
    try {
      const end = await buscarCep(digitos);
      const rascunhoAtual = lerRascunho();
      // Se a pessoa apagou ou mudou o CEP enquanto buscava, ignora resposta antiga.
      if (soDigitos(rascunhoAtual.endereco.cep) !== digitos) return;

      alterar((x) => {
        const logAtual = x.endereco.logradouro.trim();
        const bairroAtual = x.endereco.bairro.trim();
        const podePreencherLogradouro =
          Boolean(end.logradouro) && (!logAtual || logAtual === ultimoLogradouroAuto.current);
        const podePreencherBairro =
          Boolean(end.bairro) && (!bairroAtual || bairroAtual === ultimoBairroAuto.current);

        if (podePreencherLogradouro) ultimoLogradouroAuto.current = end.logradouro;
        if (podePreencherBairro) ultimoBairroAuto.current = end.bairro;

        return {
          ...x,
          endereco: {
            ...x.endereco,
            cep: end.cep,
            logradouro: podePreencherLogradouro ? end.logradouro : x.endereco.logradouro,
            bairro: podePreencherBairro ? end.bairro : x.endereco.bairro,
            lat: x.endereco.precisaoMetros !== undefined ? x.endereco.lat : (end.lat ?? x.endereco.lat),
            lng: x.endereco.precisaoMetros !== undefined ? x.endereco.lng : (end.lng ?? x.endereco.lng),
          },
        };
      });

      const partes = [end.logradouro, end.bairro, end.cidade && `${end.cidade}/${end.uf}`].filter(Boolean);
      setStatusCep(
        end.logradouro
          ? `CEP encontrado: ${partes.join(' · ')}. Acrescente o número da casa.`
          : `CEP de ${end.cidade}/${end.uf}. Digite a rua e o número da casa.`,
      );
    } catch (e) {
      setStatusCep(
        e instanceof SemConexao
          ? 'Sem internet para buscar o CEP. Preencha a rua e o bairro manualmente.'
          : (e as Error).message,
      );
    } finally {
      setBuscandoCep(false);
    }
  }

  function aoMudarCep(valor: string) {
    const mascarado = mascaraCep(valor);
    alterar((x) => ({ ...x, endereco: { ...x.endereco, cep: mascarado } }));
    const digitos = soDigitos(mascarado);
    if (digitos.length === 8) {
      consultarCep(mascarado);
    } else {
      ultimoCepConsultado.current = '';
      if (statusCep) setStatusCep('');
    }
  }

  async function usarLocalizacao() {
    setBuscando(true);
    setStatusLocal('Buscando sua localização…');
    try {
      const p = await obterLocalizacao();
      alterar((x) => ({ ...x, endereco: { ...x.endereco, lat: p.lat, lng: p.lng, precisaoMetros: p.precisao } }));
      gravar('posicao', p);
      let msg = `Localização registrada, com precisão de cerca de ${p.precisao} metros.`;

      if (estaOnline()) {
        const end = await buscarEnderecoPorCoordenadas(p.lat, p.lng);
        if (end) {
          alterar((x) => {
            const logAtual = x.endereco.logradouro.trim();
            const bairroAtual = x.endereco.bairro.trim();
            const cepAtual = soDigitos(x.endereco.cep);
            const podeLog = Boolean(end.logradouro) && (!logAtual || logAtual === ultimoLogradouroAuto.current);
            const podeBairro = Boolean(end.bairro) && (!bairroAtual || bairroAtual === ultimoBairroAuto.current);
            const podeCep = Boolean(end.cep) && cepAtual.length === 0;
            if (podeLog) ultimoLogradouroAuto.current = end.logradouro;
            if (podeBairro) ultimoBairroAuto.current = end.bairro;
            return {
              ...x,
              endereco: {
                ...x.endereco,
                cep: podeCep ? end.cep : x.endereco.cep,
                logradouro: podeLog ? end.logradouro : x.endereco.logradouro,
                bairro: podeBairro ? end.bairro : x.endereco.bairro,
              },
            };
          });
          if (end.logradouro) {
            msg += ` Endereço aproximado: ${end.logradouro}${end.bairro ? `, ${end.bairro}` : ''}. Confira o número.`;
          }
        }
      }
      vibrarLeve('leve');
      setStatusLocal(msg);
    } catch (e) {
      setStatusLocal((e as Error).message);
    } finally {
      setBuscando(false);
    }
  }

  const situacoes = Object.entries(TEXTO_SITUACAO) as [SituacaoMoradia, string][];

  return (
    <div class="tela">
      <CabecalhoVoltar titulo="Pedir laudo" voltarPara="/" etapa={{ atual: 1, total: 3 }} />
      <main id="conteudo" class="conteudo">
        <p class="texto-2" style={{ fontSize: '16px' }}>
          O laudo da Defesa Civil comprova que a moradia está em área de risco ou em local irregular. Ele pode ser usado
          no pedido de programas habitacionais.
        </p>

        {usuario ? (
          <span class="chip chip--sucesso">
            <Check size={16} aria-hidden="true" />
            Você entrou com gov.br
          </span>
        ) : (
          <a
            class="aviso-info"
            href={href('/entrar?volta=/laudo/1')}
            style={{ textDecoration: 'none', alignItems: 'center', gap: '12px' }}
          >
            <LogoGovBr variante="colorido" altura={18} />
            <span style={{ flex: 1, lineHeight: 1.4 }}>
              <strong>Entre com gov.br</strong> e seus dados já vêm preenchidos.
            </span>
            <ChevronRight size={22} aria-hidden="true" />
          </a>
        )}

        <fieldset
          class="grupo"
          aria-invalid={mostrar('situacao') ? 'true' : undefined}
          aria-describedby={mostrar('situacao') ? 'erro-situacao' : undefined}
        >
          <legend class="grupo__legenda">Qual é a situação da sua moradia?</legend>
          {mostrar('situacao') && (
            <p class="campo__erro" id="erro-situacao" style={{ marginBottom: '8px' }}>
              <CircleAlert size={18} aria-hidden="true" />
              {mostrar('situacao')}
            </p>
          )}
          <div class="opcoes">
            {situacoes.map(([valor, texto]) => (
              <label key={valor} class={`opcao${r.situacao === valor ? ' opcao--marcada' : ''}`}>
                <input
                  type="radio"
                  name="situacao"
                  value={valor}
                  checked={r.situacao === valor}
                  onChange={() => alterar((x) => ({ ...x, situacao: valor }))}
                />
                {texto}
              </label>
            ))}
          </div>
        </fieldset>

        <div class="secao" style={{ gap: '14px' }}>
          <div class="campo-cep-grupo">
            <div class="campo-cep-linha">
              <Campo
                id="cep"
                rotulo="CEP da moradia"
                valor={r.endereco.cep}
                erro={mostrar('cep')}
                inputMode="numeric"
                autoComplete="postal-code"
                placeholder="00000-000"
                aoMudar={aoMudarCep}
              />
              <button
                type="button"
                class="btn btn--sec btn--medio campo-cep-btn"
                onClick={() => consultarCep(r.endereco.cep, true)}
                disabled={buscandoCep}
              >
                <Search size={18} aria-hidden="true" />
                {buscandoCep ? 'Buscando…' : 'Buscar CEP'}
              </button>
            </div>
            {statusCep && (
              <p class="legenda-texto" role="status">
                {statusCep}
              </p>
            )}
          </div>
          <button type="button" class="btn btn--sec btn--medio btn--auto" onClick={usarLocalizacao} disabled={buscando}>
            <MapPin size={20} aria-hidden="true" />
            {temLocal ? 'Atualizar minha localização' : 'Usar minha localização'}
          </button>
          <p class="legenda-texto" role="status">
            {statusLocal || (temLocal ? 'Localização do celular registrada para a vistoria.' : '')}
          </p>
          <Campo
            id="logradouro"
            rotulo="Rua e número"
            valor={r.endereco.logradouro}
            erro={mostrar('logradouro')}
            autoComplete="street-address"
            aoMudar={(v) => alterar((x) => ({ ...x, endereco: { ...x.endereco, logradouro: v } }))}
          />
          <Campo
            id="bairro"
            rotulo="Bairro (opcional)"
            valor={r.endereco.bairro}
            autoComplete="address-level3"
            aoMudar={(v) => alterar((x) => ({ ...x, endereco: { ...x.endereco, bairro: v } }))}
          />
        </div>
      </main>
      <Rodape voltar="/" rotuloVoltar="Cancelar" aoContinuar={continuar} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/** A06 · Pedir laudo · 2 de 3: dados do responsável e fotos. */
export function LaudoDados() {
  const r = useRascunho();
  const usuario = useUsuario();
  const consentimento = useConsentimento();
  const [tentou, setTentou] = useState(false);
  const [statusFotos, setStatusFotos] = useState('');
  const arquivoRef = useRef<HTMLInputElement>(null);

  // Com login gov.br, preenche os campos vazios uma vez.
  useEffect(() => {
    if (!usuario) return;
    const atual = lerRascunho().responsavel;
    if (!atual.nome && !atual.cpf && !atual.telefone) {
      alterar((x) => ({ ...x, responsavel: { nome: usuario.nome, cpf: usuario.cpf, telefone: usuario.telefone } }));
    }
  }, [usuario?.cpf]);

  const preenchido = !!usuario && r.responsavel.cpf === usuario.cpf;
  const erros = {
    nome: erroNome(r.responsavel.nome),
    cpf: erroCpf(r.responsavel.cpf),
    telefone: erroTelefone(r.responsavel.telefone),
  };
  const mostrar = (k: keyof typeof erros) => (tentou ? erros[k] : null);

  function continuar() {
    setTentou(true);
    if (Object.values(erros).some(Boolean)) {
      focarPrimeiroErro();
      return;
    }
    navegar('/laudo/3');
  }

  async function adicionarFotos(lista: FileList | null) {
    if (!lista?.length) return;
    const espaco = MAX_FOTOS - lerRascunho().fotos.length;
    const arquivos = Array.from(lista).slice(0, espaco);
    setStatusFotos('Preparando as fotos…');
    try {
      const novas = await Promise.all(arquivos.map(comprimirFoto));
      alterar((x) => ({ ...x, fotos: [...x.fotos, ...novas].slice(0, MAX_FOTOS) }));
      const total = lerRascunho().fotos.length;
      setStatusFotos(
        `${total} ${total === 1 ? 'foto adicionada' : 'fotos adicionadas'}.` +
          (lista.length > espaco ? ` O limite é de ${MAX_FOTOS} fotos.` : ''),
      );
    } catch (e) {
      setStatusFotos((e as Error).message);
    }
    if (arquivoRef.current) arquivoRef.current.value = '';
  }

  async function adicionarFotoNativa() {
    if (lerRascunho().fotos.length >= MAX_FOTOS) return;
    setStatusFotos('Abrindo câmera ou galeria…');
    try {
      const nova = await capturarFotoNativa();
      if (!nova) {
        setStatusFotos('');
        return;
      }
      alterar((x) => ({ ...x, fotos: [...x.fotos, nova].slice(0, MAX_FOTOS) }));
      const total = lerRascunho().fotos.length;
      setStatusFotos(`${total} ${total === 1 ? 'foto adicionada' : 'fotos adicionadas'}.`);
    } catch (e) {
      setStatusFotos((e as Error).message);
    }
  }

  function clicarAdicionarFoto() {
    if (Capacitor.isNativePlatform()) {
      adicionarFotoNativa();
    } else {
      arquivoRef.current?.click();
    }
  }

  function removerFoto(i: number) {
    alterar((x) => ({ ...x, fotos: x.fotos.filter((_, j) => j !== i) }));
    setStatusFotos(`Foto ${i + 1} removida.`);
  }

  return (
    <div class="tela">
      <CabecalhoVoltar titulo="Pedir laudo" voltarPara="/laudo/1" etapa={{ atual: 2, total: 3 }} />
      <main id="conteudo" class="conteudo" style={{ gap: '16px' }}>
        <div class="secao" style={{ gap: '8px' }}>
          <h2 class="titulo-secao" style={{ fontSize: '19px' }}>Seus dados</h2>
          {preenchido && (
            <span class="chip chip--sucesso">
              <Check size={16} aria-hidden="true" />
              {consentimento ? 'Preenchido com gov.br e Cadastro Único' : 'Preenchido com gov.br'}
            </span>
          )}
        </div>
        <Campo
          id="nome"
          rotulo="Nome completo"
          valor={r.responsavel.nome}
          erro={mostrar('nome')}
          autoComplete="name"
          aoMudar={(v) => alterar((x) => ({ ...x, responsavel: { ...x.responsavel, nome: v } }))}
        />
        <Campo
          id="cpf"
          rotulo="CPF"
          valor={r.responsavel.cpf}
          erro={mostrar('cpf')}
          inputMode="numeric"
          placeholder="000.000.000-00"
          aoMudar={(v) => alterar((x) => ({ ...x, responsavel: { ...x.responsavel, cpf: mascaraCpf(v) } }))}
        />
        <Campo
          id="telefone"
          rotulo="Telefone com WhatsApp"
          ajuda="Avisamos cada etapa por aqui."
          valor={r.responsavel.telefone}
          erro={mostrar('telefone')}
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          placeholder="(53) 90000-0000"
          aoMudar={(v) => alterar((x) => ({ ...x, responsavel: { ...x.responsavel, telefone: mascaraTelefone(v) } }))}
        />

        <section class="secao" style={{ gap: '8px' }} aria-labelledby="t-fotos">
          <h3 id="t-fotos" class="campo__rotulo">
            Fotos da moradia
          </h3>
          <p class="campo__ajuda">Opcional. Até {MAX_FOTOS} fotos: fachada e o problema (rachadura, água, encosta).</p>
          <ul class="fotos">
            {r.fotos.map((f, i) => (
              <li key={i} class="foto">
                <img src={f} alt={`Foto ${i + 1} da moradia`} />
                <button
                  type="button"
                  class="foto__remover"
                  aria-label={`Remover foto ${i + 1}`}
                  onClick={() => removerFoto(i)}
                >
                  <X size={20} aria-hidden="true" />
                </button>
              </li>
            ))}
            {r.fotos.length < MAX_FOTOS && (
              <li>
                <button
                  type="button"
                  class="foto foto--adicionar"
                  style={{ width: '100%' }}
                  onClick={clicarAdicionarFoto}
                >
                  <Camera size={24} aria-hidden="true" />
                  Adicionar
                  <span class="sr-only"> foto da moradia</span>
                </button>
              </li>
            )}
          </ul>
          <input
            ref={arquivoRef}
            type="file"
            accept="image/*"
            multiple
            hidden
            tabIndex={-1}
            aria-hidden="true"
            onChange={(e) => adicionarFotos((e.currentTarget as HTMLInputElement).files)}
          />
          <p class="legenda-texto" role="status">
            {statusFotos}
          </p>
        </section>
      </main>
      <Rodape voltar="/laudo/1" rotuloVoltar="Voltar" aoContinuar={continuar} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/** A07 · Pedir laudo · 3 de 3: revisão, declaração e envio. */
export function LaudoRevisar() {
  const r = useRascunho();
  const online = useOnline();
  const [tentou, setTentou] = useState(false);
  const [enviando, setEnviando] = useState(false);

  // Rascunho incompleto (ex.: link direto): volta para a etapa que falta.
  useEffect(() => {
    if (!r.situacao || !r.endereco.logradouro) navegar('/laudo/1', true);
    else if (erroCpf(r.responsavel.cpf) || erroNome(r.responsavel.nome) || erroTelefone(r.responsavel.telefone))
      navegar('/laudo/2', true);
  }, []);

  const erroDeclaracao = tentou && !r.declaracao ? 'Marque a declaração para enviar o pedido.' : null;

  async function enviar() {
    setTentou(true);
    if (!r.declaracao) {
      focarPrimeiroErro();
      return;
    }
    setEnviando(true);
    try {
      const p = await criarPedido(lerRascunho());
      vibrarLeve('sucesso');
      navegar(`/laudo/enviado?id=${p.id}`, true);
    } finally {
      setEnviando(false);
    }
  }

  const endereco = [r.endereco.logradouro, r.endereco.bairro, r.endereco.cep && `CEP ${r.endereco.cep}`]
    .filter(Boolean)
    .join(' · ');

  const itens: { rotulo: string; valor: string; etapa: string; campo: string }[] = [
    { rotulo: 'Situação', valor: r.situacao ? TEXTO_SITUACAO[r.situacao] : '—', etapa: '/laudo/1', campo: 'situação' },
    {
      rotulo: 'Endereço',
      valor: endereco + (r.endereco.lat !== undefined ? ' · com localização do celular' : ''),
      etapa: '/laudo/1',
      campo: 'endereço',
    },
    {
      rotulo: 'Responsável',
      valor: `${r.responsavel.nome} · CPF ${r.responsavel.cpf}`,
      etapa: '/laudo/2',
      campo: 'responsável',
    },
    { rotulo: 'Contato', valor: r.responsavel.telefone, etapa: '/laudo/2', campo: 'contato' },
    {
      rotulo: 'Fotos',
      valor: r.fotos.length === 0 ? 'Nenhuma foto' : r.fotos.length === 1 ? '1 foto' : `${r.fotos.length} fotos`,
      etapa: '/laudo/2',
      campo: 'fotos',
    },
  ];

  return (
    <div class="tela">
      <CabecalhoVoltar titulo="Pedir laudo" voltarPara="/laudo/2" etapa={{ atual: 3, total: 3 }} />
      <main id="conteudo" class="conteudo" style={{ gap: '16px' }}>
        <h2 class="titulo-secao" style={{ fontSize: '19px' }}>Confira antes de enviar</h2>
        <dl class="revisao">
          {itens.map((i) => (
            <div class="revisao__item" key={i.rotulo}>
              <div>
                <dt>{i.rotulo}</dt>
                <dd>{i.valor}</dd>
              </div>
              <a class="revisao__alterar" href={href(i.etapa)}>
                Alterar<span class="sr-only"> {i.campo}</span>
              </a>
            </div>
          ))}
        </dl>
        <div class="campo">
          <label class="confirmacao">
            <input
              type="checkbox"
              checked={r.declaracao}
              aria-invalid={erroDeclaracao ? 'true' : undefined}
              aria-describedby={erroDeclaracao ? 'erro-declaracao' : undefined}
              onChange={(e) => alterar((x) => ({ ...x, declaracao: (e.currentTarget as HTMLInputElement).checked }))}
            />
            Declaro que as informações são verdadeiras e autorizo a consulta ao CadÚnico.
          </label>
          {erroDeclaracao && (
            <p class="campo__erro" id="erro-declaracao">
              <CircleAlert size={18} aria-hidden="true" />
              {erroDeclaracao}
            </p>
          )}
        </div>
        {!online && (
          <p class="aviso-info aviso-info--neutro">
            <CloudOff size={20} aria-hidden="true" />
            <span>
              Você está sem internet. O pedido fica salvo no celular e é enviado sozinho quando a conexão voltar.
            </span>
          </p>
        )}
      </main>
      <Rodape
        voltar="/laudo/2"
        rotuloVoltar="Voltar"
        aoContinuar={enviar}
        rotuloContinuar={enviando ? 'Enviando…' : 'Enviar pedido'}
        ocupado={enviando}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/** A08 · Pedido enviado (ou salvo na fila, sem internet). */
export function LaudoEnviado({ rota }: { rota: Rota }) {
  const pedidos = usePedidos();
  const p = pedidos.find((x) => x.id === rota.params.get('id')) ?? pedidos.find((x) => !x.exemplo);

  if (!p) {
    return (
      <div class="tela">
        <CabecalhoSimples titulo="Pedir laudo" />
        <main id="conteudo" class="conteudo">
          <p>Não encontramos este pedido no celular.</p>
          <a class="btn" href={href('/pedidos')}>
            Ver meus pedidos
          </a>
        </main>
      </div>
    );
  }

  const enviado = p.estado === 'enviado';
  return (
    <div class="tela">
      <CabecalhoSimples titulo="Pedir laudo" />
      <main id="conteudo" class="conteudo" style={{ padding: '28px var(--margem) 20px', gap: '20px' }}>
        <div role="status" class="secao" style={{ alignItems: 'flex-start', gap: '12px' }}>
          <span class={`icone-circulo${enviado ? '' : ' icone-circulo--pendente'}`} aria-hidden="true">
            {enviado ? <Check size={32} stroke-width={3} /> : <CloudOff size={30} />}
          </span>
          <h2 class="titulo-tela" tabIndex={-1} data-foco-principal>
            {enviado ? 'Pedido enviado' : p.estado === 'enviando' ? 'Enviando pedido…' : 'Pedido salvo no celular'}
          </h2>
          <p style={{ fontSize: '17px', lineHeight: 1.45 }}>
            Número do protocolo{enviado ? '' : ' provisório'}: <strong class="protocolo">{p.protocolo}</strong>
          </p>
          <p class="texto-2" style={{ fontSize: '16px', lineHeight: 1.45 }}>
            {enviado
              ? 'Guarde este número. Você também recebe a confirmação pelo WhatsApp.'
              : 'Você está sem internet. O pedido será enviado sozinho quando a conexão voltar. Guarde este número.'}
          </p>
        </div>
        <section aria-labelledby="t-depois" class="secao" style={{ gap: '12px' }}>
          <h3 id="t-depois" class="titulo-secao" style={{ fontSize: '18px' }}>
            O que acontece agora
          </h3>
          <ol class="passos passos--detalhe">
            {[
              ['Análise do pedido', 'A equipe confere os dados e as fotos.'],
              ['Vistoria na moradia', 'A Defesa Civil combina a data com você pelo WhatsApp.'],
              ['Emissão do laudo', 'Você recebe o laudo para usar no programa habitacional.'],
            ].map(([t, d], i) => (
              <li key={t}>
                <span class="passos__num" aria-hidden="true" style={{ color: 'var(--azul-700)' }}>
                  {i + 1}
                </span>
                <span class="passos__texto">
                  <span class="passos__titulo">{t}</span>
                  <span class="passos__desc">{d}</span>
                </span>
              </li>
            ))}
          </ol>
        </section>
      </main>
      <footer class="barra-acoes">
        <a class="btn" href={href('/pedidos')}>
          Acompanhar meu pedido
        </a>
        <a class="btn btn--sec" href={href('/')}>
          Voltar ao início
        </a>
      </footer>
    </div>
  );
}
