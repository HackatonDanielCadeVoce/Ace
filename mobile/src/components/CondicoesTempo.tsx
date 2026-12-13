import { CloudRain, Thermometer, Wind } from 'lucide-preact';
import { useEffect, useState } from 'preact/hooks';
import { gravar, useSalvo } from '../armazenamento';
import { buscarTempo, type TempoPelotas } from '../lib/tempo';

const chave = 'tempo:pelotas:v1';
const numero = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
const horario = (em: string) => new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' }).format(new Date(em));
const mostrar = (v: number | null, unidade: string) => v === null ? 'Indisponível' : `${numero.format(v)} ${unidade}`;

export function CondicoesTempo() {
  const tempo = useSalvo<TempoPelotas | null>(chave, null);
  const [carregando, setCarregando] = useState(true);
  const [falhou, setFalhou] = useState(false);
  const [agora, setAgora] = useState(Date.now());
  async function atualizar() {
    setCarregando(true);
    try { const dados = await buscarTempo(); gravar(chave, dados); setFalhou(false); }
    catch { setFalhou(true); }
    finally { setCarregando(false); setAgora(Date.now()); }
  }
  useEffect(() => {
    void atualizar();
    const recarregar = () => { void atualizar(); };
    const intervalo = setInterval(recarregar, 15 * 60_000);
    window.addEventListener('online', recarregar);
    return () => { clearInterval(intervalo); window.removeEventListener('online', recarregar); };
  }, []);
  const antigo = tempo && agora - new Date(tempo.atualEm).getTime() > 60 * 60_000;
  const direcao = tempo?.direcao === null || tempo?.direcao === undefined ? '' : ['N', 'NE', 'L', 'SE', 'S', 'SO', 'O', 'NO'][Math.round(tempo.direcao / 45) % 8];
  return <section class="tempo-atual cartao" aria-labelledby="tempo-titulo">
    <div class="tempo-cabecalho"><h2 id="tempo-titulo" class="titulo-secao">Tempo em Pelotas</h2><button type="button" class="tempo-atualizar" onClick={atualizar} disabled={carregando}>{carregando ? 'Atualizando…' : 'Atualizar'}</button></div>
    <p class="tempo-horario">{tempo ? `Condições estimadas em ${horario(tempo.atualEm)}` : carregando ? 'Consultando as condições meteorológicas…' : 'Condições meteorológicas indisponíveis.'}</p>
    {(falhou || antigo) && <p class="tempo-aviso" role="status">{tempo ? 'Dados salvos. Não foi possível confirmar as condições atuais; confira a data e o horário.' : 'Não foi possível carregar o tempo agora. Confira a conexão e tente novamente.'}</p>}
    {tempo && <>
      <dl class="tempo-medidas">
        <div><dt><Thermometer size={20} aria-hidden="true" />Temperatura</dt><dd>{mostrar(tempo.temperatura, '°C')}</dd><span>Temperatura do ar</span></div>
        <div><dt><CloudRain size={20} aria-hidden="true" />Precipitação</dt><dd>{mostrar(tempo.precipitacao, 'mm')}</dd><span>Acumulado nos últimos {tempo.intervaloMinutos} min</span></div>
        <div><dt><Wind size={20} aria-hidden="true" />Vento</dt><dd>{mostrar(tempo.vento, 'km/h')}</dd><span>{direcao ? `Vindo de ${direcao}` : 'Direção indisponível'}</span></div>
      </dl>
      <details class="tempo-proximas"><summary>Previsão para as próximas horas</summary><ul>{tempo.horas.map(h => <li key={h.em}><strong>{horario(h.em)}</strong><span>{mostrar(h.temperatura, '°C')} · vento {mostrar(h.vento, 'km/h')}</span><span>Chuva: {mostrar(h.precipitacao, 'mm')} em 1 h · chance: {mostrar(h.chance, '%')}</span></li>)}</ul></details>
    </>}
  </section>;
}
