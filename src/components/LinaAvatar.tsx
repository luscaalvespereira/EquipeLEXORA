'use client';

export type LinaPose =
  | 'ola'
  | 'comemorando'
  | 'alerta'
  | 'pensando'
  | 'prancheta'
  | 'explicando'
  | 'comparando'
  | 'cofrinho'
  | 'bracos-cruzados'
  | 'rosto';

const POSE_FILES: Record<LinaPose, { src: string; alt: string }> = {
  ola: { src: '/lina/lina-ola.png', alt: 'Lina acenando em boas-vindas' },
  comemorando: { src: '/lina/lina-comemorando.png', alt: 'Lina comemorando conformidade atendida' },
  alerta: { src: '/lina/lina-alerta.png', alt: 'Lina em postura de alerta de conformidade' },
  pensando: { src: '/lina/lina-pensando.png', alt: 'Lina analisando dados faltantes' },
  prancheta: { src: '/lina/lina-prancheta.png', alt: 'Lina conferindo lista de documentos' },
  explicando: { src: '/lina/lina-explicando.png', alt: 'Lina explicando termos técnicos em linguagem simples' },
  comparando: { src: '/lina/lina-comparando.png', alt: 'Lina comparando versões normativas' },
  cofrinho: { src: '/lina/lina-cofrinho.png', alt: 'Lina explicando tarifas operacionais' },
  'bracos-cruzados': { src: '/lina/lina-bracos-cruzados.png', alt: 'Lina em postura de verificação rigorosa' },
  rosto: { src: '/lina/lina-rosto.png', alt: 'Ícone da mascote Lina' }
};

export function pickLinaPose(veredito?: string, encaminhado?: boolean, intencao?: string): LinaPose {
  if (intencao === 'manipulacao') return 'alerta';
  if (encaminhado) return 'prancheta';
  if (veredito === 'atende') return 'comemorando';
  if (veredito === 'nao_atende') return 'alerta';
  if (veredito === 'faltam_dados') return 'pensando';
  if (intencao === 'checklist') return 'prancheta';
  return 'explicando';
}

export default function LinaAvatar({
  pose = 'ola',
  size = 76,
  className = ''
}: {
  pose?: LinaPose;
  size?: number;
  className?: string;
}) {
  const meta = POSE_FILES[pose] ?? POSE_FILES.ola;
  return (
    <img
      src={meta.src}
      alt={meta.alt}
      width={size}
      height={size}
      loading="lazy"
      className={`lina-avatar ${className}`.trim()}
      style={{
        width: size,
        height: 'auto',
        objectFit: 'contain',
        flexShrink: 0
      }}
    />
  );
}
