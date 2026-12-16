import photos from "../data/customer-photos.json";
import { customerAlbum } from "../lib/customerPost";
import "../styles/customer-gallery.css";

const albumSet = new URL(customerAlbum).searchParams.get("set");

export default function CustomerPhotoGrid({ limit = photos.length }) {
  return (
    <div className="customer-photo-grid">
      {photos.slice(0, limit).map(({ id }, index) => (
        <a key={id} href={`https://www.facebook.com/photo/?fbid=${id}&set=${albumSet}`}
          target="_blank" rel="noreferrer">
          <img src={`/assets/happy-customers/${id}.webp`} loading="lazy" decoding="async"
            alt={`Laaba Phones customer photo ${index + 1} of ${photos.length}`} />
        </a>
      ))}
    </div>
  );
}
