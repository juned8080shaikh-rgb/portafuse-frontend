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
