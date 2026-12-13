/** Localização do aparelho (@capacitor/geolocation no Android e Geolocation API na Web). Nunca é obrigatória: sempre há CEP ou endereço. */
import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';

export interface Posicao {
  lat: number;
  lng: number;
  precisao?: number;
  /** true quando veio do GPS; false quando é o ponto de exemplo. */
  real?: boolean;
}

const OPCOES_POSICAO = {
  enableHighAccuracy: true,
  timeout: 15000,
  maximumAge: 60000,
} as const;

function mensagemErroNativo(erro: unknown): string {
  const texto = String((erro as { message?: string })?.message ?? erro ?? '').toLowerCase();
  if (texto.includes('denied') || texto.includes('permiss')) {
    return 'Você não permitiu o uso da localização. Tudo bem: digite o CEP.';
  }
  if (texto.includes('timeout') || texto.includes('timed out')) {
    return 'A localização demorou para responder. Tente de novo em lugar aberto ou digite o CEP.';
  }
  if (texto.includes('disabled') || texto.includes('location services') || texto.includes('gps')) {
    return 'O GPS do aparelho parece desligado. Ative a localização ou digite o CEP.';
  }
  return 'Não foi possível encontrar sua localização. Digite o CEP.';
}

async function obterLocalizacaoNativa(): Promise<Posicao> {
  try {
    let status = await Geolocation.checkPermissions();
    if (status.location !== 'granted' && status.coarseLocation !== 'granted') {
      status = await Geolocation.requestPermissions({ permissions: ['location', 'coarseLocation'] });
    }
    if (status.location !== 'granted' && status.coarseLocation !== 'granted') {
      throw new Error('Você não permitiu o uso da localização. Tudo bem: digite o CEP.');
    }
    const p = await Geolocation.getCurrentPosition(OPCOES_POSICAO);
    return {
      lat: p.coords.latitude,
      lng: p.coords.longitude,
      precisao: Math.round(p.coords.accuracy),
      real: true,
    };
  } catch (e) {
    if (e instanceof Error && e.message.includes('Você não permitiu')) throw e;
    throw new Error(mensagemErroNativo(e));
  }
}

export function obterLocalizacao(): Promise<Posicao> {
  if (Capacitor.isNativePlatform()) {
    return obterLocalizacaoNativa();
  }
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      reject(new Error('Este celular não informa a localização. Digite o CEP.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) =>
        resolve({
          lat: p.coords.latitude,
          lng: p.coords.longitude,
          precisao: Math.round(p.coords.accuracy),
          real: true,
        }),
      (e) => {
        const msg =
          e.code === e.PERMISSION_DENIED
            ? 'Você não permitiu o uso da localização. Tudo bem: digite o CEP.'
            : e.code === e.TIMEOUT
              ? 'A localização demorou para responder. Tente de novo em lugar aberto ou digite o CEP.'
              : 'Não foi possível encontrar sua localização. Digite o CEP.';
        reject(new Error(msg));
      },
      OPCOES_POSICAO,
    );
  });
}
