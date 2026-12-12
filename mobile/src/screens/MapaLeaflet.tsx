/**
 * Mapa com Leaflet + OpenStreetMap. Este arquivo (e o Leaflet) só é baixado quando a
 * pessoa abre a tela do mapa. Sem internet, os tiles não carregam: o mapa mostra um fundo
 * simplificado (lagoa, canal, bairros) e a lista abaixo continua com todas as informações.
 */
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef, useState } from 'preact/hooks';
import { FUNDO_OFFLINE } from '../dados/exemplo';
import type { Posicao } from '../lib/localizacao';
import type { Abrigo, DadosMapa } from '../tipos';

export type Modo = 'abrigos' | 'alagamento' | 'ventos';

interface Props {
  modo: Modo;
  abrigos: Abrigo[];
  mapa: DadosMapa;
  posicao: Posicao;
  selecionado?: string;
  aoSelecionar: (id: string) => void;
}

const ICONE_CASA =
  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>';

export function MapaLeaflet({ modo, abrigos, mapa, posicao, selecionado, aoSelecionar }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const mapaRef = useRef<L.Map | null>(null);
  const camadaRef = useRef<L.LayerGroup | null>(null);
  const voceRef = useRef<L.Marker | null>(null);
  const fundoRef = useRef<L.LayerGroup | null>(null);
  const [semFundo, setSemFundo] = useState(!navigator.onLine);

  // Cria o mapa uma vez.
  useEffect(() => {
    if (!ref.current) return;
    const m = L.map(ref.current, {
      zoomControl: false,
      scrollWheelZoom: false,
      // Em telas de toque, um dedo rola a página e dois dedos movem o mapa.
      dragging: !window.matchMedia('(pointer: coarse)').matches,
      attributionControl: false,
      center: [-31.765, -52.29],
      zoom: 11,
      minZoom: 10,
      maxZoom: 18,
    });
    L.control.zoom({ position: 'topright', zoomInTitle: 'Aproximar o mapa', zoomOutTitle: 'Afastar o mapa' }).addTo(m);
    L.control
      .attribution({ prefix: false })
      .addAttribution('&copy; <a href="https://www.openstreetmap.org/copyright">colaboradores do OpenStreetMap</a>')
      .addTo(m);

    const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      crossOrigin: true,
    });
    let erros = 0;
    tiles.on('tileerror', () => {
      if (++erros >= 2) setSemFundo(true);
    });
    tiles.on('tileload', () => setSemFundo(false));
    tiles.addTo(m);

    camadaRef.current = L.layerGroup().addTo(m);
    mapaRef.current = m;

    const c = m.getContainer();
    c.setAttribute('role', 'region');
    c.setAttribute(
      'aria-label',
      'Mapa de Pelotas. Use as setas para mover e os botões para aproximar ou afastar. A lista abaixo do mapa traz as mesmas informações.',
    );

    return () => {
      m.remove();
      mapaRef.current = null;
    };
  }, []);

  // Fundo simplificado quando os tiles não carregam.
  useEffect(() => {
    const m = mapaRef.current;
    if (!m) return;
    if (semFundo && !fundoRef.current) {
      const g = L.layerGroup();
      L.polygon(FUNDO_OFFLINE.lagoa, { stroke: false, fillColor: '#C9DCF0', fillOpacity: 1, interactive: false }).addTo(
        g,
      );
      L.polyline(FUNDO_OFFLINE.canal, { color: '#C9DCF0', weight: 12, interactive: false }).addTo(g);
      L.polyline(FUNDO_OFFLINE.arroio, { color: '#C9DCF0', weight: 5, interactive: false }).addTo(g);
      for (const r of FUNDO_OFFLINE.rotulos) {
        L.marker([r.lat, r.lng], {
          icon: L.divIcon({ className: '', html: '', iconSize: [0, 0] }),
          interactive: false,
          keyboard: false,
        })
          .bindTooltip(r.nome.replace('Lagoa dos ', 'Lagoa<br>dos '), {
            permanent: true,
            direction: 'center',
            className: r.nome.startsWith('Lagoa') ? 'rotulo-mapa' : 'rotulo-mapa rotulo-mapa--bairro',
          })
          .addTo(g);
      }
      g.addTo(m);
      // Fundo fica embaixo das camadas de informação.
      g.eachLayer((l) => (l as L.Path).bringToBack?.());
      fundoRef.current = g;
    } else if (!semFundo && fundoRef.current) {
      fundoRef.current.remove();
      fundoRef.current = null;
    }
  }, [semFundo]);

  // "Você está aqui"
  useEffect(() => {
    const m = mapaRef.current;
    if (!m) return;
    voceRef.current?.remove();
    voceRef.current = L.marker([posicao.lat, posicao.lng], {
      icon: L.divIcon({
        className: '',
        html: '<div class="marcador-voce"></div>',
        iconSize: [20, 20],
        iconAnchor: [10, 10],
      }),
      keyboard: false,
      interactive: false,
      zIndexOffset: 1000,
    })
      .bindTooltip(posicao.real ? 'Você está aqui' : 'Você está aqui (exemplo)', {
        permanent: true,
        direction: 'bottom',
        offset: [0, 10],
        className: 'rotulo-mapa',
      })
      .addTo(m);
  }, [posicao.lat, posicao.lng, posicao.real]);

  // Camada do modo escolhido.
  useEffect(() => {
    const m = mapaRef.current;
    const g = camadaRef.current;
    if (!m || !g) return;
    g.clearLayers();
    const limites = L.latLngBounds([[posicao.lat, posicao.lng]]);

    if (modo === 'abrigos') {
      for (const a of abrigos) {
        const sel = a.id === selecionado;
        L.marker([a.lat, a.lng], {
          icon: L.divIcon({
            className: '',
            html: `<div class="marcador-abrigo${sel ? ' marcador-abrigo--selecionado' : ''}">${ICONE_CASA}</div>`,
            iconSize: [32, 32],
            iconAnchor: [16, 16],
          }),
          // A lista equivalente abaixo do mapa é o caminho por teclado; evita dezenas de paradas no Tab.
          keyboard: false,
          title: a.nome,
          alt: a.nome,
        })
          .on('click', () => aoSelecionar(a.id))
          .addTo(g);
        limites.extend([a.lat, a.lng]);
      }
    }

    if (modo === 'alagamento') {
      for (const area of mapa.alagamento) {
        const alto = area.risco === 'alto';
        const p = L.polygon(area.contorno, {
          color: alto ? '#B34700' : '#8A6A00',
          weight: alto ? 3 : 2.5,
          fillColor: alto ? '#F3C7A6' : '#FBE7AE',
          className: alto ? 'area-alto' : 'area-medio',
        })
          .bindTooltip(`${area.nome} · risco ${alto ? 'alto' : 'médio'}`)
          .addTo(g);
        limites.extend(p.getBounds());
      }
    }

    if (modo === 'ventos') {
      L.polygon(mapa.ventos.contorno, {
        color: '#8A6A00',
        weight: 2.5,
        dashArray: '8 6',
        fillColor: '#F7C948',
        fillOpacity: 0.28,
        interactive: false,
      }).addTo(g);
      L.marker(mapa.ventos.posicaoRotulo, {
        icon: L.divIcon({ className: '', html: '', iconSize: [0, 0] }),
        interactive: false,
        keyboard: false,
      })
        .bindTooltip(mapa.ventos.rotulo, { permanent: true, direction: 'center', className: 'rotulo-mapa' })
        .addTo(g);
      limites.extend([
        [-31.79, -52.36],
        [-31.72, -52.18],
      ]);
    }

    const alvo = modo === 'abrigos' && selecionado ? abrigos.find((a) => a.id === selecionado) : undefined;
    if (alvo) {
      m.setView([alvo.lat, alvo.lng], 14);
    } else {
      m.fitBounds(limites, { padding: [24, 24], maxZoom: 14 });
    }
  }, [modo, abrigos, mapa, selecionado, posicao.lat, posicao.lng]);

  return (
    <>
      <div ref={ref} class="mapa__leaflet" />
      {semFundo && <p class="mapa__aviso">Sem internet: mapa simplificado.</p>}
    </>
  );
}
