import { Link, Route, Routes } from "react-router-dom";
import "./App.css";
import { useAuth } from "./AuthContext";
import ProductList from "./pages/ProductList";
import ProductDetail from "./pages/ProductDetail";
import Login from "./pages/Login";
import Register from "./pages/Register";

function App() {
  const { user, logout } = useAuth();

  return (
    <>
      <header className="header">
        <Link to="/" className="logo">Portafuse</Link>
        <nav className="nav">
          {user ? (
            <>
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
        <Route path="*" element={<p className="status">Page not found</p>} />
      </Routes>
    </>
  );
}

export default App;
