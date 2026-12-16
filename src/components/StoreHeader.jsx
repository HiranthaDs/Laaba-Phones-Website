import { useState, useEffect } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { Search, ShoppingBag, Menu, X, ArrowUpRight } from "lucide-react";
import { useCart } from "../context/CartContext";
import { useCatalog } from "../context/CatalogContext";
export function StoreBrand() {
  return (
    <span className="laaba-brand">
      <img
        src="/laaba-mark-144.png"
        alt="Laaba Phones logo"
        width="48"
        height="48"
      />
      <span>
        <strong>
          laaba<span>phones.</span>
        </strong>
        <small>GAMPAHA · SRI LANKA</small>
      </span>
    </span>
  );
}
export default function StoreHeader() {
  const { count } = useCart();
  const { products } = useCatalog();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  useEffect(() => setOpen(false), [location]);
  useEffect(() => {
    if (location.pathname === "/shop")
      setQuery(new URLSearchParams(location.search).get("q") || "");
  }, [location.pathname, location.search]);
  const searchTokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const suggestions =
    searchTokens.length && query.trim().length >= 2
      ? products
          .filter((product) =>
            searchTokens.every((token) => product._searchText?.includes(token)),
          )
          .slice(0, 5)
      : [];
  useEffect(() => {
    const close = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);
  return (
    <>
      <div className="lp-announcement">
        <span>A smarter way to upgrade. Discover pre-owned at Laaba Phones.</span>
        <a href="tel:0779019714">
          Talk to us <ArrowUpRight size={13} />
        </a>
      </div>
      <header className="lp-header">
        <div className="shell lp-header-row">
          <Link to="/" aria-label="Laaba Phones home">
            <StoreBrand />
          </Link>
          <nav
            className={open ? "lp-nav is-open" : "lp-nav"}
            aria-label="Main navigation"
          >
            <NavLink to="/phones?condition=preowned">Pre-owned phones</NavLink>
            <NavLink to="/shop" state={{ fromHeader: true }}>Shop all</NavLink>
            <NavLink to="/why-laaba">Why Laaba Phones</NavLink>
            <Link to="/#reviews">Reviews</Link>
            <NavLink to="/stores/gampaha">Visit us</NavLink>
          </nav>
          <div className="lp-header-actions">
            <Link to="/shop" state={{ fromHeader: true }} aria-label="Search products">
              <Search size={21} />
            </Link>
            <Link to="/cart" aria-label={`Shopping bag, ${count} items`}>
              <ShoppingBag size={21} />
              <span>{count}</span>
            </Link>
            <button
              className="lp-menu-button"
              onClick={() => setOpen(!open)}
              aria-label={open ? "Close menu" : "Open menu"}
              aria-expanded={open}
            >
              {open ? <X /> : <Menu />}
            </button>
          </div>
        </div>
        <form
          className="lp-search shell"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            setSearchFocused(false);
            navigate(
              query.trim()
                ? `/shop?q=${encodeURIComponent(query.trim())}`
                : "/shop",
              { state: { fromHeader: true } },
            );
          }}
        >
          <Search size={17} />
          <input
            type="search"
            aria-label="Search phones and accessories"
            placeholder="Find your next phone. Search model, brand or storage…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => window.setTimeout(() => setSearchFocused(false), 150)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setSearchFocused(false);
            }}
            autoComplete="off"
          />
          <button>
            Search <ArrowUpRight size={16} />
          </button>
          {searchFocused && query.trim().length >= 2 && (
            <div
              className="lp-search-suggestions"
              role="listbox"
              aria-label="Product suggestions"
            >
              {suggestions.length ? (
                suggestions.map((product) => (
                  <Link
                    key={product.Product_ID}
                    role="option"
                    aria-selected="false"
                    to={`/product/${encodeURIComponent(product.Product_ID)}`}
                    onClick={() => setSearchFocused(false)}
                  >
                    <span>
                      {product.Product_Name}
                      <small>
                        {product.Brand} ?{" "}
                        {product.Condition || "Condition to confirm"}
                      </small>
                    </span>
                    <ArrowUpRight size={16} />
                  </Link>
                ))
              ) : (
                <span>
                  No matching products. Press Search to see all results.
                </span>
              )}
              <button type="submit">
                See all results for ?{query.trim()}? <ArrowUpRight size={15} />
              </button>
            </div>
          )}
        </form>
      </header>
    </>
  );
}
