import { createRoot } from "react-dom/client";
import HomeRail from "./components/HomeRail";
import photos from "./data/customer-photos.json";
import { customerAlbum } from "./lib/customerPost";
import "./styles/customer-gallery.css";

const albumSet = new URL(customerAlbum).searchParams.get("set");

function CustomerGallery() {
  return (
    <HomeRail label="customer photos" className="customer-photo-track">
      {photos.map(({ id, src }, index) => {
        const fallback = `/assets/happy-customers/${id}.webp`;
        const expires = parseInt(new URL(src).searchParams.get("oe"), 16) * 1000;
        return (
          <a key={id} href={`https://www.facebook.com/photo/?fbid=${id}&set=${albumSet}`}
            target="_blank" rel="noreferrer">
            <img src={expires <= Date.now() ? fallback : src} loading={index < 4 ? "eager" : "lazy"}
              referrerPolicy="no-referrer" alt={`Customer photo ${index + 1} of ${photos.length}`}
              onError={({ currentTarget }) => {
                if (currentTarget.getAttribute("src") !== fallback) currentTarget.src = fallback;
              }} />
          </a>
        );
      })}
    </HomeRail>
  );
}

createRoot(document.getElementById("gallery")).render(<CustomerGallery />);
