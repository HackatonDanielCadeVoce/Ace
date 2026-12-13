import { ArrowUpRight, Waves, Wind, Zap } from 'lucide-preact';
import { CabecalhoSimples, NavInferior } from './Estrutura';
import { navegar } from '../rotas';

type GuiaId = 'ventos' | 'alagamento' | 'raios';

const GUIAS = [
  {
    id: 'ventos', nome: 'Vento e granizo', Icone: Wind, imagem: 'ventos-granizo',
    passos: [
      'Antes do temporal, guarde objetos soltos e feche as janelas.',
      'Fique dentro de casa, longe dos vidros.',
      'Afaste-se de fios caídos e ligue 199.',
    ],
    fonte: 'Defesa Civil Nacional',
    url: 'https://www.gov.br/mdr/pt-br/assuntos/protecao-e-defesa-civil/vendaval.pdf',
  },
  {
    id: 'alagamento', nome: 'Alagamento', Icone: Waves, imagem: 'alagamento',
    passos: [
      'Separe água, remédios e documentos.',
      'Não atravesse ruas alagadas a pé ou de carro.',
      'Vá para um local alto por um caminho seco.',
    ],
    fonte: 'National Weather Service',
    url: 'https://www.weather.gov/afc/FloodSafety',
  },
  {
    id: 'raios', nome: 'Raios', Icone: Zap, imagem: 'raios',
    passos: [
      'Ouviu trovão? Entre em um prédio ou carro fechado.',
      'Evite árvores, água e aparelhos ligados à tomada.',
      'Espere 30 minutos após o último trovão para sair.',
    ],
    fonte: 'National Weather Service',
    url: 'https://www.weather.gov/safety/lightning-tips',
  },
] as const;

export function guiaDoAlerta(tituloAlerta: string): GuiaId {
  const t = tituloAlerta.toLocaleLowerCase('pt-BR');
  if (/(alaga|enchente|inund|chuva|enxurrada|lagoa|arroio)/.test(t)) return 'alagamento';
  if (/(raio|trov|elétric|eletric)/.test(t)) return 'raios';
  return 'ventos';
}

export function Guias({ tema }: { tema: string | null }) {
  const guia = GUIAS.find(g => g.id === tema) ?? GUIAS[0];
  return (
    <div class="tela tela--cinza">
      <CabecalhoSimples titulo="Guias de proteção" />
      <main id="conteudo" class="conteudo" tabIndex={-1}>
        <section class="guias" data-guia={guia.id} aria-label="Orientações de proteção">
          <div class="tirinhas__abas" role="group" aria-label="Escolher guia">
            {GUIAS.map(({ id, nome, Icone }) => (
              <button key={id} type="button" class="tirinhas__aba"
                aria-pressed={id === guia.id} onClick={() => navegar('/guias?tema=' + id, true)}>
                <Icone size={22} aria-hidden="true" />
                <span>{nome}</span>
              </button>
            ))}
          </div>
          <div class="cartao guia-conteudo" aria-live="polite">
            <h2 class="guia-titulo">{guia.nome}</h2>
            <img class="guia-ilustracao" key={guia.id} src={'./guias/tirinha-' + guia.imagem + '.webp'} alt="" />
            <ol class="passos">
              {guia.passos.map((passo, i) => (
                <li key={passo}><span class="passos__num" aria-hidden="true">{i + 1}</span><span>{passo}</span></li>
              ))}
            </ol>
            <a class="guia-fonte" href={guia.url} target="_blank" rel="noopener">
              {guia.fonte} <ArrowUpRight size={15} aria-hidden="true" />
            </a>
          </div>
        </section>
      </main>
      <NavInferior atual="guias" />
    </div>
  );
}
