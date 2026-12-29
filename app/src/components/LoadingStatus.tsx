import { Artwork } from './Artwork';
import { Icon } from './Icon';
import '../styles/loading.css';

const scenes = {
  report: 'file-text', calculate: 'chart-column',
  record: 'users', explore: 'search', reason: 'calendar-clock', mixed: 'layers',
  practice: 'download', exam: 'file-text', insufficient: 'triangle-alert',
} as const;

export function LoadingStatus({ scene, children }: { scene: keyof typeof scenes; children: string }) {
  return <div className="navi-status" role={scene === 'insufficient' ? 'alert' : 'status'}>
    <span className="navi-status__art" aria-hidden="true">
      {scene === 'report' || scene === 'calculate' || scene === 'reason' || scene === 'explore'
        ? <Artwork name={scene === 'reason' ? 'calendar' : scene === 'explore' ? 'telescope' : scene} size={64} />
        : <img src={`/assets/loading/${scene}.png`} width="64" height="64" alt="" />}
      <Icon name={scenes[scene]} size={16} />
    </span>
    <span>{children}</span>
  </div>;
}
