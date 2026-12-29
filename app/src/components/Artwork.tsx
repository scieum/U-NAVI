import '../styles/artwork.css';

export type Illustration = 'laptop' | 'telescope' | 'calculate' | 'report' | 'calendar' | 'cards'
  | 'graduate' | 'umbrella' | 'empty' | 'teacher';
export type ClayIcon = 'grades' | 'calculator' | 'chart' | 'campus' | 'applications' | 'message' | 'exam' | 'class';

// Decorative only. Every action and status keeps its own readable label.
export function Artwork({ name, size, className = '' }: {
  name: Illustration | ClayIcon; size: number; className?: string;
}) {
  return <img className={`navi-art ${className}`} src={`/assets/gilkong/${name}.png`} alt=""
    width={size} height={size} decoding="async" draggable={false} />;
}
