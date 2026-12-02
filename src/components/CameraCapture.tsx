'use client';

import { Camera } from 'lucide-react';
import { useRef } from 'react';
import type { Locale } from '@/lib/i18n';

export interface CapturedImageMeta {
  previewUrl: string;
  width: number;
  height: number;
  sizeKb: number;
  source: 'camera' | 'clipboard';
}

export async function compressImageToVolatileMemory(
  blob: Blob,
  source: 'camera' | 'clipboard'
): Promise<CapturedImageMeta> {
  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Falha ao decodificar imagem.'));
      el.src = objectUrl;
    });

    const maxDim = 800;
    const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(img, 0, 0, width, height);
    }

    let quality = 0.72;
    let dataUrl = canvas.toDataURL('image/jpeg', quality);
    while (dataUrl.length * 0.75 > 150 * 1024 && quality > 0.35) {
      quality -= 0.1;
      dataUrl = canvas.toDataURL('image/jpeg', quality);
    }

    const sizeKb = Math.max(1, Math.round((dataUrl.length * 0.75) / 1024));
    return { previewUrl: dataUrl, width, height, sizeKb, source };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

const LABELS: Record<Locale, string> = {
  'pt-BR': 'Fotografar documento',
  en: 'Capture photo',
  es: 'Fotografiar documento'
};

export default function CameraCapture({
  locale,
  onCapture
}: {
  locale: Locale;
  onCapture: (meta: CapturedImageMeta) => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !file.type.startsWith('image/')) return;
    try {
      const meta = await compressImageToVolatileMemory(file, 'camera');
      onCapture(meta);
    } catch {
      // Ignora arquivos não-imagem ou corrompidos
    }
  }

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={(e) => void handleFileChange(e)}
        style={{ display: 'none' }}
        aria-hidden="true"
      />
      <button
        type="button"
        className="tool-chip"
        onClick={() => inputRef.current?.click()}
        title="Abre a câmera diretamente (comprimido em memória volátil < 150 KB, sem gravação em disco)"
      >
        <Camera size={15} />
        <span>{LABELS[locale]}</span>
      </button>
    </>
  );
}
