import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import "./Storefront.css";

const CATEGORIES = [
  { name: "All", slug: "" },
  { name: "Laptops", slug: "laptops" },
  { name: "Keyboards", slug: "keyboards" },
  { name: "Mice", slug: "mice" },
  { name: "Headphones", slug: "headphones" },
  { name: "Earphones", slug: "earphones" },
  { name: "Monitors", slug: "monitors" },
  { name: "Storage", slug: "storage" },
  { name: "Cables", slug: "cables" },
  { name: "Chargers", slug: "chargers" },
  { name: "Gaming Accessories", slug: "gaming-accessories" },
  { name: "Webcams", slug: "webcams" },
];

const INITIAL_QUERY = {
  search: "",
  category: "",
  sort: "newest",
  page: 1,
  limit: 12,
};

function formatPrice(value) {
  return Number(value).toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  });
}

function ProductImage({ src, name }) {
  const [failedSrc, setFailedSrc] = useState(null);

  if (!src || failedSrc === src) {
    return (
      <div className="shop-image-placeholder">
        Image unavailable
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name}
      loading="lazy"
      onError={() => setFailedSrc(src)}
    />
  );
}

export default function ProductList() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [retry, setRetry] = useState(0);
  const [query, setQuery] = useState({ ...INITIAL_QUERY });

  const [pagination, setPagination] = useState({
    currentPage: 1,
    pageSize: 12,
    totalProducts: 0,
    totalPages: 0,
  });

  useEffect(() => {
    let cancelled = false;

    async function loadProducts() {
      setLoading(true);
      setError("");

      try {
        const data = await api.getProducts(query);

        if (cancelled) return;

        if (!Array.isArray(data?.products) || !data?.pagination) {
          throw new Error("Invalid product response from the API.");
        }

        const nextPagination = {
          currentPage: Number(data.pagination.currentPage),
          pageSize: Number(data.pagination.pageSize),
          totalProducts: Number(data.pagination.totalProducts),
          totalPages: Number(data.pagination.totalPages),
        };

        const validPagination =
          Number.isInteger(nextPagination.currentPage) &&
          nextPagination.currentPage >= 1 &&
          Number.isInteger(nextPagination.pageSize) &&
          nextPagination.pageSize >= 1 &&
          Number.isInteger(nextPagination.totalProducts) &&
          nextPagination.totalProducts >= 0 &&
          Number.isInteger(nextPagination.totalPages) &&
          nextPagination.totalPages >= 0;

        if (!validPagination) {
          throw new Error("Invalid pagination response from the API.");
        }

        const lastPage = Math.max(1, nextPagination.totalPages);

        // If products were removed, move back to a valid page.
        if (query.page > lastPage) {
          setQuery((previous) => ({
            ...previous,
            page: lastPage,
          }));
          return;
        }

        setProducts(data.products);
        setPagination(nextPagination);
        setLoading(false);
      } catch (err) {
        if (cancelled) return;

        setError(err.message || "Something went wrong.");
        setLoading(false);
      }
    }

    loadProducts();

    // Ignore responses from older requests or an unmounted page.
    return () => {
      cancelled = true;
    };
  }, [query, retry]);

  function changeFilters(changes) {
    setLoading(true);
    setError("");

    setQuery((previous) => ({
      ...previous,
      ...changes,
      page: 1,
    }));
  }

  function submitSearch(event) {
    event.preventDefault();
    changeFilters({ search: search.trim() });
  }

  function changePage(nextPage) {
    if (
      loading ||
      nextPage < 1 ||
      nextPage > pagination.totalPages
    ) {
      return;
    }

    setLoading(true);
    setError("");

    setQuery((previous) => ({
      ...previous,
      page: nextPage,
    }));
  }

  function resetFilters() {
    setSearch("");
    setError("");
    setLoading(true);
    setQuery({ ...INITIAL_QUERY });
  }

  function retryRequest() {
    setError("");
    setLoading(true);
    setRetry((previous) => previous + 1);
  }

  const hasActiveFilters =
    query.search !== "" ||
    query.category !== "" ||
    query.sort !== INITIAL_QUERY.sort ||
    query.limit !== INITIAL_QUERY.limit;

  return (
    <main className="shop">
      <section className="shop-hero" aria-labelledby="shop-title">
        <div>
          <p className="shop-eyebrow">
            THE PORTAFUSE COLLECTION
          </p>

          <h1 id="shop-title">
            Your next upgrade starts here.
          </h1>

          <p className="shop-hero-description">
            Explore laptops and everyday accessories for work,
            play, and everything in between.
          </p>

          <a className="shop-primary" href="#catalogue">
            Explore products →
          </a>
        </div>

        <div className="shop-hero-note">
          <span>WORK. PLAY. CREATE.</span>
          <strong>Make room for better tech.</strong>
          <p>
            Find the right addition to your everyday setup.
          </p>
        </div>
      </section>

      <section
        id="catalogue"
        className="shop-catalogue"
        aria-labelledby="catalogue-title"
      >
        <div className="shop-section-heading">
          <div>
            <p className="shop-eyebrow">
              FIND YOUR NEXT FAVOURITE
            </p>
            <h2 id="catalogue-title">Shop the collection</h2>
          </div>

          {!loading && !error && (
            <p className="shop-count" aria-live="polite">
              Showing {products.length} of{" "}
              {pagination.totalProducts} products
            </p>
          )}
        </div>

        <form
          className="shop-controls"
          onSubmit={submitSearch}
        >
          <label className="shop-search">
            <span>Search products</span>
            <input
              type="search"
              placeholder="Search by name, description, or brand"
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
            />
          </label>

          <button
            className="shop-search-button"
            type="submit"
            disabled={loading}
          >
            Search
          </button>

          <label className="shop-sort">
            <span>Sort by</span>
            <select
              value={query.sort}
              disabled={loading}
              onChange={(event) =>
                changeFilters({ sort: event.target.value })
              }
            >
              <option value="newest">Newest first</option>
              <option value="price_asc">
                Price: low to high
              </option>
              <option value="price_desc">
                Price: high to low
              </option>
              <option value="rating_desc">
                Highest rated
              </option>
            </select>
          </label>

          <label className="shop-sort">
            <span>Per page</span>
            <select
              value={query.limit}
              disabled={loading}
              onChange={(event) =>
                changeFilters({
                  limit: Number(event.target.value),
                })
              }
            >
              <option value={4}>4</option>
              <option value={12}>12</option>
              <option value={24}>24</option>
            </select>
          </label>
        </form>

        <div
          className="shop-categories"
          role="group"
          aria-label="Product categories"
        >
          {CATEGORIES.map(({ name, slug }) => (
            <button
              key={name}
              type="button"
              disabled={loading}
              aria-pressed={query.category === slug}
              onClick={() =>
                changeFilters({ category: slug })
              }
            >
              {name}
            </button>
          ))}
        </div>

        {hasActiveFilters && (
          <div className="row" style={{ marginBottom: 20 }}>
            {query.search && (
              <span className="shop-count">
                Search results for “{query.search}”
              </span>
            )}

            <button
              type="button"
              disabled={loading}
              onClick={resetFilters}
            >
              Reset filters
            </button>
          </div>
        )}

        <div aria-busy={loading}>
          {loading ? (
            <p className="shop-message" role="status">
              Loading products…
            </p>
          ) : error ? (
            <div className="shop-message" role="alert">
              <p>Could not load products: {error}</p>

              <button
                className="shop-primary"
                type="button"
                onClick={retryRequest}
              >
                Try again
              </button>
            </div>
          ) : products.length === 0 ? (
            <div className="shop-message">
              <h3>No products found</h3>
              <p>Try another search or category.</p>

              <button
                className="shop-primary"
                type="button"
                onClick={resetFilters}
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div className="shop-grid">
              {products.map((product) => {
                const price = Number(product.price);
                const originalPrice = Number(
                  product.original_price
                );

                const hasDiscount =
                  Number.isFinite(price) &&
                  Number.isFinite(originalPrice) &&
                  originalPrice > price &&
                  price >= 0;

                const discount = hasDiscount
                  ? Math.round(
                      ((originalPrice - price) /
                        originalPrice) *
                        100
                    )
                  : 0;

                const stockKnown =
                  product.available_stock != null &&
                  Number.isFinite(
                    Number(product.available_stock)
                  );

                const inStock =
                  Number(product.available_stock) > 0;

                const reviewCount =
                  Number(product.review_count) || 0;

                const rating = Number(product.rating);

                return (
                  <Link
                    to={`/products/${product.id}`}
                    className="shop-card"
                    key={product.id}
                  >
                    <div className="shop-image">
                      {discount > 0 && (
                        <span className="shop-discount">
                          {discount}% OFF
                        </span>
                      )}

                      <ProductImage
                        src={product.image_url}
                        name={product.name}
                      />
                    </div>

                    <div className="shop-card-body">
                      <p className="shop-category">
                        {product.category_name ||
                          product.brand}
                      </p>

                      <h3>{product.name}</h3>

                      <p className="shop-rating">
                        {reviewCount > 0 &&
                        Number.isFinite(rating)
                          ? `★ ${rating.toFixed(1)} · ${reviewCount} ${
                              reviewCount === 1
                                ? "review"
                                : "reviews"
                            }`
                          : "No reviews yet"}
                      </p>

                      <div className="shop-prices">
                        <strong>
                          {formatPrice(price)}
                        </strong>

                        {hasDiscount && (
                          <del>
                            {formatPrice(originalPrice)}
                          </del>
                        )}
                      </div>

                      <div className="shop-card-footer">
                        {stockKnown ? (
                          <span
                            className={
                              inStock
                                ? "shop-in-stock"
                                : "shop-out-stock"
                            }
                          >
                            {inStock
                              ? "In stock"
                              : "Out of stock"}
                          </span>
                        ) : (
                          <span>Check availability</span>
                        )}

                        <span className="shop-view">
                          View details →
                        </span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        {!loading &&
          !error &&
          pagination.totalPages > 1 && (
            <nav
              className="shop-pagination"
              aria-label="Product pages"
            >
              <button
                type="button"
                disabled={query.page <= 1}
                onClick={() => changePage(query.page - 1)}
              >
                ← Previous
              </button>

              <span aria-live="polite">
                Page {pagination.currentPage} of{" "}
                {pagination.totalPages}
              </span>

              <button
                type="button"
                disabled={
                  query.page >= pagination.totalPages
                }
                onClick={() => changePage(query.page + 1)}
              >
                Next →
              </button>
            </nav>
          )}
      </section>
    </main>
  );
}