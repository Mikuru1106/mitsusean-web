import { SiBilibili, SiTiktok, SiQq } from 'react-icons/si';
import { profile } from '../data/content';
import { asset } from '../lib/asset';

const icons = {
  bilibili: <SiBilibili />,
  douyin: <SiTiktok />,
  qq: <SiQq />,
  mihuashi: <img src={asset('/mihuashi.ico')} alt="" className="size-6" />,
};

export default function SocialLinks() {
  return (
    <div className="poster-socials">
      {Object.entries(profile.social).map(([key, { url, label }]) => (
        url && url !== '#' && (
          <a key={key} data-platform={key} href={url} target="_blank" rel="noopener noreferrer"
            title={label} aria-label={label}>
            {icons[key as keyof typeof icons]}
          </a>
        )
      ))}
    </div>
  );
}
