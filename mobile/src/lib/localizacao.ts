/** Localização do aparelho (Geolocation API). Nunca é obrigatória: sempre há CEP ou endereço. */

export interface Posicao {
  lat: number;
  lng: number;
  precisao?: number;
  /** true quando veio do GPS; false quando é o ponto de exemplo. */
  real?: boolean;
}

export function obterLocalizacao(): Promise<Posicao> {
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
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    );
  });
}
