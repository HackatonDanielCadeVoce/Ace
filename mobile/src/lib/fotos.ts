/** Compressão de fotos no aparelho e captura nativa (@capacitor/camera) no Android. */
import { Capacitor } from '@capacitor/core';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';

const LADO_MAXIMO = 1024;
const QUALIDADE = 0.6;

export async function comprimirFoto(arquivo: File): Promise<string> {
  const url = URL.createObjectURL(arquivo);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('Não foi possível abrir esta foto.'));
      i.src = url;
    });
    const escala = Math.min(1, LADO_MAXIMO / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * escala);
    canvas.height = Math.round(img.naturalHeight * escala);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Não foi possível preparar a foto.');
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', QUALIDADE);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function capturarFotoNativa(): Promise<string | null> {
  if (!Capacitor.isNativePlatform()) return null;
  try {
    const foto = await Camera.getPhoto({
      resultType: CameraResultType.DataUrl,
      source: CameraSource.Prompt,
      quality: 65,
      width: LADO_MAXIMO,
      height: LADO_MAXIMO,
      correctOrientation: true,
      promptLabelHeader: 'Foto da moradia',
      promptLabelPhoto: 'Escolher da galeria',
      promptLabelPicture: 'Tirar foto',
      promptLabelCancel: 'Cancelar',
    });
    return foto.dataUrl ?? null;
  } catch (e) {
    const msg = String((e as { message?: string })?.message ?? '').toLowerCase();
    if (msg.includes('cancel') || msg.includes('user')) return null;
    if (msg.includes('denied') || msg.includes('permiss')) {
      throw new Error('Permita o acesso à câmera ou às fotos nas configurações do celular.');
    }
    throw new Error('Não foi possível capturar a foto.');
  }
}
