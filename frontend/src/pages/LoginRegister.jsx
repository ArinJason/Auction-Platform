import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import API from "../api";
import "./LoginRegister.css";

const LoginRegister = () => {
  const [role, setRole] = useState("buyer");
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const navigate = useNavigate();

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (formData.password.length < 8) {
      setMessage("Use a password with at least 8 characters.");
      return;
    }
    if (formData.password !== formData.confirmPassword) {
      setMessage("Passwords do not match.");
      return;
    }

    try {
      setSubmitting(true);
      setMessage("");
      await API.post("/auth/register", {
        name: formData.name,
        email: formData.email,
        password: formData.password,
        role,
      });

      const loginResponse = await API.post("/auth/login", {
        email: formData.email,
        password: formData.password,
      });
      localStorage.setItem("token", loginResponse.data.token);
      localStorage.setItem("user", JSON.stringify(loginResponse.data.user));
      if (role === "seller") {
        navigate("/seller-dashboard");
      } else {
        navigate("/dashboard");
      }
    } catch (err) {
      setMessage(err.response?.data?.message || "Registration failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="register-page">
      <header className="header">
        <h1 className="logo">AuctionX</h1>
        <nav>
          <ul>
            <li><Link to="/">Home</Link></li>
            <li><Link to="/auctions">Auctions</Link></li>
            <li><Link to="/help">Help</Link></li>
            <li><Link to="/login">Login</Link></li>
          </ul>
        </nav>
        <Link className="auth-header-link" to="/login">Sign in</Link>
      </header>

      <div className="form-container">
        <h2 className="form-title">
          {role === "seller" ? "Seller Registration" : "Buyer Registration"}
        </h2>
        <form onSubmit={handleSubmit}>
          <label htmlFor="register-name">Full Name</label>
          <input id="register-name" type="text" name="name" value={formData.name} onChange={handleChange} maxLength="80" autoComplete="name" required />

          <label htmlFor="register-email">Email</label>
          <input id="register-email" type="email" name="email" value={formData.email} onChange={handleChange} autoComplete="email" required />

          <label htmlFor="register-password">Password</label>
          <input id="register-password" type="password" name="password" value={formData.password} onChange={handleChange} minLength="8" autoComplete="new-password" required />

          <label htmlFor="register-confirm-password">Confirm Password</label>
          <input id="register-confirm-password" type="password" name="confirmPassword" value={formData.confirmPassword} onChange={handleChange} minLength="8" autoComplete="new-password" required />

          <label htmlFor="register-role">I want to</label>
          <select id="register-role" value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="buyer">Buyer</option>
            <option value="seller">Seller</option>
          </select>

          <button type="submit" className="register-btn" disabled={submitting}>{submitting ? "Creating account…" : "Create account"}</button>
          {message && <p className="note" role="alert">{message} {message.includes("Account created") && <Link to="/login">Sign in</Link>}</p>}
        </form>
      </div>
    </div>
  );
};

export default LoginRegister;
