import type { DocumentPhoto } from "@/modules/photos/queries";

/** The business's photos on a quote or invoice link. Each opens full size in a new tab. */
export function PublicPhotos({ publicKey, photos, title }: { publicKey: string; photos: DocumentPhoto[]; title: string }) {
  if (!photos.length) return null;
  return (
    <section className="mt-6 break-inside-avoid">
      <p className="text-xs font-medium tracking-wide text-ink-soft uppercase">{title}</p>
      <ul className="mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {photos.map((p) => (
          <li key={p.id}>
            <a href={`/photo/${publicKey}/${p.id}`} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-xl border border-line bg-muted">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/photo/${publicKey}/${p.id}`} alt={p.caption ?? title} loading="lazy" decoding="async" className="aspect-[4/3] w-full object-cover" />
            </a>
            {p.caption ? <p className="mt-1 text-xs break-words text-ink-soft">{p.caption}</p> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
