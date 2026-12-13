import { CloudOff, CloudRain, Droplets, LocateFixed, MapPin, RefreshCw, Search, Wifi, Wind } from 'lucide-preact';
import { useState } from 'preact/hooks';
import { gravar, useOnline } from '../armazenamento';
import { atualizarPrevisao, usePrevisao } from '../dados';
import { PREVISAO_EXEMPLO } from '../dados/exemplo';
import { buscarCep, buscarEnderecoPorCoordenadas, resolverCoordenadasCep } from '../lib/cep';
import {
  formatarChuva,
  formatarTemperatura,
  formatarVento,
  LOCAL_CLIMA_PADRAO,
  salvarLocalClima,
  salvarUnidadesClima,
  useLocalClima,
  useUnidadesClima,
} from '../lib/clima';
import { hora, mascaraCep, soDigitos } from '../lib/formato';
import { obterLocalizacao } from '../lib/localizacao';
import type { LocalClima, UnidadeTemp, UnidadeVento } from '../tipos';
import { avisar } from './Avisos';
import { SimboloClima } from './SimboloClima';

export function CartaoClima() {
  const previsao = usePrevisao();
  const online = useOnline();
  const localSalvo = useLocalClima();
  const unidades = useUnidadesClima();

  const [mostrarLocal, setMostrarLocal] = useState(false);
  const [cepInput, setCepInput] = useState(localSalvo.cep ?? '');
  const [buscandoLocal, setBuscandoLocal] = useState(false);
  const [atualizando, setAtualizando] = useState(false);
  const [statusLocal, setStatusLocal] = useState('');

  const atual = previsao.dados.atual ?? PREVISAO_EXEMPLO.atual!;
  const dias = previsao.dados.dias ?? PREVISAO_EXEMPLO.dias!;
  const localExibido = previsao.dados.local ?? localSalvo;
  const emTempoReal = previsao.dados.fonte === 'open-meteo' && online;

  const tempAtual = formatarTemperatura(atual.temperaturaC, unidades.temp);
  const sensacao = formatarTemperatura(atual.sensacaoC, unidades.temp);
  const hoje = dias[0];
  const minHoje = formatarTemperatura(hoje?.tempMinC ?? atual.temperaturaC, unidades.temp);
  const maxHoje = formatarTemperatura(hoje?.tempMaxC ?? atual.temperaturaC, unidades.temp);
  const vento = formatarVento(atual.ventoKmh, unidades.vento);
  const rajada = formatarVento(atual.rajadaKmh, unidades.vento);
  const chuvaHoje = formatarChuva(atual.chuvaMm, unidades.vento);

  async function atualizarAgora(destino?: LocalClima) {
    setAtualizando(true);
    const ok = await atualizarPrevisao(destino ?? localSalvo);
    setAtualizando(false);
    if (!ok) {
      avisar(online ? 'Não foi possível atualizar o clima agora.' : 'Sem internet. Mostrando o último clima salvo.');
    }
  }

  async function buscarPorCep(e: Event) {
    e.preventDefault();
    const digitos = soDigitos(cepInput);
    if (digitos.length !== 8) {
      setStatusLocal('Digite os 8 números do CEP para buscar o clima.');
      return;
    }
    setBuscandoLocal(true);
    setStatusLocal('Buscando endereço e clima para este CEP…');
    try {
      const end = await buscarCep(digitos);
      const coords = await resolverCoordenadasCep(end);
      if (!coords) {
        setStatusLocal('Encontramos o CEP, mas não as coordenadas no mapa. Tente outro CEP ou use sua localização.');
        return;
      }
      const nome =
        end.bairro && end.cidade
          ? `${end.bairro}, ${end.cidade}`
          : end.cidade
            ? `${end.cidade}${end.uf ? `, ${end.uf}` : ''}`
            : `CEP ${end.cep}`;
      const novoLocal: LocalClima = {
        nome,
        cep: end.cep,
        lat: coords.lat,
        lng: coords.lng,
        origem: 'cep',
      };
      salvarLocalClima(novoLocal);
      const ok = await atualizarPrevisao(novoLocal);
      setStatusLocal('');
      setMostrarLocal(false);
      avisar(
        ok
          ? `Clima atualizado para ${nome}.`
          : `Local alterado para ${nome}. O clima será atualizado quando houver conexão.`,
      );
    } catch (err) {
      setStatusLocal((err as Error).message);
    } finally {
      setBuscandoLocal(false);
    }
  }

  async function usarGps() {
    setBuscandoLocal(true);
    setStatusLocal('Buscando sua localização…');
    try {
      const pos = await obterLocalizacao();
      gravar('posicao', pos);
      const end = online ? await buscarEnderecoPorCoordenadas(pos.lat, pos.lng) : null;
      const nome =
        end && (end.bairro || end.cidade)
          ? [end.bairro, end.cidade].filter(Boolean).join(', ')
          : 'Sua localização';
      const novoLocal: LocalClima = {
        nome,
        cep: end?.cep || undefined,
        lat: pos.lat,
        lng: pos.lng,
        origem: 'gps',
      };
      salvarLocalClima(novoLocal);
      const ok = await atualizarPrevisao(novoLocal);
      setStatusLocal('');
      setMostrarLocal(false);
      avisar(
        ok
          ? `Clima atualizado para ${nome}.`
          : `Localização salva (${nome}). O clima será atualizado quando houver conexão.`,
      );
    } catch (err) {
      setStatusLocal((err as Error).message);
    } finally {
      setBuscandoLocal(false);
    }
  }

  async function voltarPelotas() {
    salvarLocalClima(LOCAL_CLIMA_PADRAO);
    setCepInput('');
    setStatusLocal('');
    setMostrarLocal(false);
    await atualizarAgora(LOCAL_CLIMA_PADRAO);
    avisar('Clima ajustado para Pelotas, RS.');
  }

  const trocarTemp = (temp: UnidadeTemp) => salvarUnidadesClima({ ...unidades, temp });
  const trocarVento = (ventoUni: UnidadeVento) => salvarUnidadesClima({ ...unidades, vento: ventoUni });

  return (
    <section class="cartao previsao" aria-labelledby="t-previsao">
      <div class="previsao__topo">
        <div class="previsao__cabecalho">
          <div class="previsao__titulo-linha">
            <h2 id="t-previsao" class="previsao__titulo titulo-secao">
              Clima e previsão
            </h2>
            <span class={`previsao__selo${emTempoReal ? ' previsao__selo--real' : ''}`}>
              {emTempoReal ? <Wifi size={14} aria-hidden="true" /> : <CloudOff size={14} aria-hidden="true" />}
              {emTempoReal ? 'Tempo real' : 'Dados salvos'}
            </span>
          </div>
          <span class="legenda-texto">Atualizado às {hora(previsao.dados.atualizadoEm)}</span>
        </div>

        <div class="previsao__acoes-topo">
          <button
            type="button"
            class="previsao__local"
            aria-expanded={mostrarLocal}
            aria-controls="clima-painel-local"
            onClick={() => setMostrarLocal((v) => !v)}
          >
            <MapPin size={16} aria-hidden="true" />
            <span class="previsao__local-nome">{localExibido.nome}</span>
            <span class="previsao__trocar">Trocar</span>
          </button>
          <button
            type="button"
            class="previsao__atualizar"
            aria-label="Atualizar previsão do clima"
            disabled={atualizando}
            onClick={() => atualizarAgora()}
          >
            <RefreshCw size={18} aria-hidden="true" class={atualizando ? 'girando' : undefined} />
          </button>
        </div>
      </div>

      <div id="clima-painel-local" class="previsao__painel-local" hidden={!mostrarLocal}>
        <form class="previsao__form-cep" onSubmit={buscarPorCep}>
          <label class="sr-only" for="clima-cep">
            CEP para ver o clima
          </label>
          <input
            id="clima-cep"
            type="text"
            inputMode="numeric"
            autoComplete="postal-code"
            placeholder="CEP (ex.: 96015-560)"
            class="campo__entrada previsao__cep-input"
            value={cepInput}
            onInput={(e) => setCepInput(mascaraCep((e.currentTarget as HTMLInputElement).value))}
          />
          <button type="submit" class="btn btn--medio" disabled={buscandoLocal}>
            <Search size={18} aria-hidden="true" />
            Buscar
          </button>
        </form>
        <div class="previsao__local-atalhos">
          <button type="button" class="btn btn--sec btn--medio" onClick={usarGps} disabled={buscandoLocal}>
            <LocateFixed size={18} aria-hidden="true" />
            {buscandoLocal ? 'Buscando…' : 'Usar minha localização'}
          </button>
          {localSalvo.origem !== 'padrao' && (
            <button type="button" class="link-botao" onClick={voltarPelotas} disabled={buscandoLocal}>
              Voltar para Pelotas
            </button>
          )}
        </div>
        {statusLocal && (
          <p class="legenda-texto" role="status">
            {statusLocal}
          </p>
        )}
      </div>

      <div class="previsao__hero">
        <div class="previsao__simbolo">
          <SimboloClima condicao={atual.condicao} ehDia={atual.ehDia} tamanho={56} />
        </div>
        <div class="previsao__hero-info">
          <div class="previsao__temp-linha">
            <span class="previsao__temp num">
              <span aria-hidden="true">
                {tempAtual.valor}
                <span class="previsao__unidade-temp">{tempAtual.unidade}</span>
              </span>
              <span class="sr-only">{tempAtual.textoAcessivel}</span>
            </span>
            <span class="previsao__condicao">{atual.descricao}</span>
          </div>
          <p class="previsao__sensacao num">
            Sensação {sensacao.valor}
            {sensacao.unidade} · Mín {minHoje.valor}° · Máx {maxHoje.valor}°
          </p>
        </div>
      </div>

      <dl class="previsao__metricas">
        <div>
          <dt>
            <Wind size={15} aria-hidden="true" />
            Vento
          </dt>
          <dd>
            <span aria-hidden="true">
              {vento.valor} <span class="previsao__uni">{vento.unidade}</span>
            </span>
            <span class="sr-only">{vento.textoAcessivel}</span>
          </dd>
        </div>
        <div>
          <dt>
            <CloudRain size={15} aria-hidden="true" />
            Chuva hoje
          </dt>
          <dd>
            <span aria-hidden="true">
              {chuvaHoje.valor} <span class="previsao__uni">{chuvaHoje.unidade}</span>
            </span>
            <span class="sr-only">{chuvaHoje.textoAcessivel}</span>
          </dd>
        </div>
        <div>
          <dt>
            <Droplets size={15} aria-hidden="true" />
            Umidade
          </dt>
          <dd>
            <span aria-hidden="true">
              {atual.umidadePct}
              <span class="previsao__uni">%</span>
            </span>
            <span class="sr-only">{atual.umidadePct} por cento</span>
          </dd>
        </div>
      </dl>

      {atual.rajadaKmh > atual.ventoKmh + 5 && (
        <p class="previsao__rajada legenda-texto num">
          Rajadas de até {rajada.valor} {rajada.unidade}
        </p>
      )}

      <div class="previsao__unidades" role="group" aria-label="Unidades de medida">
        <div class="previsao__seg" role="group" aria-label="Unidade de temperatura">
          {(['C', 'F'] as UnidadeTemp[]).map((u) => (
            <button
              key={u}
              type="button"
              class="previsao__seg-btn"
              aria-pressed={unidades.temp === u}
              aria-label={u === 'C' ? 'Graus Celsius' : 'Graus Fahrenheit'}
              onClick={() => trocarTemp(u)}
            >
              °{u}
            </button>
          ))}
        </div>

        <div class="previsao__seg" role="group" aria-label="Unidade de vento e chuva">
          {(
            [
              { id: 'kmh', rotulo: 'km/h', desc: 'Quilômetros por hora e milímetros' },
              { id: 'ms', rotulo: 'm/s', desc: 'Metros por segundo e milímetros' },
              { id: 'mph', rotulo: 'mph', desc: 'Milhas por hora e polegadas' },
            ] as const
          ).map((op) => (
            <button
              key={op.id}
              type="button"
              class="previsao__seg-btn"
              aria-pressed={unidades.vento === op.id}
              aria-label={op.desc}
              onClick={() => trocarVento(op.id)}
            >
              {op.rotulo}
            </button>
          ))}
        </div>
      </div>

      <ul class="previsao__dias" aria-label="Previsão para os próximos dias">
        {dias.map((d) => {
          const min = formatarTemperatura(d.tempMinC, unidades.temp);
          const max = formatarTemperatura(d.tempMaxC, unidades.temp);
          const chuva = formatarChuva(d.chuvaMm, unidades.vento);
          return (
            <li key={d.data} class="previsao__dia">
              <span class="previsao__dia-nome">{d.rotulo}</span>
              <SimboloClima condicao={d.condicao} ehDia tamanho={30} />
              <span class="sr-only">{d.descricao}</span>
              <span class="previsao__dia-temps num">
                <strong>{max.valor}°</strong> / {min.valor}°
              </span>
              <span class="previsao__dia-chuva num">
                {d.chuvaMm >= 0.5 ? `${chuva.valor} ${chuva.unidade}` : 'Sem chuva'}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
