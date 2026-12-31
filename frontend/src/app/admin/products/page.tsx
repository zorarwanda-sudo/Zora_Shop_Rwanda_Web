'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Product, Category } from '@/types';
import Swal from 'sweetalert2';
import { useAuth } from '@/context/AuthContext';
import ActionMenu from '@/components/admin/ActionMenu';
import { AdminPagination, usePagination } from '@/components/admin/AdminPagination';
import { productUrl } from '@/lib/productUrl';

function AdminProductsContent() {
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const isDataEntry = user?.role === 'data_entry';
  const urlSearch = searchParams.get('search');
  const urlCategory = searchParams.get('category');
  const urlStatus = searchParams.get('status');
  const urlAddedBy = searchParams.get('added_by');

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [search, setSearch] = useState(urlSearch || '');
  const [selectedCategory, setSelectedCategory] = useState(urlCategory || 'all');
  const [selectedStatus, setSelectedStatus] = useState<'all' | 'active' | 'draft'>(
    urlStatus === 'draft' || urlStatus === 'active' ? urlStatus : 'all'
  );
  const [addedByFilter, setAddedByFilter] = useState<string>(urlAddedBy || '');

  // Bulk selection state
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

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
    setLoadError('');
    try {
      const pParams = new URLSearchParams({ limit: '500', status: 'all', sort: 'admin_default' });
      if (addedByFilter) pParams.set('addedBy', addedByFilter);
      const [pRes, cRes] = await Promise.all([
        fetch(`/api/products?${pParams.toString()}`, { credentials: 'include', cache: 'no-store' }),
        fetch('/api/categories', { credentials: 'include', cache: 'no-store' }),
      ]);
      const pData = await pRes.json().catch(() => null);
      const cData = await cRes.json().catch(() => null);

      if (!pRes.ok || !pData || pData.status !== 'success') {
        throw new Error(pData?.message || `Failed to load products (${pRes.status}).`);
      }
      setProducts(Array.isArray(pData.products) ? pData.products : []);
      if (cData && Array.isArray(cData.categories)) setCategories(cData.categories);
    } catch (err) {
      console.error('Error fetching products:', err);
      setLoadError(err instanceof Error ? err.message : 'Unable to load products from database.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [addedByFilter]);

  useEffect(() => {
    setAddedByFilter(urlAddedBy || '');
  }, [urlAddedBy]);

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
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.status === 'success') {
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
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.status === 'success') {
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
        formData.append('action', 'product_variant');
        formData.append('label', colorModalProduct.name);
        formData.append('variant', newColorName.trim());
        formData.append('file', newColorFile);
        const upRes = await fetch('/api/upload', { method: 'POST', body: formData });
        const upData = await upRes.json();
        if (!upRes.ok || upData.status !== 'success') {
          throw new Error(upData.message || 'Image upload failed.');
        }
        if (upData.filenames?.[0]) {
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

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.status === 'success') {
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

  const handleMarkOutOfStock = async (prod: Product) => {
    const confirm = await Swal.fire({
      title: 'Mark this product as out of stock?',
      text: prod.name,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#f59e0b',
      confirmButtonText: 'Mark Out of Stock',
    });
    if (!confirm.isConfirmed) return;
    try {
      const res = await fetch(`/api/products/${prod.id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stock: 0, base_stock: 0, status: 'draft' }),
      });
      const data = await res.json();
      if (!res.ok || data.status !== 'success') throw new Error(data.message || 'Failed to update stock.');
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Marked out of stock (moved to Draft)', timer: 1600, showConfirmButton: false });
      loadData();
    } catch (err) {
      Swal.fire('Error', err instanceof Error ? err.message : 'Unable to update stock.', 'error');
    }
  };

  const categoryMap = new Map<number, Category>();
  categories.forEach(c => categoryMap.set(c.id, c));

  const matchedCategories = search.trim()
    ? categories
        .filter(c => {
          const q = search.trim().toLowerCase();
          return (
            c.name.toLowerCase().includes(q) ||
            (c.name_en || '').toLowerCase().includes(q) ||
            (c.name_rw || '').toLowerCase().includes(q)
          );
        })
        .slice(0, 5)
    : [];

  const filteredProducts = products.filter((p) => {
    const q = search.trim().toLowerCase();
    const matchesSearch = !q || [
      p.name,
      p.brand || '',
      p.sku || '',
      p.cat_name || '',
      p.cat_name_en || '',
      p.cat_name_rw || '',
      p.parent_cat_name || '',
      ...(p.tags || []),
    ].join(' ').toLowerCase().includes(q);
    const catIdNum = Number(selectedCategory);
    const prodCat = p.category_id ? categoryMap.get(p.category_id) : undefined;
    const matchesCategory =
      selectedCategory === 'all' ||
      p.category_id?.toString() === selectedCategory ||
      (prodCat?.parent_id != null && prodCat.parent_id === catIdNum);
    const matchesStatus = selectedStatus === 'all' || (p.status ?? 'active') === selectedStatus;
    return matchesSearch && matchesCategory && matchesStatus;
  });

  const addedByCreatorName = addedByFilter
    ? (products.find(p => String(p.created_by) === addedByFilter)?.creator_name || `User #${addedByFilter}`)
    : '';

  const prodPager = usePagination(filteredProducts, 12);

  const toggleSelectAll = (checked: boolean) => {
    setSelectedIds(checked ? filteredProducts.map(p => p.id) : []);
  };

  const toggleSelectOne = (id: number) => {
    setSelectedIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  };

  const handleBulkDelete = async () => {
    if (!selectedIds.length) return;
    const confirm = await Swal.fire({
      title: `Move ${selectedIds.length} product(s) to Trash?`,
      text: 'You can restore deleted products from Trash later.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc3545',
      confirmButtonText: 'Delete Selected',
    });
    if (!confirm.isConfirmed) return;
    let deleted = 0;
    for (const id of selectedIds) {
      try {
        const res = await fetch(`/api/products/${id}`, { method: 'DELETE' });
        if (res.ok) deleted++;
      } catch {
        // continue remaining
      }
    }
    setSelectedIds([]);
    Swal.fire({
      toast: true,
      position: 'top-end',
      icon: 'success',
      title: `Moved ${deleted} product(s) to Trash`,
      timer: 1600,
      showConfirmButton: false,
    });
    loadData();
  };

  return (
    <div>
      {/* HEADER */}
      <div className="d-flex justify-content-end align-items-center mb-2 gap-2">
        <Link href="/admin/products/add" className="btn btn-sm btn-primary">
          <i className="fas fa-plus me-1"></i> Add Product
        </Link>
      </div>

      {loadError && (
        <div className="alert alert-danger border-0 shadow-sm rounded-3 mb-3 d-flex align-items-center justify-content-between gap-2">
          <span><i className="fas fa-exclamation-circle me-2"></i>{loadError}</span>
          <button type="button" className="btn btn-sm btn-outline-danger" onClick={loadData}>Retry</button>
        </div>
      )}

      {!isDataEntry && addedByFilter && (
        <div
          className="alert alert-info border-0 shadow-sm rounded-3 mb-3 py-2 px-3 d-flex align-items-center justify-content-between flex-wrap gap-2"
          style={{ background: 'var(--bg3)', border: '1px solid var(--border)', color: 'var(--text)', fontSize: '0.82rem' }}
        >
          <div>
            <i className="fas fa-user-check text-primary me-2"></i>
            Showing products added by <strong>{addedByCreatorName}</strong>
          </div>
          <Link href="/admin/products" className="btn btn-sm btn-outline-secondary py-0 px-2" style={{ fontSize: '0.74rem' }}>
            <i className="fas fa-times me-1"></i>Clear User Filter
          </Link>
        </div>
      )}

      {isDataEntry && (
        <div
          className="alert alert-info border-0 shadow-sm rounded-3 mb-3 py-2 px-3"
          style={{ background: 'var(--bg3)', border: '1px solid var(--border)', color: 'var(--text)', fontSize: '0.82rem' }}
        >
          <i className="fas fa-user-tag text-primary me-2"></i>Showing only the products <strong>you added</strong>.
        </div>
      )}

      {/* FLOATING 3-COLUMN FILTER BAR (1:1 from PHP screenshot) */}
      <div className="product-filters" role="search">
        <div className="product-filter-search">
          <i className="fas fa-search search-icon" aria-hidden="true"></i>
          <input
            type="search"
            className="product-filter-control"
            placeholder="Search products..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search products"
            autoComplete="off"
          />
        </div>
        <select
          className="form-select product-filter-control product-filter-select"
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
          aria-label="Filter by category"
        >
          <option value="all">All Categories</option>
          {categories.filter(c => !c.parent_id).map((c) => (
            <option key={c.id} value={c.id.toString()}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          className="form-select product-filter-control product-filter-select"
          value={selectedStatus}
          onChange={event => setSelectedStatus(event.target.value as 'all' | 'active' | 'draft')}
          aria-label="Filter products by status"
        >
          <option value="all">All Statuses</option>
          {!isDataEntry && <option value="active">Active</option>}
          {!isDataEntry && <option value="draft">Draft</option>}
        </select>
      </div>

      {/* BULK ACTION BAR */}
      {selectedIds.length > 0 && !isDataEntry && (
        <div className="bulk-action-bar d-flex align-items-center justify-content-between p-2 px-3 mb-3 rounded-3 shadow-sm">
          <div className="d-flex align-items-center gap-2">
            <i className="fas fa-check-square text-primary"></i>
            <span className="fw-bold count-selected">{selectedIds.length} selected</span>
          </div>
          <div className="d-flex gap-2">
            <button type="button" className="btn btn-sm btn-outline-secondary rounded-pill px-3" onClick={() => setSelectedIds([])}>
              Clear
            </button>
            <button type="button" className="btn btn-sm btn-danger rounded-pill px-3" onClick={handleBulkDelete}>
              <i className="fas fa-trash-alt me-1"></i> Delete Selected
            </button>
          </div>
        </div>
      )}

      {/* CATEGORY MATCH BANNER (matching products.php) */}
      {matchedCategories.length > 0 && (
        <div
          className="alert alert-info py-2 px-3 mb-2 rounded-2 d-flex align-items-center justify-content-between flex-wrap gap-1"
          style={{ background: 'var(--bg3)', border: '1px solid var(--border)', color: 'var(--text)', fontSize: '0.8rem' }}
        >
          <div className="d-flex align-items-center flex-wrap gap-1">
            <i className="fas fa-folder-open text-primary me-1"></i>
            <span className="fw-semibold">Match:</span>
            {matchedCategories.map(mc => {
              const parent = mc.parent_id ? categoryMap.get(mc.parent_id) : undefined;
              const title = parent ? `${parent.name} › ${mc.name}` : mc.name;
              return (
                <span key={mc.id} className="badge bg-primary text-white px-2 py-1" style={{ fontSize: '0.73rem' }}>
                  <i className="fas fa-tag me-1"></i>{title}
                </span>
              );
            })}
            <span className="text-muted small" style={{ fontSize: '0.72rem' }}>&bull; Filtered by matched category</span>
          </div>
          <span className="badge rounded-pill bg-light text-dark border py-1 px-2" style={{ fontSize: '0.72rem' }}>
            {filteredProducts.length} product{filteredProducts.length === 1 ? '' : 's'}
          </span>
        </div>
      )}

      {/* PRODUCTS TABLE */}
      <div className="admin-card admin-table-card overflow-hidden">
        <div className="table-responsive">
          <table className="table admin-table align-middle mb-0">
            <thead>
              <tr>
                {!isDataEntry && (
                  <th style={{ width: '40px' }}>
                    <input
                      type="checkbox"
                      className="form-check-input"
                      checked={filteredProducts.length > 0 && selectedIds.length === filteredProducts.length}
                      onChange={e => toggleSelectAll(e.target.checked)}
                      aria-label="Select all products"
                    />
                  </th>
                )}
                <th style={{ width: '50px' }}>No</th>
                <th style={{ width: '68px' }}>Image</th>
                <th>Name</th>
                <th>Category</th>
                <th>Price</th>
                <th>Stock</th>
                <th>Status</th>
                <th style={{ width: '70px' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={isDataEntry ? 8 : 9} className="text-center py-5 text-muted">
                    <div className="spinner-border spinner-border-sm text-primary me-2" role="status"></div>
                    Loading products...
                  </td>
                </tr>
              ) : filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={isDataEntry ? 8 : 9} className="text-center py-5 text-muted">
                    <i className="fas fa-search fa-2x mb-3 d-block opacity-50"></i>
                    <div className="fw-semibold">No products found</div>
                    <div className="small">Try adjusting your search terms or filters</div>
                  </td>
                </tr>
              ) : (
                prodPager.paginatedItems.map((prod, idx) => {
                  const rowNum = prodPager.startIndex + idx + 1;
                  const imgSrc = prod.image
                    ? prod.image.startsWith('http') || prod.image.startsWith('/uploads')
                      ? prod.image
                      : `/uploads/${prod.image}`
                    : '/uploads/default_product.jpg';

                  const varStock = Number(prod.var_stock || 0);
                  const baseStock = prod.base_stock != null ? Number(prod.base_stock) : Math.max(0, prod.stock - varStock);
                  const catDisplay = prod.parent_cat_name
                    ? `${prod.parent_cat_name} › ${prod.cat_name || prod.category_name || 'None'}`
                    : (prod.cat_name || prod.category_name || 'None');

                  return (
                    <tr key={prod.id} className={selectedIds.includes(prod.id) ? 'table-active' : ''}>
                      {!isDataEntry && (
                        <td>
                          <input
                            type="checkbox"
                            className="form-check-input"
                            checked={selectedIds.includes(prod.id)}
                            onChange={() => toggleSelectOne(prod.id)}
                            aria-label={`Select ${prod.name}`}
                          />
                        </td>
                      )}
                      <td className="text-muted fw-bold">{rowNum}</td>
                      <td>
                        <Link href={`/admin/products/${prod.id}/edit`} className="d-inline-block text-decoration-none">
                          <img
                            src={imgSrc}
                            alt={prod.name}
                            className="product-img-preview"
                            style={{
                              width: '50px',
                              height: '50px',
                              borderRadius: '8px',
                              objectFit: 'cover',
                              border: '1px solid var(--border)',
                            }}
                            onError={(e: any) => {
                              e.currentTarget.src = '/uploads/Logo.png';
                            }}
                          />
                        </Link>
                      </td>
                      <td className="fw-bold">
                        <div className="d-flex align-items-center gap-1 flex-wrap">
                          <Link
                            href={`/admin/products/${prod.id}/edit`}
                            className="text-reset text-decoration-none"
                            style={{ maxWidth: '260px' }}
                          >
                            {prod.name}
                          </Link>
                          {prod.status === 'draft' && (
                            <span className="badge bg-warning text-dark ms-1">Draft</span>
                          )}
                        </div>
                        {!isDataEntry && prod.creator_name && (
                          <div className="text-muted fw-normal" style={{ fontSize: '0.72rem', marginTop: '2px' }}>
                            <i className="fas fa-user-edit me-1 opacity-75"></i>
                            {prod.creator_name}
                          </div>
                        )}
                      </td>
                      <td>
                        <span
                          className="badge"
                          style={{
                            background: 'var(--bg3)',
                            color: 'var(--text)',
                            border: '1px solid var(--border)',
                            borderRadius: '6px',
                            padding: '4px 10px',
                            fontWeight: 600,
                            fontSize: '0.72rem',
                          }}
                        >
                          {catDisplay}
                        </span>
                      </td>
                      <td className="text-primary fw-bold text-nowrap">
                        {prod.price.toLocaleString()} RFW
                      </td>
                      <td className="text-nowrap">
                        {prod.stock > 0 ? (
                          <>
                            <span style={{ color: 'var(--text2)', fontSize: '0.82rem', fontWeight: 500 }}>
                              {prod.stock} in stock
                            </span>
                            {varStock > 0 && (
                              <div className="text-muted" style={{ fontSize: '0.7rem', marginTop: '2px' }} title={`Base: ${baseStock} | Variations: ${varStock}`}>
                                Base: <strong>{baseStock}</strong> &bull; Var: <strong>{varStock}</strong>
                              </div>
                            )}
                          </>
                        ) : (
                          <span className="zora-status-pill is-out">Out of Stock (0)</span>
                        )}
                      </td>
                      <td>
                        <span className={`zora-status-pill ${prod.status === 'draft' ? 'is-draft' : 'is-active'}`}>
                          {prod.status === 'draft' ? 'Draft' : 'Active'}
                        </span>
                      </td>
                      <td>
                        {isDataEntry ? (
                          prod.status === 'active' ? (
                            <Link href={productUrl(prod.id)} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-outline-primary">
                              <i className="fas fa-external-link-alt me-1"></i> View
                            </Link>
                          ) : (
                            <span className="badge bg-secondary-subtle text-secondary border" style={{ fontSize: '0.7rem' }}>Added by you</span>
                          )
                        ) : (
                          <ActionMenu
                            items={[
                              {
                                label: 'Edit Product',
                                icon: 'fas fa-edit',
                                iconClass: 'text-primary',
                                href: `/admin/products/${prod.id}/edit`,
                              },
                              {
                                label: 'Quick Edit',
                                icon: 'fas fa-sliders-h',
                                iconClass: 'text-info',
                                onClick: () => openEditModal(prod),
                              },
                              {
                                label: 'Manage Colors',
                                icon: 'fas fa-palette',
                                iconClass: 'text-warning',
                                onClick: () => openColorsModal(prod),
                              },
                              prod.stock > 0
                                ? {
                                    label: 'Mark as Out of Stock',
                                    icon: 'fas fa-ban',
                                    iconClass: 'text-warning',
                                    className: 'text-warning',
                                    onClick: () => handleMarkOutOfStock(prod),
                                  }
                                : {
                                    label: 'Restock Product',
                                    icon: 'fas fa-boxes',
                                    iconClass: 'text-success',
                                    className: 'text-success',
                                    href: `/admin/products/${prod.id}/edit`,
                                  },
                              {
                                label: 'Delete Product',
                                icon: 'fas fa-trash',
                                iconClass: 'text-danger',
                                className: 'text-danger',
                                dividerBefore: true,
                                onClick: () => handleDelete(prod.id, prod.name),
                              },
                            ]}
                          />
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <AdminPagination
          page={prodPager.page}
          pageSize={prodPager.pageSize}
          totalItems={prodPager.totalItems}
          onPageChange={prodPager.setPage}
          onPageSizeChange={prodPager.setPageSize}
        />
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
                      <label className="form-label small fw-semibold">Price (RWF)</label>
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
                            <span className="input-group-text small">RWF</span>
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
