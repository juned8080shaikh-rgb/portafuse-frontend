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
