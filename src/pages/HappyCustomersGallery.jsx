import { ArrowUpRight } from "lucide-react";
import CustomerPhotoGrid from "../components/CustomerPhotoGrid";
import { useDocumentMeta } from "../hooks/useDocumentMeta";
import { customerAlbum } from "../lib/customerPost";

export default function HappyCustomersGallery() {
  useDocumentMeta("Happy customers | Laaba Phones", "Browse customer photos from Laaba Phones in Gampaha.");
  return (
    <main className="lp-customers">
      <div className="shell">
        <div className="lp-section-heading">
          <h1>Happy customers</h1>
          <a className="lp-text-link" href={customerAlbum} target="_blank" rel="noreferrer">
            View album on Facebook <ArrowUpRight size={17} />
          </a>
        </div>
        <CustomerPhotoGrid />
      </div>
    </main>
  );
}
