/** Máscaras, validações e formatação de datas em português do Brasil. */

export const soDigitos = (v: string) => v.replace(/\D/g, '');

export function mascaraCpf(v: string): string {
  const d = soDigitos(v).slice(0, 11);
  return d
    .replace(/^(\d{3})(\d)/, '$1.$2')
    .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d{1,2})$/, '.$1-$2');
}

export function mascaraCep(v: string): string {
  const d = soDigitos(v).slice(0, 8);
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
}

export function mascaraTelefone(v: string): string {
  const d = soDigitos(v).slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : '';
  const ddd = d.slice(0, 2);
  const resto = d.slice(2);
  if (resto.length <= 4) return `(${ddd}) ${resto}`;
  const corte = resto.length === 9 ? 5 : 4;
  return `(${ddd}) ${resto.slice(0, corte)}-${resto.slice(corte)}`;
}

export function cpfValido(v: string): boolean {
  const d = soDigitos(v);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const digito = (n: number) => {
    let soma = 0;
    for (let i = 0; i < n; i++) soma += Number(d[i]) * (n + 1 - i);
    const r = (soma * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return digito(9) === Number(d[9]) && digito(10) === Number(d[10]);
}

/** Mensagens de erro: dizem o que está errado e como corrigir. */
export function erroCpf(v: string): string | null {
  const d = soDigitos(v);
  if (!d) return 'Digite o CPF do responsável.';
  if (d.length !== 11) return `O CPF tem 11 números. Você digitou ${d.length}.`;
  if (!cpfValido(d)) return 'Este CPF não é válido. Confira os números no documento.';
  return null;
}

export function erroCep(v: string): string | null {
  const d = soDigitos(v);
  if (!d) return 'Digite o CEP da moradia ou use sua localização.';
  if (d.length !== 8) return `O CEP tem 8 números. Você digitou ${d.length}. Exemplo: 96015-560.`;
  return null;
}

export function erroTelefone(v: string): string | null {
  const d = soDigitos(v);
  if (!d) return 'Digite um telefone com WhatsApp para receber os avisos.';
  if (d.length !== 11 || d[2] !== '9')
    return 'Digite o DDD e o número do celular, por exemplo (53) 98123-4567.';
  return null;
}

export function erroNome(v: string): string | null {
  const t = v.trim();
  if (!t) return 'Digite o nome completo do responsável.';
  if (t.split(/\s+/).length < 2) return 'Digite nome e sobrenome.';
  return null;
}

const FUSO = 'America/Sao_Paulo';

/** "14h32" */
export function hora(iso: string): string {
  const p = new Intl.DateTimeFormat('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: FUSO,
  }).formatToParts(new Date(iso));
  const h = p.find((x) => x.type === 'hour')?.value ?? '';
  const m = p.find((x) => x.type === 'minute')?.value ?? '';
  return `${h}h${m}`;
}

/** "12/12" */
export function dia(iso: string): string {
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', timeZone: FUSO }).format(
    new Date(iso),
  );
}

/** "12/12, 14h40" */
export function diaHora(iso: string): string {
  return `${dia(iso)}, ${hora(iso)}`;
}

/** "1,2 km" ou "800 m" */
export function distancia(km: number): string {
  if (km < 1) return `${Math.round((km * 1000) / 50) * 50} m`;
  return `${km.toLocaleString('pt-BR', { maximumFractionDigits: 1, minimumFractionDigits: 1 })} km`;
}

/** Distância em linha reta (haversine), em km. */
export function kmEntre(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const r = 6371;
  const rad = (x: number) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * r * Math.asin(Math.sqrt(h));
}

/** Minutos a pé (4,8 km/h), arredondado para 5. */
export function minutosAPe(km: number): number {
  return Math.max(5, Math.round(((km / 4.8) * 60) / 5) * 5);
}
