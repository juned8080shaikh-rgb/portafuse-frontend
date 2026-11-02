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
