import { useState } from 'react';
import type { EventMedia } from '../../types';

/** Les médias vivent dans `public/` : le chemin suit l'endroit où le site est installé. */
export const mediaUrl = (src: string): string =>
  /^(https?:|data:)/.test(src) ? src : import.meta.env.BASE_URL + src.replace(/^\//, '');

/** Un tirage à bord blanc et, s'il y en a d'autres, une planche de vignettes pour le remplacer. */
export function PhotoGallery({ images }: { images: EventMedia[] }) {
  const [index, setIndex] = useState(0);
  const [missing, setMissing] = useState<ReadonlySet<string>>(new Set());
  const current = images[index] ?? images[0];
  if (!current) return null;
  return (
    <div className="photos">
      <div className="photo">
        {missing.has(current.src) ? (
          <p className="photo-missing">Image indisponible : {current.alt}</p>
        ) : (
          <img
            src={mediaUrl(current.src)}
            alt={current.alt}
            onError={() => setMissing((known) => new Set(known).add(current.src))}
          />
        )}
      </div>
      {images.length > 1 && (
        <ul className="photo-strip">
          {images.map((image, position) => (
            <li key={image.src}>
              <button
                type="button"
                aria-label={`Photo ${position + 1} sur ${images.length} : ${image.alt}`}
                aria-current={position === index}
                onClick={() => setIndex(position)}
              >
                <img src={mediaUrl(image.src)} alt="" loading="lazy" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
