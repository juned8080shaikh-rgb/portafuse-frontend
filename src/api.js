// frontend/src/api.js
// Centralized API Client for Portafuse

const BASE_URL = "/api/v1";

// ==========================================
// 1. TOKEN MANAGEMENT HELPERS
// ==========================================
export const getToken = () => localStorage.getItem("portafuse_token");

export const setToken = (token) => {
  if (token) {
    localStorage.setItem("portafuse_token", token);
  } else {
    localStorage.removeItem("portafuse_token");
  }
};

export const removeToken = () => {
  localStorage.removeItem("portafuse_token");
};

// ==========================================
// 2. CORE HTTP REQUEST WRAPPER
// ==========================================
/**
 * Generic request helper wrapping the native browser fetch().
 * - Automatically prefixes the URL with /api/v1.
 * - Injects the JWT Authorization header if a token exists in localStorage.
 * - Handles JSON serialization and deserialization.
 * - Throws a descriptive Error when HTTP status is not 2xx.
 */
async function request(endpoint, options = {}) {
  const url = `${BASE_URL}${endpoint}`;

  const headers = {
    "Content-Type": "application/json",
    ...options.headers,
  };

  const token = getToken();
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const config = {
    ...options,
    headers,
  };

  // Stringify the body if it is a plain JavaScript object
  if (config.body && typeof config.body === "object" && !(config.body instanceof FormData)) {
    config.body = JSON.stringify(config.body);
  }

  // Remove Content-Type header if body is FormData (let browser set boundary)
  if (config.body instanceof FormData) {
    delete headers["Content-Type"];
  }

  const res = await fetch(url, config);
  const data = await res.json().catch(() => null);

  if (!res.ok) {
    const errorMsg = data?.message || `Request failed with status ${res.status}`;
    const error = new Error(errorMsg);
    error.status = res.status;
    error.data = data;
    throw error;
  }

  return data;
}

// ==========================================
// 3. API SERVICE METHODS
// ==========================================
export const api = {
  // --- PRODUCTS ---
  getProducts: (params = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, val]) => {
      if (val !== undefined && val !== null && val !== "") {
        query.append(key, val);
      }
    });
    const queryString = query.toString() ? `?${query.toString()}` : "";
    return request(`/products${queryString}`);
  },

  getProductById: (id) => request(`/products/${id}`),

    uploadProductImage: (productId, file) => {
    const form = new FormData();
    form.append("image", file);

    return request(`/products/${productId}/image`, {
      method: "POST",
      body: form,
    });
  },

  // --- AUTHENTICATION & USERS ---
  login: async (email, password) => {
    const data = await request("/users/login", {
      method: "POST",
      body: { email, password },
    });
    if (data?.token) {
      setToken(data.token);
    }
    return data;
  },

  register: async (userData) => {
    return request("/users/register", {
      method: "POST",
      body: userData,
    });
  },

  getCurrentUser: () => request("/users/me"),

  logout: () => {
    removeToken();
  },

  // --- CART ---
  getCart: () => request("/cart"),

  addToCart: (productId, quantity = 1) =>
    request("/cart/items", {
      method: "POST",
      body: { product_id: productId, quantity },
    }),

  updateCartItem: (productId, quantity) =>
    request(`/cart/items/${productId}`, {
      method: "PUT",
      body: { quantity },
    }),

  removeCartItem: (productId) =>
    request(`/cart/items/${productId}`, {
      method: "DELETE",
    }),

  // --- ADDRESSES ---
  getAddresses: () => request("/addresses"),

  addAddress: (addressData) =>
    request("/addresses", {
      method: "POST",
      body: addressData,
    }),

  // --- ORDERS ---
  getOrders: () => request("/orders"),

  getOrderById: (orderId) => request(`/orders/${orderId}`),

  createOrder: (orderData) =>
    request("/orders", {
      method: "POST",
      body: orderData,
    }),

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
  getProductReviews: (productId) => request(`/reviews/${productId}`),

  addReview: (productId, reviewData) =>
    request(`/reviews/${productId}`, {
      method: "POST",
      body: reviewData,
    }),

  // reviewId is the review's own id, NOT the product id
  updateReview: (reviewId, reviewData) =>
    request(`/reviews/${reviewId}`, {
      method: "PUT",
      body: reviewData,
    }),

  deleteReview: (reviewId) =>
    request(`/reviews/${reviewId}`, {
      method: "DELETE",
    }),
};

export default api;

