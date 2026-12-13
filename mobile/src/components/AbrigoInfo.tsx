import { useState } from 'preact/hooks';
import { House } from 'lucide-preact';
import type { Abrigo } from '../tipos';
import { diaHora } from '../lib/formato';

const arquivo: Record<string, [string, string]> = {
  'edmar-fetter': ['Divulgação/SAS', 'prefeitura-desocupa-abrigo-da-escola-edmar-fetter'],
  aabb: ['Michel Corvello', 'abrigo-recebe-apresentacao-da-banda-do-exercito'],
  'esef-ufpel': ['Gustavo Vara', 'abrigo-de-pelotas-e-referencia-em-acolhimento-e-integracao'],
  'colonia-z3': ['Michel Corvello', 'colonia-z3-e-exemplo-de-acolhimento-em-abrigo-do-municipio'],
};
const cadastros: Record<string, string> = {
  '88880000-8888-4888-8888-000000002001': 'colonia-z3',
  '88880000-8888-4888-8888-000000002002': 'edmar-fetter',
  '88880000-8888-4888-8888-000000002003': 'esef-ufpel',
  '88880000-8888-4888-8888-000000002005': 'aabb',
};
export function FotoAbrigo({ a, mini = false }: { a: Abrigo; mini?: boolean }) {
  const id = cadastros[a.id] ?? a.id;
  const [erro, setErro] = useState('');
  const local = arquivo[id] ? `./abrigos/${id}.jpg` : '';
  const src = a.foto && erro !== a.foto ? a.foto : local;
  const foto = src && erro !== src && (
    <img class={mini ? 'abrigo-mini' : 'foto-abrigo'} src={src} onError={() => setErro(src)}
      alt={mini ? '' : `Registro de ${a.nomeCurto}`} />
  );
  if (mini) return foto || <House size={24} aria-hidden="true" />;
  const busca = [id === 'colonia-z3' ? 'Salão Paroquial João Paulo II' : a.nome,
    a.endereco.includes('confirmar') ? '' : a.endereco, a.bairro, 'Pelotas RS'].filter(Boolean).join(', ');
  return (
    <div class="abrigo-foto">
      {foto}
      {foto && src === local && (
        <a class="legenda-texto" href={'https://www.pelotas.com.br/noticia/' + arquivo[id][1]} target="_blank" rel="noopener">
          Arquivo de 2024 · {arquivo[id][0]} / Prefeitura de Pelotas
        </a>
      )}
      <a class="btn btn--sec btn--medio" target="_blank" rel="noopener"
        href={'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(busca)}>
        Ver local no Google Maps ↗
      </a>
    </div>
  );
}

export function ocupacao(a: Abrigo, agora = Date.now()) {
  const { ocupadas, capacidade } = a;
  const idade = agora - Date.parse(a.ocupacaoAtualizadaEm);
  if (!Number.isInteger(capacidade) || capacidade <= 0 || !Number.isInteger(ocupadas) || ocupadas < 0 ||
      (!a.aberto || a.id.startsWith('88880000-8888-4888-8888-00000000200') || !(idade >= 0 && idade <= 7200000))) return null;
  const taxa = ocupadas / capacidade;
  const pct = taxa >= 1 ? 100 : Math.min(99, Math.round(taxa * 100));
  const nivel = taxa >= 1 ? 'Lotado' : taxa >= .9 ? 'Quase lotado' : taxa >= .7 ? 'Alta' :
    taxa >= .4 ? 'Moderada' : ocupadas ? 'Baixa' : 'Vazio';
  return { pct, nivel, livres: Math.max(0, capacidade - ocupadas),
    cor: taxa >= .9 ? '#be3541' : taxa >= .7 ? '#bd6800' : '#098269' };
}

export function Lotacao({ a, mini, agora }: { a: Abrigo; mini?: boolean; agora?: number }) {
  const info = ocupacao(a, agora);
  if (!info) return <span class="legenda-texto">Lotação não confirmada</span>;
  return (
    <span class={mini ? 'abrigo-resumo' : 'capacidade'}>
      <strong>Ocupação · {info.nivel} ({info.pct}%)</strong>
      <span class="capacidade__barra" aria-hidden="true">
        <span style={{ width: info.pct + '%', background: info.cor }} />
      </span>
      <span>{info.livres} vagas livres de {a.capacidade}</span>
      {!mini && <span class="legenda-texto">{'Registro de ' + diaHora(a.ocupacaoAtualizadaEm)}</span>}
    </span>
  );
}
