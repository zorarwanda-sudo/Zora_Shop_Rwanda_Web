'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Product, Category } from '@/types';
import Swal from 'sweetalert2';

function AdminProductsContent() {
  const searchParams = useSearchParams();
  const urlSearch = searchParams.get('search');
  const urlStatus = searchParams.get('status');

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(urlSearch || '');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState<'all' | 'active' | 'draft'>(
    urlStatus === 'draft' || urlStatus === 'active' ? urlStatus : 'all'
  );

  // Edit Product Modal State
  const [editProduct, setEditProduct] = useState<Product | null>(null);
  const [editName, setEditName] = useState('');
  const [editPrice, setEditPrice] = useState<number>(0);
  const [editStock, setEditStock] = useState<number>(0);
  const [editCategoryId, setEditCategoryId] = useState<number>(1);
  const [editDescription, setEditDescription] = useState('');
  const [editImage, setEditImage] = useState('');
  const [editStatus, setEditStatus] = useState<'active' | 'draft'>('active');
  const [savingEdit, setSavingEdit] = useState(false);

  // Manage Colors Modal State
  const [colorModalProduct, setColorModalProduct] = useState<Product | null>(null);
  const [productColors, setProductColors] = useState<any[]>([]);
  const [loadingColors, setLoadingColors] = useState(false);
  const [newColorName, setNewColorName] = useState('');
  const [newColorPrice, setNewColorPrice] = useState('');
  const [newColorFile, setNewColorFile] = useState<File | null>(null);
  const [newColorPreview, setNewColorPreview] = useState('');
  const [uploadingColor, setUploadingColor] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [pRes, cRes] = await Promise.all([
        fetch('/api/products?limit=150&status=all'),
        fetch('/api/categories'),
      ]);
      const pData = await pRes.json();
      const cData = await cRes.json();

      if (pData.products) setProducts(pData.products);
      if (cData.categories) setCategories(cData.categories);
    } catch (err) {
      console.error('Error fetching products:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (urlSearch !== null) {
      setSearch(urlSearch);
    }
  }, [urlSearch]);

  useEffect(() => {
    if (urlStatus === 'draft' || urlStatus === 'active') {
      setSelectedStatus(urlStatus);
    } else if (!urlStatus) {
      setSelectedStatus('all');
    }
  }, [urlStatus]);

  // Open Edit Modal
  const openEditModal = (p: Product) => {
    setEditProduct(p);
    setEditName(p.name);
    setEditPrice(p.price);
    setEditStock(p.stock);
    setEditCategoryId(p.category_id || (categories[0]?.id ?? 1));
    setEditDescription(p.description || '');
    setEditImage(p.image || 'default_product.jpg');
    setEditStatus(p.status ?? 'active');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editProduct) return;

    setSavingEdit(true);
    try {
      const res = await fetch(`/api/products/${editProduct.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editName,
          price: Number(editPrice),
          stock: Number(editStock),
          category_id: Number(editCategoryId),
          description: editDescription,
          image: editImage,
          status: editStatus,
        }),
      });
      const data = await res.json();
      if (data.status === 'success') {
        Swal.fire({
          icon: 'success',
          title: 'Product Updated',
          timer: 1400,
          showConfirmButton: false,
        });
        setEditProduct(null);
        loadData();
      } else {
        Swal.fire('Error', data.message || 'Failed to update product', 'error');
      }
    } catch {
      Swal.fire('Error', 'An error occurred while updating', 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  // Open Manage Colors Modal
  const openColorsModal = async (p: Product) => {
    setColorModalProduct(p);
    setLoadingColors(true);
    setNewColorName('');
    setNewColorPrice('');
    setNewColorFile(null);
    setNewColorPreview('');
    try {
      const res = await fetch(`/api/products/${p.id}/colors`);
      const data = await res.json();
      if (data.status === 'success') {
        setProductColors(data.colors || []);
      }
    } catch (err) {
      console.error('Error fetching colors:', err);
    } finally {
      setLoadingColors(false);
    }
  };

  const handleAddColor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!colorModalProduct || !newColorName.trim()) return;

    setUploadingColor(true);
    try {
      let imagePath = colorModalProduct.image || 'default_product.jpg';

      if (newColorFile) {
        const formData = new FormData();
        formData.append('file', newColorFile);
        const upRes = await fetch('/api/upload', { method: 'POST', body: formData });
        const upData = await upRes.json();
        if (upData.status === 'success' && upData.filenames?.[0]) {
          imagePath = upData.filenames[0];
        }
      }

      const res = await fetch(`/api/products/${colorModalProduct.id}/colors`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          color_name: newColorName.trim(),
          image_path: imagePath,
          price: newColorPrice ? Number(newColorPrice) : undefined,
        }),
      });

      const data = await res.json();
      if (data.status === 'success') {
        Swal.fire({
          toast: true,
          position: 'top-end',
          icon: 'success',
          title: `Color "${newColorName}" added`,
          timer: 1500,
          showConfirmButton: false,
        });
        setNewColorName('');
        setNewColorPrice('');
        setNewColorFile(null);
        setNewColorPreview('');
        // Refresh colors
        const reloadRes = await fetch(`/api/products/${colorModalProduct.id}/colors`);
        const reloadData = await reloadRes.json();
        if (reloadData.status === 'success') setProductColors(reloadData.colors || []);
      } else {
        Swal.fire('Error', data.message || 'Failed to add color', 'error');
      }
    } catch {
      Swal.fire('Error', 'Failed to upload color variation', 'error');
    } finally {
      setUploadingColor(false);
    }
  };

  const handleDeleteColor = async (imageId: number) => {
    if (!colorModalProduct) return;
    const conf = await Swal.fire({
      title: 'Delete this color?',
      text: 'Remove this color image from the product?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc3545',
      confirmButtonText: 'Yes, Delete',
    });

    if (conf.isConfirmed) {
      try {
        const res = await fetch(`/api/products/${colorModalProduct.id}/colors?imageId=${imageId}`, {
          method: 'DELETE',
        });
        const data = await res.json();
        if (data.status === 'success') {
          setProductColors((prev) => prev.filter((c) => c.id !== imageId));
        }
      } catch {
        Swal.fire('Error', 'Failed to delete color', 'error');
      }
    }
  };

  // Delete product (Soft delete / trash)
  const handleDelete = async (id: number, name: string) => {
    const result = await Swal.fire({
      title: 'Move to Trash?',
      text: `Are you sure you want to remove "${name}" from active products? You can restore it anytime from Trash.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc3545',
      cancelButtonColor: '#6c757d',
      confirmButtonText: 'Yes, move to trash',
    });

    if (result.isConfirmed) {
      try {
        const res = await fetch(`/api/products/${id}`, {
          method: 'DELETE',
        });
        const data = await res.json();
        if (data.status === 'success') {
          Swal.fire({
            icon: 'success',
            title: 'Moved to Trash',
            text: 'Product was soft-deleted successfully.',
            timer: 1500,
            showConfirmButton: false,
          });
          loadData();
        } else {
          Swal.fire('Error', data.message || 'Failed to delete product', 'error');
        }
      } catch (err) {
        Swal.fire('Error', 'An error occurred while deleting', 'error');
      }
    }
  };

  const filteredProducts = products.filter((p) => {
    const matchesSearch = p.name.toLowerCase().includes(search.toLowerCase());
    const matchesCategory =
      selectedCategory === 'all' || p.category_id?.toString() === selectedCategory;
    const matchesStatus = selectedStatus === 'all' || (p.status ?? 'active') === selectedStatus;
    return matchesSearch && matchesCategory && matchesStatus;
  });

  return (
    <div>
      {/* HEADER */}
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-3">
        <div>
          <h2
            className="admin-page-title mb-1 fw-bold"
            style={{ color: 'var(--primary)', fontFamily: 'Playfair Display, serif' }}
          >
            <i className="fas fa-box me-2" style={{ color: 'var(--accent)' }}></i>
            Products Catalog
          </h2>
          <p className="text-muted small mb-0">
            Manage your store items, pricing, inventory stock, and variations
          </p>
        </div>
        <div className="d-flex gap-2">
          <Link
            href="/admin/products/add"
            className="btn btn-primary d-flex align-items-center gap-2 px-3 py-2 fw-semibold shadow-sm"
            style={{ background: 'var(--accent)', borderColor: 'var(--accent)', borderRadius: '8px' }}
          >
            <i className="fas fa-plus"></i>
            <span>Add New Product</span>
          </Link>
        </div>
      </div>

      {/* FILTER CONTROLS */}
      <div className="dashboard-card mb-4 p-3">
        <div className="row g-2 align-items-center">
          <div className="col-12 col-md-4">
            <div className="input-group">
              <span className="input-group-text bg-transparent border-end-0 text-muted">
                <i className="fas fa-search"></i>
              </span>
              <input
                type="text"
                className="form-control border-start-0"
                placeholder="Search products by title..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="col-12 col-md-6">
              <label className="form-label small fw-semibold">Visibility</label>
              <select
                className="form-select"
                value={editStatus}
                onChange={event => setEditStatus(event.target.value as 'active' | 'draft')}
              >
                <option value="active">Published</option>
                <option value="draft">Draft</option>
              </select>
            </div>
          </div>
          <div className="col-12 col-md-3">
            <select
              className="form-select"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
            >
              <option value="all">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id.toString()}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="col-12 col-md-3">
            <select
              className="form-select"
              value={selectedStatus}
              onChange={event => setSelectedStatus(event.target.value as 'all' | 'active' | 'draft')}
              aria-label="Filter products by status"
            >
              <option value="all">All Products</option>
              <option value="active">Published</option>
              <option value="draft">Drafts</option>
            </select>
          </div>
          <div className="col-12 col-md-2 text-end">
            <div className="text-muted small pt-1">
              Showing <strong>{filteredProducts.length}</strong> items
            </div>
          </div>
        </div>
      </div>

      {/* PRODUCTS TABLE */}
      <div className="dashboard-card p-0 overflow-hidden">
        <div className="table-responsive">
          <table className="table table-hover align-middle table-custom mb-0">
            <thead style={{ background: 'var(--bg2)' }}>
              <tr>
                <th style={{ width: '50px' }}>ID</th>
                <th style={{ width: '70px' }}>Image</th>
                <th>Name</th>
                <th>Category</th>
                <th>Status</th>
                <th>Price (RFW)</th>
                <th>Stock</th>
                <th className="text-end" style={{ width: '160px' }}>
                  Action
                </th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="text-center py-5">
                    <div className="spinner-border text-primary" role="status"></div>
                    <div className="text-muted small mt-2">Loading products...</div>
                  </td>
                </tr>
              ) : filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-5 text-muted">
                    <i className="fas fa-box-open fa-3x mb-3 text-muted"></i>
                    <p className="mb-0">No matching products found.</p>
                  </td>
                </tr>
              ) : (
                filteredProducts.map((prod) => {
                  const imgSrc = prod.image
                    ? prod.image.startsWith('http') || prod.image.startsWith('/uploads')
                      ? prod.image
                      : `/uploads/${prod.image}`
                    : '/uploads/default_product.jpg';

                  return (
                    <tr key={prod.id}>
                      <td className="text-muted fw-bold">#{prod.id}</td>
                      <td>
                        <img
                          src={imgSrc}
                          alt={prod.name}
                          className="product-img-preview shadow-sm"
                          style={{
                            width: '48px',
                            height: '48px',
                            borderRadius: '8px',
                            objectFit: 'cover',
                          }}
                          onError={(e: any) => {
                            e.target.src = '/uploads/Logo.png';
                          }}
                        />
                      </td>
                      <td>
                        <div
                          className="fw-bold text-truncate"
                          style={{ maxWidth: '250px', color: 'var(--primary)' }}
                        >
                          {prod.name}
                        </div>
                        {prod.discount_price && (
                          <small className="text-danger fw-semibold">
                            Promo: {prod.discount_price.toLocaleString()} RFW
                          </small>
                        )}
                      </td>
                      <td>
                        <span className="badge bg-light text-dark border">
                          {prod.cat_name || prod.category_name || 'General'}
                        </span>
                      </td>
                      <td>
                        <span className={`badge ${prod.status === 'draft' ? 'bg-warning text-dark' : 'bg-success'}`}>
                          {prod.status === 'draft' ? 'Draft' : 'Published'}
                        </span>
                      </td>
                      <td>
                        <div className="fw-bold" style={{ color: 'var(--accent)' }}>
                          {prod.price.toLocaleString()} RFW
                        </div>
                        {prod.old_price && (
                          <small className="text-muted text-decoration-line-through">
                            {prod.old_price.toLocaleString()} RFW
                          </small>
                        )}
                      </td>
                      <td>
                        {prod.stock <= 5 ? (
                          <span className="badge bg-danger bg-opacity-25 text-danger fw-bold">
                            Low: {prod.stock} left
                          </span>
                        ) : (
                          <span className="badge bg-success bg-opacity-25 text-success">
                            {prod.stock} in stock
                          </span>
                        )}
                      </td>
                      <td className="text-end">
                        <div className="btn-group btn-group-sm">
                          {/* Manage Colors Button (matching PHP product_colors.php) */}
                          <button
                            type="button"
                            onClick={() => openColorsModal(prod)}
                            className="btn btn-warning text-white shadow-sm"
                            title="Manage Colors"
                          >
                            <i className="fas fa-palette"></i>
                          </button>

                          {/* Full Edit Product Page */}
                          <Link
                            href={`/admin/products/${prod.id}/edit`}
                            className="btn btn-primary shadow-sm"
                            title="Full Edit (SEO, Brand, SKU, Categories)"
                          >
                            <i className="fas fa-sliders-h"></i>
                          </Link>

                          {/* Quick Edit Product Modal Button */}
                          <button
                            type="button"
                            onClick={() => openEditModal(prod)}
                            className="btn btn-info text-white shadow-sm"
                            title="Quick Edit Product"
                          >
                            <i className="fas fa-edit"></i>
                          </button>

                          {/* Delete Product */}
                          <button
                            type="button"
                            onClick={() => handleDelete(prod.id, prod.name)}
                            className="btn btn-danger shadow-sm"
                            title="Delete this product"
                          >
                            <i className="fas fa-trash"></i>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* EDIT PRODUCT MODAL */}
      {editProduct && (
        <div
          className="modal d-block"
          style={{ background: 'rgba(0,0,0,0.5)', zIndex: 1050 }}
          onClick={() => setEditProduct(null)}
        >
          <div
            className="modal-dialog modal-lg modal-dialog-centered"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="modal-content border-0 shadow-lg"
              style={{ background: 'var(--card)', color: 'var(--text)', borderRadius: '14px' }}
            >
              <form onSubmit={handleSaveEdit}>
                <div className="modal-header border-0 pb-0 p-4">
                  <h5 className="modal-title fw-bold">Edit Product #{editProduct.id}</h5>
                  <button
                    type="button"
                    className="btn-close"
                    onClick={() => setEditProduct(null)}
                  ></button>
                </div>

                <div className="modal-body p-4">
                  <div className="row g-3">
                    <div className="col-12 col-md-6">
                      <label className="form-label small fw-semibold">Product Name</label>
                      <input
                        type="text"
                        className="form-control"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        required
                      />
                    </div>

                    <div className="col-12 col-md-3">
                      <label className="form-label small fw-semibold">Price (RFW)</label>
                      <input
                        type="number"
                        step="0.01"
                        className="form-control"
                        value={editPrice}
                        onChange={(e) => setEditPrice(Number(e.target.value))}
                        required
                      />
                    </div>

                    <div className="col-12 col-md-3">
                      <label className="form-label small fw-semibold">Stock Qty</label>
                      <input
                        type="number"
                        className="form-control"
                        value={editStock}
                        onChange={(e) => setEditStock(Number(e.target.value))}
                        required
                      />
                    </div>

                    <div className="col-12 col-md-6">
                      <label className="form-label small fw-semibold">Category</label>
                      <select
                        className="form-select"
                        value={editCategoryId}
                        onChange={(e) => setEditCategoryId(Number(e.target.value))}
                        required
                      >
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="col-12 col-md-6">
                      <label className="form-label small fw-semibold">Image Filename / URL</label>
                      <input
                        type="text"
                        className="form-control"
                        value={editImage}
                        onChange={(e) => setEditImage(e.target.value)}
                      />
                    </div>

                    <div className="col-12">
                      <label className="form-label small fw-semibold">Description</label>
                      <textarea
                        className="form-control"
                        rows={3}
                        value={editDescription}
                        onChange={(e) => setEditDescription(e.target.value)}
                      />
                    </div>
                  </div>
                </div>

                <div className="modal-footer border-0 p-4 pt-0">
                  <button
                    type="button"
                    className="btn btn-secondary px-4"
                    onClick={() => setEditProduct(null)}
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    disabled={savingEdit}
                    className="btn btn-primary px-4 fw-bold shadow-sm"
                  >
                    {savingEdit ? 'Saving...' : 'Save changes'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* MANAGE COLORS MODAL (matching product_colors.php) */}
      {colorModalProduct && (
        <div
          className="modal d-block"
          style={{ background: 'rgba(0,0,0,0.5)', zIndex: 1050 }}
          onClick={() => setColorModalProduct(null)}
        >
          <div
            className="modal-dialog modal-xl modal-dialog-centered"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="modal-content border-0 shadow-lg"
              style={{ background: 'var(--card)', color: 'var(--text)', borderRadius: '14px' }}
            >
              <div className="modal-header border-0 pb-0 p-4">
                <h5 className="modal-title fw-bold">
                  <i className="fas fa-palette me-2 text-warning"></i>
                  Manage Colors for: {colorModalProduct.name}
                </h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setColorModalProduct(null)}
                ></button>
              </div>

              <div className="modal-body p-4">
                <div className="row g-4">
                  {/* ADD COLOR FORM (Left col) */}
                  <div className="col-12 col-lg-4">
                    <div className="dashboard-card p-3 h-100" style={{ background: 'var(--bg2)' }}>
                      <h5 className="fw-bold mb-3 small text-uppercase" style={{ color: 'var(--primary)' }}>
                        Add Color Variation
                      </h5>
                      <form onSubmit={handleAddColor}>
                        <div className="mb-3">
                          <label className="form-label small fw-semibold">Color Name *</label>
                          <input
                            type="text"
                            className="form-control"
                            placeholder="e.g. Red, Midnight Blue"
                            value={newColorName}
                            onChange={(e) => setNewColorName(e.target.value)}
                            required
                          />
                        </div>

                        <div className="mb-3">
                          <label className="form-label small fw-semibold">Variation Price (Optional)</label>
                          <div className="input-group">
                            <input
                              type="number"
                              step="0.01"
                              className="form-control"
                              placeholder="Base price"
                              value={newColorPrice}
                              onChange={(e) => setNewColorPrice(e.target.value)}
                            />
                            <span className="input-group-text small">RFW</span>
                          </div>
                        </div>

                        <div className="mb-3">
                          <label className="form-label small fw-semibold">Product Image *</label>
                          <input
                            type="file"
                            accept="image/*"
                            className="form-control"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                setNewColorFile(file);
                                const reader = new FileReader();
                                reader.onload = (re) => {
                                  setNewColorPreview(re.target?.result as string);
                                };
                                reader.readAsDataURL(file);
                              }
                            }}
                            required
                          />
                          {newColorPreview && (
                            <div className="mt-2 text-center">
                              <img
                                src={newColorPreview}
                                alt="Preview"
                                style={{ width: '80px', height: '80px', objectFit: 'cover', borderRadius: '8px' }}
                              />
                            </div>
                          )}
                        </div>

                        <button
                          type="submit"
                          disabled={uploadingColor}
                          className="btn btn-success w-100 fw-bold shadow-sm"
                        >
                          {uploadingColor ? (
                            <>
                              <i className="fas fa-spinner fa-spin me-1"></i> Uploading...
                            </>
                          ) : (
                            'Upload Color Image'
                          )}
                        </button>
                      </form>
                    </div>
                  </div>

                  {/* EXISTING COLORS GRID (Right col) */}
                  <div className="col-12 col-lg-8">
                    <div className="dashboard-card p-3 h-100" style={{ background: 'var(--bg2)' }}>
                      <h5 className="fw-bold mb-3 small text-uppercase" style={{ color: 'var(--primary)' }}>
                        Existing Colors ({productColors.length})
                      </h5>

                      {loadingColors ? (
                        <div className="text-center py-5">
                          <div className="spinner-border text-primary" role="status"></div>
                        </div>
                      ) : productColors.length === 0 ? (
                        <p className="text-muted small py-4 text-center">
                          No additional color images added yet for this product.
                        </p>
                      ) : (
                        <div className="row g-3">
                          {productColors.map((col) => {
                            const cImg = col.image_path
                              ? col.image_path.startsWith('http') || col.image_path.startsWith('/uploads')
                                ? col.image_path
                                : `/uploads/${col.image_path}`
                              : '/uploads/default_product.jpg';

                            return (
                              <div key={col.id} className="col-12 col-sm-6 col-md-4">
                                <div
                                  className="card border-0 shadow-sm position-relative overflow-hidden text-white"
                                  style={{
                                    height: '200px',
                                    borderRadius: '10px',
                                    background: '#111',
                                  }}
                                >
                                  <img
                                    src={cImg}
                                    alt={col.color_name}
                                    style={{
                                      width: '100%',
                                      height: '100%',
                                      objectFit: 'cover',
                                      opacity: 0.85,
                                    }}
                                  />
                                  <div className="position-absolute top-0 start-0 w-100 p-2 text-center">
                                    <span
                                      className="badge fw-bold"
                                      style={{
                                        background: 'rgba(0,0,0,0.7)',
                                        fontSize: '0.85rem',
                                        padding: '4px 8px',
                                      }}
                                    >
                                      {col.color_name}
                                    </span>
                                  </div>
                                  <div className="position-absolute bottom-0 start-0 w-100 p-2">
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteColor(col.id)}
                                      className="btn btn-danger btn-sm w-100 shadow-sm"
                                    >
                                      <i className="fas fa-trash me-1"></i> Delete
                                    </button>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="modal-footer border-0 p-4 pt-0">
                <button
                  type="button"
                  className="btn btn-secondary px-4"
                  onClick={() => setColorModalProduct(null)}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AdminProductsPage() {
  return (
    <Suspense fallback={<div className="p-4 text-center"><div className="spinner-border text-primary" role="status"></div></div>}>
      <AdminProductsContent />
    </Suspense>
  );
}
