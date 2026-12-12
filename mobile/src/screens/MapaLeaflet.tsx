/**
 * Leaflet e as geometrias locais só são carregados ao abrir a tela do mapa.
 */
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef, useState } from 'preact/hooks';
import { FUNDO_OFFLINE } from '../dados/exemplo';
import { corDoSetor, limitePelotas, poligonosPelotas, type LenteMapa, type SetorPelotas } from '../dados/mapaPelotas';
import type { Posicao } from '../lib/localizacao';
import type { Abrigo, DadosMapa } from '../tipos';

export type Modo = 'setores' | 'abrigos' | 'alagamento' | 'ventos';
export type BaseMapa = 'osm' | 'osm-escuro' | 'satelite' | 'relevo';

const BASE_OSM = {
  url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  atribuicao: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  zoom: 19,
};

const BASES = {
  osm: BASE_OSM,
  'osm-escuro': BASE_OSM,
  satelite: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    atribuicao: 'Imagens &copy; Esri, Maxar, Earthstar Geographics e comunidade GIS',
    zoom: 19,
  },
  relevo: {
    url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
    atribuicao: `&copy; <a href="https://opentopomap.org/about">OpenTopoMap</a> · ${BASE_OSM.atribuicao} · SRTM`,
    zoom: 17,
  },
} satisfies Record<BaseMapa, { url: string; atribuicao: string; zoom: number }>;

interface Props {
  modo: Modo;
  base: BaseMapa;
  lente: LenteMapa;
  setorSelecionado: string;
  aoSelecionarSetor: (id: string) => void;
  abrigos: Abrigo[];
  mapa: DadosMapa;
  posicao: Posicao;
  selecionado?: string;
  aoSelecionar: (id: string) => void;
}

const ICONE_CASA =
  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>';

export function MapaLeaflet({
  modo, base, lente, setorSelecionado, aoSelecionarSetor, abrigos, mapa, posicao, selecionado, aoSelecionar,
}: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const mapaRef = useRef<L.Map | null>(null);
  const camadaRef = useRef<L.LayerGroup | null>(null);
  const setoresRef = useRef<L.GeoJSON<SetorPelotas> | null>(null);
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
      minZoom: 9,
      maxZoom: 18,
    });
    L.control.zoom({ position: 'topright', zoomInTitle: 'Aproximar o mapa', zoomOutTitle: 'Afastar o mapa' }).addTo(m);
    L.control.attribution({ prefix: false }).addTo(m);

    L.geoJSON(limitePelotas, {
      interactive: false,
      style: { color: '#0284c7', weight: 2, dashArray: '7 5', fill: false, className: 'limite-pelotas' },
    }).addTo(m);

    camadaRef.current = L.layerGroup().addTo(m);
    mapaRef.current = m;

    const c = m.getContainer();
    c.setAttribute('role', 'region');
    c.setAttribute(
      'aria-label',
      'Mapa de Pelotas. Use dois dedos ou as teclas de seta para mover. A lista abaixo traz os dados do mapa.',
    );

    return () => {
      m.remove();
      mapaRef.current = null;
    };
  }, []);

  useEffect(() => {
    const m = mapaRef.current;
    if (!m) return;
    if (!navigator.onLine) setSemFundo(true);
    const { url, atribuicao, zoom } = BASES[base];
    const tiles = L.tileLayer(url, {
      attribution: atribuicao,
      maxNativeZoom: zoom,
      maxZoom: 19,
      crossOrigin: base === 'osm' || base === 'osm-escuro',
    });
    let carregados = 0;
    tiles.on('loading', () => {
      carregados = 0;
    });
    tiles.on('tileerror', () => {
      if (carregados === 0) setSemFundo(true);
    });
    tiles.on('tileload', () => {
      carregados++;
      setSemFundo(false);
    });
    tiles.addTo(m);
    return () => {
      tiles.remove();
    };
  }, [base]);

  useEffect(() => {
    const m = mapaRef.current;
    if (!m || modo !== 'setores') return;

    const camada = L.geoJSON(poligonosPelotas, {
      style: { className: 'setor-sgb' },
      onEachFeature: ({ properties }, layer) => {
        const rotulo = document.createElement('span');
        rotulo.textContent = `${properties.short_name} · risco ${properties.risk_level.toLowerCase()}`;
        layer.bindTooltip(rotulo);
        layer.on('click', () => aoSelecionarSetor(properties.id));
      },
    }).addTo(m);
    setoresRef.current = camada;
    return () => {
      camada.remove();
      setoresRef.current = null;
    };
  }, [modo, aoSelecionarSetor]);

  useEffect(() => {
    setoresRef.current?.setStyle((feature) => {
      if (!feature) return {};
      const setor = feature.properties;
      const ativo = setor.id === setorSelecionado;
      return {
        color: ativo ? '#0a2e5c' : '#7f1d1d',
        weight: ativo ? 4 : 2,
        fillColor: corDoSetor(setor, lente),
        fillOpacity: ativo ? 0.72 : 0.45,
      };
    });
  }, [modo, lente, setorSelecionado]);

  useEffect(() => {
    const m = mapaRef.current;
    const setores = setoresRef.current;
    if (!m || !setores) return;

    const alvo = setores.getLayers().find((layer): layer is L.Polygon<SetorPelotas> =>
      layer instanceof L.Polygon && layer.feature?.properties.id === setorSelecionado,
    );
    m.fitBounds(alvo?.getBounds() ?? setores.getBounds(), {
      padding: [24, 24],
      maxZoom: alvo ? 15 : 13,
      animate: false,
    });
    alvo?.openTooltip();
  }, [modo, setorSelecionado]);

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
    voceRef.current = null;
    if (modo === 'setores' && !posicao.real) return;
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
  }, [modo, posicao.lat, posicao.lng, posicao.real]);

  // Camada do modo escolhido.
  useEffect(() => {
    const m = mapaRef.current;
    const g = camadaRef.current;
    if (!m || !g) return;
    g.clearLayers();
    if (modo === 'setores') return;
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
      <div id="mapa-pelotas" ref={ref} class={`mapa__leaflet${base === 'osm-escuro' ? ' mapa__leaflet--escuro' : ''}`} />
      {semFundo && <p class="mapa__aviso">O fundo do mapa está indisponível. As áreas e os pontos continuam visíveis.</p>}
    </>
  );
}
