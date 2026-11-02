$src = "E:\portafuse\frontend\src"
New-Item -ItemType Directory -Force -Path "$src\pages" | Out-Null
function W($p, $c) { Set-Content -Path "$src\$p" -Value $c -Encoding utf8 }

# ---------- api.js: add payment methods ----------
$apiPath = "$src\api.js"
$apiText = Get-Content $apiPath -Raw
if ($apiText -notmatch "initiatePayment") {
  $add = @'
  // --- PAYMENTS ---
  initiatePayment: (orderId) =>
    request(`/payments/${orderId}/initiate`, { method: "POST" }),

  simulatePayment: (orderId, outcome) =>
    request(`/payments/${orderId}/simulate`, {
      method: "POST",
      body: { outcome },
    }),

  getPayments: (orderId) => request(`/payments/${orderId}`),

  // --- REVIEWS ---
'@
  $apiText = $apiText.Replace("// --- REVIEWS ---", $add.TrimEnd())
  Set-Content -Path $apiPath -Value $apiText -Encoding utf8
}

# ---------- helpers ----------
W "format.js" @'
export function formatPrice(value) {
  return Number(value).toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  });
}
'@

Add-Content -Path "$src\ui.css" -Encoding utf8 -Value @'

.qty-input { width: 70px; padding: 8px; font-size: 15px; }
.review { border-bottom: 1px solid #ddd; padding: 10px 0; text-align: left; }
.radio-row { display: flex; gap: 10px; align-items: flex-start; border: 1px solid #ccc; border-radius: 8px; padding: 10px; margin-bottom: 8px; text-align: left; }
.panel { border: 1px solid #ccc; border-radius: 10px; padding: 16px; margin: 16px 0; text-align: left; }
.qty-btn { padding: 2px 10px; cursor: pointer; }
'@

# ---------- Cart ----------
W "pages\Cart.jsx" @'
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../AuthContext";
import { formatPrice } from "../format";

function Cart() {
  const { user } = useAuth();
  const [cart, setCart] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setCart(await api.getCart());
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    if (user) load();
  }, [user, load]);

  async function run(action) {
    setBusy(true);
    setError(null);
    try {
      await action();
      await load();
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  }

  if (!user) {
    return <div className="page"><p>Please <Link to="/login">login</Link> to see your cart.</p></div>;
  }
  if (!cart) {
    return <p className="status">{error ? `Could not load cart: ${error}` : "Loading cart..."}</p>;
  }

  const items = cart.items || [];

  return (
    <div className="page">
      <h1>Your cart</h1>
      {error && <p className="error">{error}</p>}
      {items.length === 0 ? (
        <p>Your cart is empty. <Link to="/">Browse products</Link></p>
      ) : (
        <>
          <table className="table">
            <thead>
              <tr><th>Product</th><th>Price</th><th>Quantity</th><th>Total</th><th></th></tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.cart_item_id}>
                  <td><Link to={`/products/${item.product_id}`}>{item.name}</Link></td>
                  <td>{formatPrice(item.price)}</td>
                  <td>
                    <button className="qty-btn" disabled={busy || item.quantity <= 1}
                      onClick={() => run(() => api.updateCartItem(item.product_id, item.quantity - 1))}>-</button>
                    {" "}{item.quantity}{" "}
                    <button className="qty-btn" disabled={busy}
                      onClick={() => run(() => api.updateCartItem(item.product_id, item.quantity + 1))}>+</button>
                  </td>
                  <td>{formatPrice(item.line_total)}</td>
                  <td>
                    <button disabled={busy} onClick={() => run(() => api.removeCartItem(item.product_id))}>Remove</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="price big">Total: {formatPrice(cart.cartTotal)}</p>
          <Link to="/checkout" className="btn">Proceed to checkout</Link>
        </>
      )}
    </div>
  );
}

export default Cart;
'@

# ---------- Checkout ----------
W "pages\Checkout.jsx" @'
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../AuthContext";
import { formatPrice } from "../format";

const emptyForm = {
  full_name: "", phone: "", address_line1: "", address_line2: "",
  city: "", state: "", postal_code: "", country: "India", is_default: false,
};

function Checkout() {
  const { user } = useAuth();
  const [cart, setCart] = useState(null);
  const [addresses, setAddresses] = useState([]);
  const [selected, setSelected] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [order, setOrder] = useState(null);
  const [initiated, setInitiated] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    Promise.all([api.getCart(), api.getAddresses()])
      .then(([c, a]) => {
        if (cancelled) return;
        const list = a.addresses || [];
        setCart(c);
        setAddresses(list);
        const def = list.find((x) => x.is_default) || list[0];
        if (def) setSelected(String(def.id));
        else setShowForm(true);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      });
    return () => { cancelled = true; };
  }, [user]);

  function field(name) {
    return {
      value: form[name],
      onChange: (e) => setForm({ ...form, [name]: e.target.value }),
    };
  }

  async function saveAddress(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const body = {
        ...form,
        address_line2: form.address_line2 || undefined,
        fullName: form.full_name,
        addressLine1: form.address_line1,
        addressLine2: form.address_line2 || undefined,
        postalCode: form.postal_code,
        isDefault: form.is_default,
      };
      await api.addAddress(body);
      const data = await api.getAddresses();
      const list = data.addresses || [];
      setAddresses(list);
      const newest = list.reduce((a, b) => (Number(b.id) > Number(a.id) ? b : a), list[0]);
      setSelected(String(newest.id));
      setShowForm(false);
      setForm(emptyForm);
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  }

  async function placeOrder() {
    setBusy(true);
    setError(null);
    try {
      const data = await api.createOrder({ address_id: Number(selected) });
      setOrder(data.order);
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  }

  async function pay(outcome) {
    setBusy(true);
    setError(null);
    try {
      if (!initiated) {
        await api.initiatePayment(order.id);
        setInitiated(true);
      }
      await api.simulatePayment(order.id, outcome);
      setResult(outcome);
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  }

  if (!user) {
    return <div className="page"><p>Please <Link to="/login">login</Link> to checkout.</p></div>;
  }

  if (result) {
    return (
      <div className="page">
        {result === "success" ? (
          <h1 className="success">Payment successful</h1>
        ) : (
          <h1 className="error">Payment failed</h1>
        )}
        <p>Order {order.order_number}</p>
        <Link to={`/orders/${order.id}`}>View order</Link>
        {" | "}
        <Link to="/">Continue shopping</Link>
      </div>
    );
  }

  if (order) {
    return (
      <div className="page">
        <h1>Pay for your order</h1>
        <div className="panel">
          <p>Order {order.order_number}</p>
          <p className="price big">{formatPrice(order.total_amount)}</p>
          <p className="muted">Sandbox payment: no real money is charged.</p>
          {error && <p className="error">{error}</p>}
          <div className="row">
            <button className="btn" disabled={busy} onClick={() => pay("success")}>Pay now (simulate success)</button>
            <button className="btn" disabled={busy} onClick={() => pay("failure")}>Simulate failure</button>
          </div>
        </div>
      </div>
    );
  }

  const items = cart ? cart.items || [] : [];

  return (
    <div className="page">
      <h1>Checkout</h1>
      {error && <p className="error">{error}</p>}
      {!cart ? (
        <p className="status">Loading...</p>
      ) : items.length === 0 ? (
        <p>Your cart is empty. <Link to="/">Browse products</Link></p>
      ) : (
        <>
          <div className="panel">
            <h2>Order summary</h2>
            {items.map((i) => (
              <p key={i.cart_item_id}>{i.name} x {i.quantity} - {formatPrice(i.line_total)}</p>
            ))}
            <p className="price big">Total: {formatPrice(cart.cartTotal)}</p>
          </div>

          <h2>Shipping address</h2>
          {addresses.map((a) => (
            <label className="radio-row" key={a.id}>
              <input type="radio" name="address" value={a.id}
                checked={selected === String(a.id)}
                onChange={() => setSelected(String(a.id))} />
              <span>
                {a.full_name}, {a.phone}<br />
                {a.address_line1}{a.address_line2 ? `, ${a.address_line2}` : ""}<br />
                {a.city}, {a.state} {a.postal_code}, {a.country}
                {a.is_default ? " (default)" : ""}
              </span>
            </label>
          ))}

          {!showForm && (
            <p><button onClick={() => setShowForm(true)}>Add a new address</button></p>
          )}

          {showForm && (
            <form className="form panel" onSubmit={saveAddress}>
              <label>Full name<input {...field("full_name")} required /></label>
              <label>Phone<input {...field("phone")} required /></label>
              <label>Address line 1<input {...field("address_line1")} required /></label>
              <label>Address line 2 (optional)<input {...field("address_line2")} /></label>
              <label>City<input {...field("city")} required /></label>
              <label>State<input {...field("state")} required /></label>
              <label>Postal code<input {...field("postal_code")} required /></label>
              <label>Country<input {...field("country")} required /></label>
              <label>
                <span>
                  <input type="checkbox" checked={form.is_default}
                    onChange={(e) => setForm({ ...form, is_default: e.target.checked })} />
                  {" "}Make this my default address
                </span>
              </label>
              <button type="submit" disabled={busy}>Save address</button>
            </form>
          )}

          <p>
            <button className="btn" disabled={busy || !selected} onClick={placeOrder}>
              {busy ? "Please wait..." : "Place order"}
            </button>
          </p>
        </>
      )}
    </div>
  );
}

export default Checkout;
'@

# ---------- Orders ----------
W "pages\Orders.jsx" @'
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../AuthContext";
import { formatPrice } from "../format";

function Orders() {
  const { user } = useAuth();
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    api.getOrders()
      .then((d) => { if (!cancelled) setOrders(d.orders || []); })
      .catch((err) => { if (!cancelled) setError(err.message); });
    return () => { cancelled = true; };
  }, [user]);

  if (!user) {
    return <div className="page"><p>Please <Link to="/login">login</Link> to see your orders.</p></div>;
  }
  if (error) return <p className="status error">Could not load orders: {error}</p>;
  if (!orders) return <p className="status">Loading orders...</p>;

  return (
    <div className="page">
      <h1>My orders</h1>
      {orders.length === 0 ? (
        <p>No orders yet. <Link to="/">Start shopping</Link></p>
      ) : (
        <table className="table">
          <thead>
            <tr><th>Order</th><th>Date</th><th>Status</th><th>Total</th></tr>
          </thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.id}>
                <td><Link to={`/orders/${o.id}`}>{o.order_number}</Link></td>
                <td>{new Date(o.created_at).toLocaleString()}</td>
                <td><span className={`badge ${o.status}`}>{o.status}</span></td>
                <td>{formatPrice(o.total_amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

export default Orders;
'@

W "pages\OrderDetail.jsx" @'
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../AuthContext";
import { formatPrice } from "../format";

function OrderDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [payments, setPayments] = useState([]);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    Promise.all([
      api.getOrderById(id),
      api.getPayments(id).then((d) => d.payments || []).catch(() => []),
    ])
      .then(([o, p]) => {
        if (cancelled) return;
        setData(o);
        setPayments(p);
      })
      .catch((err) => { if (!cancelled) setError(err.message); });
    return () => { cancelled = true; };
  }, [id, user]);

  if (!user) {
    return <div className="page"><p>Please <Link to="/login">login</Link> to see this order.</p></div>;
  }
  if (error) {
    return (
      <div className="page">
        <p className="error">Could not load order: {error}</p>
        <Link to="/orders">Back to orders</Link>
      </div>
    );
  }
  if (!data) return <p className="status">Loading order...</p>;

  const { order, items } = data;

  return (
    <div className="page">
      <Link to="/orders">&larr; Back to orders</Link>
      <h1>Order {order.order_number}</h1>
      <p>
        <span className={`badge ${order.status}`}>{order.status}</span>{" "}
        <span className="muted">{new Date(order.created_at).toLocaleString()}</span>
      </p>

      <table className="table">
        <thead>
          <tr><th>Product</th><th>Qty</th><th>Price</th><th>Total</th></tr>
        </thead>
        <tbody>
          {items.map((i) => (
            <tr key={i.id}>
              <td><Link to={`/products/${i.product_id}`}>{i.product_name}</Link></td>
              <td>{i.quantity}</td>
              <td>{formatPrice(i.unit_price)}</td>
              <td>{formatPrice(i.total_price)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="panel">
        <p>Subtotal: {formatPrice(order.subtotal)}</p>
        <p>Shipping: {formatPrice(order.shipping_amount)}</p>
        <p>Tax: {formatPrice(order.tax_amount)}</p>
        <p>Discount: {formatPrice(order.discount_amount)}</p>
        <p className="price big">Total: {formatPrice(order.total_amount)}</p>
      </div>

      <h2>Payment</h2>
      {payments.length === 0 ? (
        <p className="muted">No payment recorded for this order.</p>
      ) : (
        payments.map((p) => (
          <p key={p.id}>
            {p.payment_provider} - {p.status} - {formatPrice(p.amount)}
            <br /><span className="muted">{p.payment_reference}</span>
          </p>
        ))
      )}
    </div>
  );
}

export default OrderDetail;
'@

# ---------- ProductDetail (add to cart + reviews) ----------
W "pages\ProductDetail.jsx" @'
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
'@

# ---------- App (routes + header) ----------
W "App.jsx" @'
import { Link, Route, Routes } from "react-router-dom";
import "./App.css";
import { useAuth } from "./AuthContext";
import ProductList from "./pages/ProductList";
import ProductDetail from "./pages/ProductDetail";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Cart from "./pages/Cart";
import Checkout from "./pages/Checkout";
import Orders from "./pages/Orders";
import OrderDetail from "./pages/OrderDetail";

function App() {
  const { user, logout } = useAuth();

  return (
    <>
      <header className="header">
        <Link to="/" className="logo">Portafuse</Link>
        <nav className="nav">
          {user ? (
            <>
              <Link to="/cart">Cart</Link>
              <Link to="/orders">My orders</Link>
              <span>Hi, {user.name}</span>
              <button onClick={logout}>Logout</button>
            </>
          ) : (
            <>
              <Link to="/login">Login</Link>
              <Link to="/register">Register</Link>
            </>
          )}
        </nav>
      </header>

      <Routes>
        <Route path="/" element={<ProductList />} />
        <Route path="/products/:id" element={<ProductDetail />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/cart" element={<Cart />} />
        <Route path="/checkout" element={<Checkout />} />
        <Route path="/orders" element={<Orders />} />
        <Route path="/orders/:id" element={<OrderDetail />} />
        <Route path="*" element={<p className="status">Page not found</p>} />
      </Routes>
    </>
  );
}

export default App;
'@

Write-Host "Done. Shop files written to $src"
