import { BookOpen } from 'lucide-preact';
import { useEffect, useState } from 'preact/hooks';

type GuiaId = 'ventos' | 'alagamento' | 'raios';

interface GuiaVisual {
  id: GuiaId;
  aba: string;
  titulo: string;
  imagem: string;
  alt: string;
  legenda: string;
  passos: string[];
  fonte: string;
}

const GUIAS: GuiaVisual[] = [
  {
    id: 'ventos',
    aba: 'Ventos e granizo',
    titulo: 'Como agir com ventos fortes e granizo',
    imagem: './guias/tirinha-ventos-granizo.webp',
    alt: 'Tirinha em 3 quadros numerados: 1, morador recolhendo vasos e cadeiras e fechando a janela; 2, família calma em cômodo interno longe das janelas durante o temporal; 3, após o vento, pessoa mantendo distância de poste com fio caído marcado como proibido e ligando 199.',
    legenda: 'Guia visual em 3 passos para ventos fortes e queda de granizo.',
    passos: [
      'Antes da rajada: recolha vasos e objetos soltos do quintal e trave janelas e portas.',
      'Durante o temporal: fique em cômodo interno, longe de vidros e janelas.',
      'Depois: não se aproxime de fios ou postes caídos e ligue para a Defesa Civil (199).',
    ],
    fonte: 'Orientação baseada na Defesa Civil Nacional (CENAD) e comunicação de ação viável (Witte & Allen, 2000).',
  },
  {
    id: 'alagamento',
    aba: 'Alagamento',
    titulo: 'Como agir em alagamento ou enxurrada',
    imagem: './guias/tirinha-alagamento.webp',
    alt: 'Tirinha em 3 quadros numerados: 1, pessoa guardando documentos em saco plástico junto a remédios e água enquanto desliga o disjuntor; 2, sinal de proibido sobre caminhar ou dirigir em rua alagada; 3, família com mochilas e cachorro indo por rota seca a um abrigo elevado.',
    legenda: 'Guia visual em 3 passos para alagamento, enchente e enxurrada.',
    passos: [
      'Guarde documentos em saco plástico, separe remédios e água e desligue o disjuntor de energia.',
      'Nunca caminhe nem dirija em rua alagada: água em movimento derruba e esconde buracos.',
      'Se a água começar a subir, saia por caminho seco para um local alto ou abrigo aberto.',
    ],
    fonte: 'Orientação baseada na Defesa Civil Nacional (CENAD) e campanha NOAA "Turn Around, Don’t Drown".',
  },
  {
    id: 'raios',
    aba: 'Raios',
    titulo: 'Como se proteger de raios e tempestades',
    imagem: './guias/tirinha-raios.webp',
    alt: 'Tirinha em 3 quadros numerados: 1, pessoa entrando em casa fechada de alvenaria enquanto cai raio lá fora; 2, sinais de proibido usar celular carregando na tomada e proibido ficar embaixo de árvore isolada; 3, relógio marcando 30 minutos após o último trovão antes de sair.',
    legenda: 'Guia visual em 3 passos para tempestade elétrica e raios.',
    passos: [
      'Ao ouvir trovões, entre em construção fechada de alvenaria ou veículo metálico fechado.',
      'Não use celular ligado na tomada e não fique sob árvore isolada ou perto de água.',
      'Espere 30 minutos após o último trovão antes de voltar para áreas abertas.',
    ],
    fonte: 'Orientação baseada no INPE/ELAT (regra 30/30) e Defesa Civil Nacional.',
  },
];

function guiaDoAlerta(tituloAlerta: string): GuiaId {
  const t = tituloAlerta.toLocaleLowerCase('pt-BR');
  if (/(alaga|enchente|inund|chuva|enxurrada|lagoa|arroio)/.test(t)) return 'alagamento';
  if (/(raio|trov|elétric|eletric)/.test(t)) return 'raios';
  return 'ventos';
}

export function TirinhasDefesaCivil({ tituloAlerta }: { tituloAlerta: string }) {
  const sugerido = guiaDoAlerta(tituloAlerta);
  const [ativo, setAtivo] = useState<GuiaId>(sugerido);

  useEffect(() => {
    setAtivo(sugerido);
  }, [sugerido]);

  const guia = GUIAS.find((g) => g.id === ativo) ?? GUIAS[0];

  return (
    <section aria-labelledby="t-guia-visual" class="cartao tirinhas">
      <div class="tirinhas__topo">
        <BookOpen size={20} aria-hidden="true" />
        <div>
          <h2 id="t-guia-visual" class="titulo-secao" style={{ fontSize: '18px' }}>
            Guia visual de proteção
          </h2>
          <p class="legenda-texto">Instruções em tirinha para agir com segurança antes, durante e depois.</p>
        </div>
      </div>

      <div class="tirinhas__abas" role="group" aria-label="Escolher situação climática">
        {GUIAS.map((g) => (
          <button
            key={g.id}
            type="button"
            class="tirinhas__aba"
            aria-pressed={g.id === guia.id}
            onClick={() => setAtivo(g.id)}
          >
            {g.aba}
          </button>
        ))}
      </div>

      <figure class="tirinha">
        <img src={guia.imagem} alt={guia.alt} width={960} height={540} loading="lazy" decoding="async" />
        <figcaption class="legenda-texto">{guia.legenda}</figcaption>
      </figure>

      <h3 class="tirinhas__subtitulo">{guia.titulo}</h3>
      <ol class="passos">
        {guia.passos.map((p, i) => (
          <li key={p}>
            <span class="passos__num" aria-hidden="true">
              {i + 1}
            </span>
            <span>{p}</span>
          </li>
        ))}
      </ol>
      <p class="legenda-texto">{guia.fonte}</p>
    </section>
  );
}
