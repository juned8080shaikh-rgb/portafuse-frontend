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
