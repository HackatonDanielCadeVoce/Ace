/**
 * Configurações do app que dependem da Defesa Civil de Pelotas.
 */

/**
 * Número oficial do WhatsApp da Defesa Civil de Pelotas, só com dígitos e com DDI e DDD
 * (exemplo de formato: '5553999990000').
 *
 * TODO(Defesa Civil): preencher com o número oficial do chatbot. Enquanto estiver vazio,
 * o botão "Abrir WhatsApp da Defesa Civil" explica que o número ainda não foi configurado
 * e indica o 199. Pergunta em aberto em docs/plano-de-telas.md, seção 5.
 */
export const WHATSAPP_DEFESA_CIVIL = '';

/** Contato da Central de Libras informado para o app. */
export const CENTRAL_LIBRAS = {
  telefone: '(51) 98016-9060',
  whatsapp: 'https://wa.me/5551980169060',
} as const;

/** Telefones de emergência (abrem o discador com tel:). */
export const TELEFONES = {
  defesaCivil: '199',
  bombeiros: '193',
  samu: '192',
  brigadaMilitar: '190',
} as const;

/** Cadastro gratuito para receber alertas por SMS (envie o CEP para 40199). */
export const SMS_ALERTAS = '40199';

/** Ponto usado para calcular distâncias quando a pessoa não compartilhou a localização (perto do Laranjal, exemplo). */
export const POSICAO_PADRAO = { lat: -31.7775, lng: -52.2445 };

/** Monta o link do WhatsApp, ou null se o número ainda não foi configurado. */
export function linkWhatsApp(texto?: string): string | null {
  const numero = WHATSAPP_DEFESA_CIVIL.replace(/\D/g, '');
  if (!numero) return null;
  const q = texto ? `?text=${encodeURIComponent(texto)}` : '';
  return `https://wa.me/${numero}${q}`;
}
