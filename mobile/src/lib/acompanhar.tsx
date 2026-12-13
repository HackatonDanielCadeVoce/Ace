import { useState } from 'preact/hooks';
import { MapPin, X } from 'lucide-preact';
import { Geolocation } from '@capacitor/geolocation';
import { gravar, apagar, useSalvo } from '../armazenamento';
import { atualizarPrevisao } from '../dados';
import { lerLocalClima, salvarLocalClima, LOCAL_CLIMA_PADRAO } from './clima';
import type { Posicao } from './localizacao';
import { kmEntre } from './formato';
import { href } from '../rotas';

let tentar = () => {};
export function acompanhar() {
  let id: string | undefined;
  let geracao = 0;
  let primeiro = true;
  let gpsSolicitado = false;
  let expira: number | undefined;
  let ultimo = 0;
  function parar() {
    geracao++;
    if (id !== undefined) void Geolocation.clearWatch({ id }).catch(() => {});
    id = undefined;
  }
  function falha() {
    apagar('posicao');
    gravar('gps-status', 'Localização indisponível. Confira a permissão e o GPS.');
    primeiro = true;
    if (lerLocalClima().origem === 'gps') {
      salvarLocalClima(LOCAL_CLIMA_PADRAO);
      void atualizarPrevisao();
    }
  }
  async function iniciar() {
    parar();
    if (document.hidden) return;
    const atual = geracao;
    gravar('gps-status', 'Buscando sua localização…');
    try {
      const token = await Geolocation.watchPosition({
        enableHighAccuracy: true, timeout: 20000, maximumAge: 10000, minimumUpdateInterval: 5000,
      }, (p, erro) => {
        if (atual !== geracao) return;
        if (!p || erro || Date.now() - p.timestamp > 120000) {
          if (expira === undefined) falha();
          return;
        }
        const { latitude: lat, longitude: lng, accuracy } = p.coords;
        const pos = { lat, lng, precisao: Math.round(accuracy), real: true };
        gravar('posicao', pos);
        window.clearTimeout(expira);
        expira = window.setTimeout(() => { expira = undefined; falha(); }, 120000);
        const local = lerLocalClima();
        const acompanhaClima = local.origem === 'gps' || local.origem === 'padrao';
        const deslocamento = kmEntre(pos, local);
        if (gpsSolicitado || (acompanhaClima && (primeiro || (deslocamento >= .5 &&
            (Date.now() - ultimo > 60000 || deslocamento >= 2))))) {
          gpsSolicitado = false;
          primeiro = false;
          ultimo = Date.now();
          const alvo = { nome: 'Minha localização', origem: 'gps' as const,
            lat: Number(lat.toFixed(3)), lng: Number(lng.toFixed(3)) };
          salvarLocalClima(alvo);
          void atualizarPrevisao(alvo);
        }
      });
      if (atual === geracao) id = token;
      else await Geolocation.clearWatch({ id: token });
    } catch { if (atual === geracao) falha(); }
  }
  tentar = () => { gpsSolicitado = true; void iniciar(); };
  apagar('posicao');
  void iniciar();
  const timer = window.setInterval(() => { if (!document.hidden) void atualizarPrevisao(); }, 5 * 60000);
  document.addEventListener('visibilitychange', iniciar);
  return () => {
    document.removeEventListener('visibilitychange', iniciar);
    clearInterval(timer);
    parar();
    window.clearTimeout(expira);
    apagar('posicao');
  };
}

// A dispensa vale até o app ser reaberto, inclusive ao trocar de aba.
let dispensado = false;
export function LocalAtual() {
  const pos = useSalvo<Posicao | null>('posicao', null);
  const status = useSalvo('gps-status', 'Buscando sua localização…');
  const [oculto, ocultar] = useState(dispensado);
  if (oculto) return null;
  return (
    <div class="aviso-info aviso-info--neutro cartao local-atual">
      <MapPin size={18} aria-hidden="true" />
      {pos?.real ? (
        <a href={href('/mapa?modo=ventos')} aria-label="Localização ativa. Ver vento no mapa">
          <strong>Localização ativa</strong> · Ver vento
        </a>
      ) : (
        <span><span role="status">{status}</span>{' '}
          <button type="button" class="local-repetir" disabled={status.startsWith('Buscando')}
            onClick={() => tentar()}>Localizar</button>
        </span>
      )}
      <button type="button" class="local-fechar" aria-label="Fechar aviso de localização"
        onClick={() => { dispensado = true; ocultar(true); document.getElementById('conteudo')?.focus(); }}>
        <X size={20} aria-hidden="true" />
      </button>
    </div>
  );
}
