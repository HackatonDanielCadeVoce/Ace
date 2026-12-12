import { useState } from 'preact/hooks';
import { cenarioPelotas } from '../dados/cenarioMapa';

const controles = [
  { id: 'rain', nome: 'Chuva em 24 horas', unidade: 'mm', max: 350, passo: 1 },
  { id: 'water', nome: 'Nível relativo da água', unidade: 'm', max: 3.5, passo: 0.1 },
  { id: 'wind', nome: 'Vento sul/sudeste', unidade: 'km/h', max: 140, passo: 1 },
  { id: 'horizon', nome: 'Horizonte temporal', unidade: 'h', max: 72, passo: 6 },
] as const;
const numero = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });

export function AjustesSimulacao({ aoSimular }: { aoSimular: (cenario: typeof cenarioPelotas) => void }) {
  const [valores, setValores] = useState({ rain: 85, water: 1.2, wind: 45, horizon: 24 });
  const [ocupado, setOcupado] = useState(false);
  const [mensagem, setMensagem] = useState('');
  async function executar(evento: Event) {
    evento.preventDefault(); setOcupado(true); setMensagem('Calculando cenário…');
    try {
      const resposta = await fetch('/api/simulacao-inundacao', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(valores), signal: AbortSignal.timeout(65000),
      });
      const dados = await resposta.json();
      if (!resposta.ok) throw new Error(dados.error || 'Não foi possível calcular o cenário.');
      if (!dados.mancha || !Array.isArray(dados.areas) || !dados.resumo || !dados.parametros) throw new Error('Resposta de simulação inválida.');
      aoSimular(dados);
      setMensagem('Cenário atualizado no mapa e nas listas abaixo.');
    } catch {
      setMensagem('Não foi possível atualizar. O cenário anterior continua exibido. Confira a conexão e tente novamente.');
    } finally { setOcupado(false); }
  }
  return <section class="conteudo ajustes-simulacao" aria-labelledby="ajustes-simulacao-titulo">
    <h2 id="ajustes-simulacao-titulo" class="titulo-secao">Ajustar simulação</h2>
    <p>Arraste as barras e toque em Simular. São condições hipotéticas, não medições atuais.</p>
    <form onSubmit={executar}>
      <fieldset disabled={ocupado}>
        <legend class="sr-only">Condições da simulação</legend>
        {controles.map(controle => <div class="ajuste-simulacao" key={controle.id}>
          <label for={`sim-${controle.id}`}>{controle.nome}</label>
          <output for={`sim-${controle.id}`}>{numero.format(valores[controle.id])} {controle.unidade}</output>
          <input id={`sim-${controle.id}`} type="range" min="0" max={controle.max} step={controle.passo} value={valores[controle.id]}
            aria-valuetext={`${numero.format(valores[controle.id])} ${controle.unidade}`}
            onInput={evento => { setValores(atual => ({ ...atual, [controle.id]: Number(evento.currentTarget.value) })); setMensagem('Condições alteradas. Toque em Simular para atualizar o mapa.'); }} />
          <div class="ajuste-simulacao-limites" aria-hidden="true"><span>0 {controle.unidade}</span><span>{numero.format(controle.max)} {controle.unidade}</span></div>
        </div>)}
      </fieldset>
      <p class="legenda-texto">O nível da água é relativo ao cenário, não a uma régua. Modelo experimental; acompanhe os avisos oficiais.</p>
      <button class="botao botao--primario" type="submit" disabled={ocupado}>{ocupado ? 'Calculando…' : 'Simular condições'}</button>
      <p role="status" aria-live="polite">{mensagem}</p>
    </form>
  </section>;
}
