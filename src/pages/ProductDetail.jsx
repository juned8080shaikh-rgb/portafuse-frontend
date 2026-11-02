import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../AuthContext";
import { formatPrice } from "../format";

function ProductDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [product, setProduct] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [qty, setQty] = useState(1);
  const [cartMsg, setCartMsg] = useState(null);
  const [cartErr, setCartErr] = useState(null);

  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState("");
  const [comment, setComment] = useState("");
  const [reviewMsg, setReviewMsg] = useState(null);
  const [reviewErr, setReviewErr] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setError(null);

    api.getProductById(id)
      .then((data) => { if (!cancelled) setProduct(data.product); })
      .catch((err) => { if (!cancelled) setError(err.message); })
      .finally(() => { if (!cancelled) setLoading(false); });

    api.getProductReviews(id)
      .then((data) => { if (!cancelled) setReviews(data.reviews || []); })
      .catch(() => { if (!cancelled) setReviews([]); });

    return () => { cancelled = true; };
  }, [id, reloadKey]);

  async function addToCart() {
    if (!user) {
      navigate("/login");
      return;
    }
    setCartMsg(null);
    setCartErr(null);
    try {
      await api.addToCart(Number(product.id), qty);
      setCartMsg("Added to cart.");
    } catch (err) {
      setCartErr(err.message);
    }
  }

  async function submitReview(e) {
    e.preventDefault();
    setReviewMsg(null);
    setReviewErr(null);
    try {
      await api.addReview(id, {
        rating: Number(rating),
        title: title || undefined,
        comment: comment || undefined,
      });
      setTitle("");
      setComment("");
      setRating(5);
      setReviewMsg("Thanks, your review was posted.");
      setReloadKey((k) => k + 1);
    } catch (err) {
      setReviewErr(err.message);
    }
  }

  if (loading) return <p className="status">Loading product...</p>;

  if (error || !product) {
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

          {inStock && (
            <div className="row">
              <input className="qty-input" type="number" min="1" max={product.available_stock}
                value={qty} onChange={(e) => setQty(Math.max(1, Number(e.target.value)))} />
              <button className="btn" onClick={addToCart}>Add to cart</button>
            </div>
          )}
          {cartMsg && <p className="success">{cartMsg} <Link to="/cart">View cart</Link></p>}
          {cartErr && <p className="error">{cartErr}</p>}
        </div>
      </div>

      <h2>Reviews</h2>
      {reviews.length === 0 ? (
        <p className="muted">No reviews yet.</p>
      ) : (
        reviews.map((r) => (
          <div className="review" key={r.id}>
            <strong>{r.reviewer_name}</strong> - {r.rating}/5
            {r.title && <div><strong>{r.title}</strong></div>}
            {r.comment && <div>{r.comment}</div>}
            <div className="muted">{new Date(r.created_at).toLocaleDateString()}</div>
          </div>
        ))
      )}

      <h3>Write a review</h3>
      {!user ? (
        <p><Link to="/login">Login</Link> to write a review. Only verified purchasers can review.</p>
      ) : (
        <form className="form" onSubmit={submitReview}>
          <label>Rating
            <select value={rating} onChange={(e) => setRating(e.target.value)}>
              <option value="5">5 - Excellent</option>
              <option value="4">4 - Good</option>
              <option value="3">3 - Okay</option>
              <option value="2">2 - Poor</option>
              <option value="1">1 - Terrible</option>
            </select>
          </label>
          <label>Title (optional)
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={150} />
          </label>
          <label>Comment (optional)
            <input value={comment} onChange={(e) => setComment(e.target.value)} />
          </label>
          {reviewErr && <p className="error">{reviewErr}</p>}
          {reviewMsg && <p className="success">{reviewMsg}</p>}
          <button type="submit">Post review</button>
        </form>
      )}
    </div>
  );
}

export default ProductDetail;
