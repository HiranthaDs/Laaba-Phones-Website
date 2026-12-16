import { Navigate, Route, Routes, useLocation, useSearchParams } from 'react-router-dom';
import Layout from './components/Layout';
import About from './pages/About';
import Cart from './pages/Cart';
import Catalog from './pages/Catalog';
import Home from './pages/Home';
import WhyLaaba from './pages/WhyLaaba';
import { BlogArticle, BlogIndex } from './pages/BuyingGuides';
import HappyCustomersGallery from './pages/HappyCustomersGallery';
import NotFound from './pages/NotFound';
import ProductDetail from './pages/ProductDetail';
import Brands from './pages/Brands';
import Admin from './pages/Admin';
import LocalCollection from './pages/LocalCollection';
import { localCollections } from './data/localSeo';

function HomeEntry() {
  const { hash } = useLocation();
  return hash === '#why-laaba' ? <Navigate to="/why-laaba" replace /> : <Home />;
}

function LegacyProductRedirect() {
  const [params] = useSearchParams();
  const id = params.get('id');
  return <Navigate replace to={id ? `/product/${encodeURIComponent(id)}` : '/shop'} />;
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomeEntry />} />
        <Route path="why-laaba" element={<WhyLaaba />} />
        <Route path="blog" element={<BlogIndex />} />
        <Route path="blog/:slug" element={<BlogArticle />} />
        {localCollections.map(collection => <Route key={collection.slug} path={collection.slug} element={<LocalCollection collection={collection} />} />)}
        <Route path="happy-customers" element={<HappyCustomersGallery />} />
        <Route path="customer-gallery.html" element={<Navigate replace to="/happy-customers" />} />
        <Route path="shop" element={<Catalog />} />
        <Route path="phones" element={<Catalog />} />
        <Route path="tablets" element={<Catalog />} />
        <Route path="laptops" element={<Catalog />} />
        <Route path="smart-watches" element={<Catalog />} />
        <Route path="accessories" element={<Catalog />} />
        <Route path="brands" element={<Brands />} />
        <Route path="brands/:brandSlug" element={<Catalog />} />
        <Route path="admin-key.html" element={<Admin />} />
        <Route path="admin-key" element={<Admin />} />
        <Route path="admin" element={<Navigate replace to="/admin-key.html" />} />
        <Route path="admin.html" element={<Navigate replace to="/admin-key.html" />} />
        <Route path="product/:id" element={<ProductDetail />} />
        <Route path="cart" element={<Cart />} />
        <Route path="about" element={<Navigate replace to="/stores/gampaha" />} />
        <Route path="stores/gampaha" element={<About />} />
        <Route path="category.html" element={<Catalog />} />
        <Route path="product-details.html" element={<LegacyProductRedirect />} />
        <Route path="cart.html" element={<Cart />} />
        <Route path="about-us.html" element={<Navigate replace to="/stores/gampaha" />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
