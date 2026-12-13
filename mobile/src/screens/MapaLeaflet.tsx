/**
 * Leaflet e as geometrias locais só são carregados ao abrir a tela do mapa.
 */
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef, useState } from 'preact/hooks';
import { origemDoMapa } from '../dados';
import { FUNDO_OFFLINE } from '../dados/exemplo';
import { corDoSetor, limitePelotas, poligonosPelotas, type LenteMapa, type SetorPelotas } from '../dados/mapaPelotas';
import { formatarVento, rosaDosVentos } from '../lib/clima';
import type { Posicao } from '../lib/localizacao';
import type { Abrigo, DadosMapa, UnidadeVento } from '../tipos';

export type Modo = 'setores' | 'abrigos' | 'ventos';
export type BaseMapa = 'osm' | 'osm-escuro' | 'satelite' | 'relevo';
export type FiltroRisco = 'todos' | 'muito_alto' | 'alto';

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

const PONTOS_VENTO_PELOTAS: { id: string; nome: string; pos: [number, number] }[] = [
  { id: 'laranjal', nome: 'Laranjal', pos: [-31.766, -52.226] },
  { id: 'z3', nome: 'Colônia Z3', pos: [-31.712, -52.185] },
  { id: 'sao-goncalo', nome: 'São Gonçalo', pos: [-31.789, -52.326] },
  { id: 'centro', nome: 'Centro · 3 Vendas', pos: [-31.748, -52.342] },
];

export interface SelecaoRisco {
  id: string;
  tipo?: 'setor' | 'area';
}

interface Props {
  modo: Modo;
  base: BaseMapa;
  lente: LenteMapa;
  filtroRisco: FiltroRisco;
  selecao?: SelecaoRisco;
  aoSelecionarSetor: (id: string, tipo?: 'setor' | 'area') => void;
  abrigos: Abrigo[];
  mapa: DadosMapa;
  posicao: Posicao;
  selecionado?: string;
  aoSelecionar: (id: string) => void;
  ventoDirecaoGraus?: number;
  ventoRajadaKmh?: number;
  unidadeVento: UnidadeVento;
}

const ICONE_CASA =
  '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>';

function svgSetaVento(grausFluxo: number): string {
  return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" style="transform:rotate(${grausFluxo}deg)" aria-hidden="true"><path d="M12 19V5"/><path d="m6 11 6-6 6 6"/></svg>`;
}

export function MapaLeaflet({
  modo,
  base,
  lente,
  filtroRisco,
  selecao,
  aoSelecionarSetor,
  abrigos,
  mapa,
  posicao,
  selecionado,
  aoSelecionar,
  ventoDirecaoGraus,
  ventoRajadaKmh = 0,
  unidadeVento,
}: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const mapaRef = useRef<L.Map | null>(null);
  const camadaRef = useRef<L.LayerGroup | null>(null);
  const setoresRef = useRef<L.GeoJSON<SetorPelotas> | null>(null);
  const areasPublicadasRef = useRef<L.LayerGroup | null>(null);
  const voceRef = useRef<L.Marker | null>(null);
  const fundoRef = useRef<L.LayerGroup | null>(null);
  const [semFundo, setSemFundo] = useState(!navigator.onLine);
  const mostraSetores = modo === 'setores';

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
      style: { color: '#2854bd', weight: 2, dashArray: '7 5', fill: false, className: 'limite-pelotas' },
    }).addTo(m);

    const paneAreas = m.createPane('areasPublicadasPane');
    paneAreas.style.zIndex = '430';
    areasPublicadasRef.current = L.layerGroup().addTo(m);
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
      areasPublicadasRef.current = null;
      camadaRef.current = null;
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

  // Camada dos setores SGB sincronizada com filtroRisco.
  useEffect(() => {
    const m = mapaRef.current;
    if (!m || !mostraSetores) return;

    const filtrados: GeoJSON.FeatureCollection<GeoJSON.Geometry, SetorPelotas> = {
      ...poligonosPelotas,
      features: poligonosPelotas.features.filter((f) => {
        if (filtroRisco === 'muito_alto') return f.properties.risk_level === 'Muito alto';
        if (filtroRisco === 'alto') return f.properties.risk_level === 'Alto';
        return true;
      }),
    };

    const camada = L.geoJSON(filtrados, {
      style: { className: 'setor-sgb' },
      onEachFeature: ({ properties }, layer) => {
        const rotulo = document.createElement('span');
        rotulo.textContent = `${properties.short_name} · risco ${properties.risk_level.toLowerCase()}`;
        layer.bindTooltip(rotulo, { className: 'mapa-tooltip' });
        layer.on('click', () => aoSelecionarSetor(properties.id, 'setor'));
      },
    }).addTo(m);
    setoresRef.current = camada;
    return () => {
      camada.remove();
      setoresRef.current = null;
    };
  }, [mostraSetores, filtroRisco, aoSelecionarSetor]);

  // Áreas publicadas pela Defesa Civil (/api/publico/mapa) sobrepostas aos setores.
  useEffect(() => {
    const g = areasPublicadasRef.current;
    if (!g) return;
    g.clearLayers();
    if (modo !== 'setores') return;

    const origemMapa = origemDoMapa(mapa);
    const prefixo = origemMapa === 'api' ? 'Área publicada' : origemMapa === 'exemplo' ? 'Exemplo offline' : 'Área salva';
    for (const area of mapa.alagamento) {
      if (area.contorno.length < 3) continue;
      const ativa = selecao?.tipo === 'area' && selecao.id === area.id;
      const rotulo = document.createElement('span');
      rotulo.textContent = `${prefixo} · ${area.nome} (risco ${area.risco})`;
      L.polygon(area.contorno, {
        pane: 'areasPublicadasPane',
        color: ativa ? '#18386b' : '#2854bd',
        weight: ativa ? 3.5 : 2,
        dashArray: ativa ? undefined : '6 4',
        fillColor: '#35a4ef',
        fillOpacity: ativa ? 0.34 : 0.16,
        className: 'area-publicada-dc',
      })
        .bindTooltip(rotulo, { className: 'mapa-tooltip' })
        .on('click', () => aoSelecionarSetor(area.id, 'area'))
        .addTo(g);
    }
  }, [
    modo,
    mapa.alagamento,
    mapa.origem,
    mapa.atualizadoEm,
    mapa.ventos.titulo,
    selecao?.id,
    selecao?.tipo,
    aoSelecionarSetor,
  ]);

  useEffect(() => {
    setoresRef.current?.setStyle((feature) => {
      if (!feature) return {};
      const setor = feature.properties;
      const ativo = selecao?.tipo !== 'area' && setor.id === selecao?.id;
      const hachuraRisco =
        setor.risk_level === 'Muito alto' ? 'url(#mapa-hachura-cruzada)' : 'url(#mapa-hachura-laranja)';
      return {
        color: ativo ? '#18386b' : '#8a3b00',
        weight: ativo ? 4 : 2,
        fillColor: lente === 'risco' ? hachuraRisco : corDoSetor(setor, lente),
        fillOpacity: ativo ? 0.82 : 0.65,
      };
    });
  }, [modo, lente, filtroRisco, selecao, mostraSetores]);

  useEffect(() => {
    const m = mapaRef.current;
    const setores = setoresRef.current;
    if (!m || !setores || modo !== 'setores') return;

    if (selecao?.tipo === 'area') {
      const area = mapa.alagamento.find((a) => a.id === selecao.id);
      if (area && area.contorno.length >= 3) {
        m.fitBounds(L.latLngBounds(area.contorno), { padding: [28, 28], maxZoom: 14, animate: false });
        setores.eachLayer((layer) => layer.closeTooltip());
        return;
      }
    }

    const alvo =
      selecao?.tipo !== 'area'
        ? setores
            .getLayers()
            .find(
              (layer): layer is L.Polygon<SetorPelotas> =>
                layer instanceof L.Polygon && layer.feature?.properties.id === selecao?.id,
            )
        : undefined;
    const limites = alvo?.getBounds() ?? setores.getBounds();
    if (limites.isValid()) {
      m.fitBounds(limites, {
        padding: [24, 24],
        maxZoom: alvo ? 15 : 13,
        animate: false,
      });
    }
    setores.eachLayer((layer) => layer.closeTooltip());
    alvo?.openTooltip();
  }, [modo, filtroRisco, selecao, mapa.alagamento]);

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

  // Camada dos modos Abrigos e Ventos fortes.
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

    if (modo === 'ventos') {
      if (mapa.ventos.contorno.length >= 3) {
        L.polygon(mapa.ventos.contorno, {
          color: '#8A5200',
          weight: 2.5,
          dashArray: '8 6',
          fillColor: 'url(#mapa-hachura-vento)',
          fillOpacity: 0.78,
          interactive: false,
          className: 'faixa-vento',
        }).addTo(g);
        for (const pt of mapa.ventos.contorno) {
          limites.extend(pt);
        }
        if (mapa.ventos.rotulo && !semFundo) {
          L.marker(mapa.ventos.posicaoRotulo, {
            icon: L.divIcon({ className: '', html: '', iconSize: [0, 0] }),
            interactive: false,
            keyboard: false,
          })
            .bindTooltip(mapa.ventos.rotulo, { permanent: true, direction: 'center', className: 'rotulo-mapa' })
            .addTo(g);
        }
      }

      if (typeof ventoDirecaoGraus === 'number' && Number.isFinite(ventoDirecaoGraus)) {
        const rosa = rosaDosVentos(ventoDirecaoGraus);
        const setaHtml = svgSetaVento(rosa.grausFluxo);
        const rajadaFmt = ventoRajadaKmh > 0 ? formatarVento(ventoRajadaKmh, unidadeVento) : null;
        const picoTxt = rajadaFmt ? ` · rajadas de até ${rajadaFmt.valor} ${rajadaFmt.unidade}` : '';

        for (const ponto of PONTOS_VENTO_PELOTAS) {
          const tip = document.createElement('span');
          tip.textContent = `${ponto.nome} · vento de ${rosa.nome} (${rosa.sigla}) rumo a ${rosa.paraOnde}${picoTxt}`;
          L.marker(ponto.pos, {
            icon: L.divIcon({
              className: '',
              html: `<div class="marcador-vento" title="${tip.textContent}"><span class="marcador-vento__seta">${setaHtml}</span></div>`,
              iconSize: [32, 32],
              iconAnchor: [16, 16],
            }),
            keyboard: false,
            alt: `${ponto.nome}, direção do vento ${rosa.nome}`,
          })
            .bindTooltip(tip, { className: 'mapa-tooltip' })
            .addTo(g);
          limites.extend(ponto.pos);
        }
      }

      limites.extend([
        [-31.81, -52.37],
        [-31.69, -52.17],
      ]);
    }

    const alvo = modo === 'abrigos' && selecionado ? abrigos.find((a) => a.id === selecionado) : undefined;
    if (alvo) {
      m.setView([alvo.lat, alvo.lng], 14);
    } else {
      m.fitBounds(limites, { padding: [24, 24], maxZoom: 13 });
    }
  }, [modo, abrigos, mapa, selecionado, posicao.lat, posicao.lng, ventoDirecaoGraus, ventoRajadaKmh, unidadeVento, semFundo]);

  return (
    <>
      <div id="mapa-pelotas" ref={ref} class={`mapa__leaflet${base === 'osm-escuro' ? ' mapa__leaflet--escuro' : ''}`} />
      {semFundo && <p class="mapa__aviso" role="status">O fundo do mapa está indisponível. As áreas e os pontos continuam visíveis.</p>}
    </>
  );
}
