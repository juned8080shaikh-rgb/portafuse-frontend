import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";

function formatPrice(value) {
  return Number(value).toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  });
}

function ProductList() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;

    api.getProducts()
      .then((data) => {
        if (!cancelled) setProducts(data.products);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) return <p className="status">Loading products...</p>;
  if (error) return <p className="status error">Could not load products: {error}</p>;

  return (
    <div className="page">
      <h1>Products</h1>
      <div className="grid">
        {products.map((p) => (
            <Link to={`/products/${p.id}`} className="card" key={p.id}>
            <img src={p.image_url} alt={p.name} />
            <h2>{p.name}</h2>
            <p className="brand">{p.brand} / {p.category_name}</p>
            <p className="price">
              {formatPrice(p.price)}
              <span className="old"> {formatPrice(p.original_price)}</span>
            </p>
            <p className="rating">
              Rating {Number(p.rating).toFixed(1)} ({p.review_count} reviews)
            </p>
          </Link>
        ))}
      </div>
    </div>
  );
}

export default ProductList;