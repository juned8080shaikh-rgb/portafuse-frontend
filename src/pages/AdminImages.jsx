import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../AuthContext";

export default function AdminImages() {
  const { user } = useAuth();

  if (!user) {
    return (
      <main className="page">
        <h1>Product images</h1>
        <p>
          Please <Link to="/login">log in</Link> with your
          administrator account.
        </p>
      </main>
    );
  }

  if (user.role !== "ADMIN") {
    return (
      <main className="page">
        <h1>Admin access required</h1>
        <p>This page is available to administrators.</p>
        <Link to="/">Back to products</Link>
      </main>
    );
  }

  return <ImageUploadForm key={user.id} />;
}

function ImageUploadForm() {
  const [products, setProducts] = useState([]);
  const [productId, setProductId] = useState("");
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [uploadError, setUploadError] = useState("");
  const [success, setSuccess] = useState("");
  const [retry, setRetry] = useState(0);

  const fileInput = useRef(null);
  const uploadLock = useRef(false);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;

    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadProducts() {
      setLoading(true);
      setLoadError("");

      try {
        const allProducts = [];
        let page = 1;
        let totalPages = 1;

        // Load every page so the selector includes the whole active catalogue.
        do {
          const data = await api.getProducts({
            page,
            limit: 50,
            sort: "newest",
          });

          if (cancelled) return;

          if (!Array.isArray(data?.products)) {
            throw new Error("Invalid product response.");
          }

          totalPages = Number(data.pagination?.totalPages);

          if (!Number.isInteger(totalPages) || totalPages < 0) {
            throw new Error("Invalid pagination response.");
          }

          allProducts.push(...data.products);
          page += 1;
        } while (page <= totalPages);

        const uniqueProducts = [
          ...new Map(
            allProducts.map((product) => [
              String(product.id),
              product,
            ])
          ).values(),
        ];

        uniqueProducts.sort((a, b) =>
          a.name.localeCompare(b.name)
        );

        setProducts(uniqueProducts);
      } catch (error) {
        if (!cancelled) {
          setLoadError(error.message || "Could not load products.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadProducts();

    return () => {
      cancelled = true;
    };
  }, [retry]);

  useEffect(() => {
    if (!file) {
      setPreview("");
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    setPreview(objectUrl);

    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [file]);

  const selectedProduct = products.find(
    (product) => String(product.id) === productId
  );

  function clearFile() {
    setFile(null);
    setPreview("");

    if (fileInput.current) {
      fileInput.current.value = "";
    }
  }

  function selectProduct(event) {
    setProductId(event.target.value);
    setUploadError("");
    setSuccess("");
    clearFile();
  }

  function selectFile(event) {
    const nextFile = event.target.files?.[0];

    setSuccess("");
    setUploadError("");
    setFile(null);
    setPreview("");

    if (!nextFile) return;

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(nextFile.type)) {
      setUploadError("Choose a JPG, PNG, or WebP image.");
      event.target.value = "";
      return;
    }

    if (nextFile.size === 0) {
      setUploadError("The selected file is empty.");
      event.target.value = "";
      return;
    }

    setFile(nextFile);
  }

  async function uploadImage(event) {
    event.preventDefault();

    if (uploadLock.current) return;

    setUploadError("");
    setSuccess("");

    if (!selectedProduct || !file) {
      setUploadError("Select a product and an image first.");
      return;
    }

    const targetId = productId;
    const targetName = selectedProduct.name;

    uploadLock.current = true;
    setUploading(true);

    try {
      const data = await api.uploadProductImage(targetId, file);

      if (!mounted.current) return;

      if (!data?.success || !data?.product?.image_url) {
        throw new Error(
          "The server did not confirm an image URL. Check the product before retrying."
        );
      }

      setProducts((previous) =>
        previous.map((product) =>
          String(product.id) === targetId
            ? {
                ...product,
                image_url: data.product.image_url,
              }
            : product
        )
      );

      setSuccess(`Image uploaded for ${targetName}.`);
      clearFile();
    } catch (error) {
      if (!mounted.current) return;

      if (error.status === 401) {
        setUploadError(
          "Your session may have expired. Log out and log in again."
        );
      } else if (error.status === 403) {
        setUploadError(
          "Admin access required. Log in with your administrator account."
        );
      } else {
        setUploadError(error.message || "Image upload failed.");
      }
    } finally {
      uploadLock.current = false;
      if (mounted.current) setUploading(false);
    }
  }

  const imageStyle = {
    display: "block",
    width: "100%",
    maxWidth: 320,
    height: 220,
    objectFit: "contain",
    border: "1px solid #dfe5df",
    borderRadius: 10,
    background: "#fff",
    marginTop: 10,
  };

  return (
    <main className="page">
      <h1>Product images</h1>
      <p>
        Select a product and upload its display image.
        Uploading replaces the image shown for that product.
      </p>

      {loading ? (
        <p className="status" role="status">
          Loading products…
        </p>
      ) : loadError ? (
        <div className="panel" role="alert">
          <p className="error">{loadError}</p>
          <button
            type="button"
            onClick={() => setRetry((value) => value + 1)}
          >
            Try again
          </button>
        </div>
      ) : products.length === 0 ? (
        <p className="panel">No active products found.</p>
      ) : (
        <form
          className="form panel"
          style={{ maxWidth: 680 }}
          onSubmit={uploadImage}
          aria-busy={uploading}
        >
          <label>
            Product
            <select
              value={productId}
              onChange={selectProduct}
              disabled={uploading}
              required
            >
              <option value="">Select a product</option>
              {products.map((product) => (
                <option key={product.id} value={product.id}>
                  #{product.id} — {product.name}
                </option>
              ))}
            </select>
          </label>

          {selectedProduct && (
            <div>
              <p className="muted">
                SKU: {selectedProduct.sku}
              </p>
              <p>Current image</p>

              {selectedProduct.image_url ? (
                <img
                  key={selectedProduct.image_url}
                  src={selectedProduct.image_url}
                  alt={selectedProduct.name}
                  style={imageStyle}
                />
              ) : (
                <p className="muted">No image uploaded yet.</p>
              )}
            </div>
          )}

          <label>
            New image
            <input
              ref={fileInput}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={selectFile}
              disabled={!selectedProduct || uploading}
              required
            />
          </label>

          <p className="muted">
            Choose JPG, PNG, or WebP. The server also checks
            which uploads it accepts.
          </p>

          {preview && (
            <div>
              <p>New image preview</p>
              <img
                src={preview}
                alt="Selected image preview"
                style={imageStyle}
              />
              <p className="muted">
                {file?.name}
              </p>
            </div>
          )}

          {uploadError && (
            <p className="error" role="alert">
              {uploadError}
            </p>
          )}

          {success && (
            <div role="status">
              <p className="success">{success}</p>
              <Link to={`/products/${productId}`}>
                View product →
              </Link>
            </div>
          )}

          <button
            className="btn"
            type="submit"
            disabled={!selectedProduct || !file || uploading}
          >
            {uploading ? "Uploading…" : "Upload image"}
          </button>
        </form>
      )}

      <p className="muted">
        The homepage may take up to 60 seconds to display
        an updated image because product lists are cached.
      </p>
    </main>
  );
}