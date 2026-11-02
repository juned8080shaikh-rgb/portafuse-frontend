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
