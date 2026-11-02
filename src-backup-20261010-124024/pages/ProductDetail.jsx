import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api";

function formatPrice(value) {
  return Number(value).toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  });
}

function ProductDetail() {
  const { id } = useParams();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    api.getProductById(id)
      .then((data) => {
        if (!cancelled) setProduct(data.product);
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
  }, [id]);

  if (loading) return <p className="status">Loading product...</p>;

  if (error) {
    return (
      <div className="page">
        <p className="error">Could not load product: {error}</p>
        <Link to="/">Back to products</Link>
      </div>
    );
  }

  const inStock = product.available_stock > 0;

  return (
    <div className="page">
      <Link to="/">&larr; Back to products</Link>

      <div className="detail">
        <img className="detail-img" src={product.image_url} alt={product.name} />

        <div className="detail-info">
          <h1>{product.name}</h1>
          <p className="brand">{product.brand} / {product.category_name}</p>

          <p className="price big">
            {formatPrice(product.price)}
            <span className="old"> {formatPrice(product.original_price)}</span>
          </p>
          <p className="brand">{Number(product.discount_percentage).toFixed(1)}% off</p>

          <p className="rating">
            Rating {Number(product.rating).toFixed(1)} ({product.review_count} reviews)
          </p>

          <p className={inStock ? "stock in" : "stock out"}>
            {inStock ? `In stock (${product.available_stock} available)` : "Out of stock"}
          </p>

          <p>{product.description}</p>
          <p className="brand">SKU: {product.sku}</p>
        </div>
      </div>
    </div>
  );
}

export default ProductDetail;