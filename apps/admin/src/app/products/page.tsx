'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ColumnDef } from '@tanstack/react-table';
import { Edit2, FolderPlus, Plus, Trash2, Upload, X } from 'lucide-react';
import type { CategoryDTO, ProductDTO } from '@holstein/shared-types';
import { UNITS } from '@holstein/constants';
import { formatCurrency } from '@holstein/shared-utils';
import { adminApiClient } from '@/lib/api';
import { DataTable } from '@/components/DataTable';

interface ProductFormState {
  sku: string;
  name: string;
  categoryId: string;
  description: string;
  imageUrl: string;
  packSize: number;
  unit: string;
  sellingPrice: number;
  mrp: number;
  gstPercent: number;
  hsnCode: string;
  stockQuantity: number;
  isFeatured: boolean;
  isActive: boolean;
}

const createInitialForm = (defaultCategoryId = ''): ProductFormState => ({
  sku: '',
  name: '',
  categoryId: defaultCategoryId,
  description: '',
  imageUrl: '',
  packSize: 50,
  unit: 'KG',
  sellingPrice: 1500,
  mrp: 1700,
  gstPercent: 0,
  hsnCode: '23099090',
  stockQuantity: 100,
  isFeatured: true,
  isActive: true,
});

export default function AdminProductsPage() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'PRODUCTS' | 'CATEGORIES' | 'MOVEMENTS'>('PRODUCTS');
  const [showProductForm, setShowProductForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductDTO | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProductDTO | null>(null);
  const [adjustTarget, setAdjustTarget] = useState<ProductDTO | null>(null);
  const [adjustDelta, setAdjustDelta] = useState('25');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [form, setForm] = useState<ProductFormState>(() => createInitialForm());

  // Category CRUD state
  const [editingCategory, setEditingCategory] = useState<CategoryDTO | null>(null);
  const [catForm, setCatForm] = useState({
    name: '',
    description: '',
    sortOrder: 0,
  });

  const { data: categories = [] } = useQuery({
    queryKey: ['admin-categories'],
    queryFn: async () => (await adminApiClient.catalog.getCategories()).data,
  });

  const { data: productsRes } = useQuery({
    queryKey: ['admin-products'],
    queryFn: async () => adminApiClient.catalog.getProducts({ includeInactive: true, limit: 100 }),
  });

  const { data: movementsRes } = useQuery({
    queryKey: ['admin-stock-movements'],
    queryFn: async () => adminApiClient.erp.getInventoryMovements({ limit: 30 }),
  });

  const resetProductEditor = () => {
    setEditingProduct(null);
    setShowProductForm(false);
    setForm(createInitialForm(categories[0]?._id || ''));
  };

  const openCreateForm = () => {
    setFeedback(null);
    setActiveTab('PRODUCTS');
    if (showProductForm && !editingProduct) {
      setShowProductForm(false);
      return;
    }
    setEditingProduct(null);
    setForm(createInitialForm(categories[0]?._id || ''));
    setShowProductForm(true);
  };

  const openEditForm = (product: ProductDTO) => {
    setFeedback(null);
    setActiveTab('PRODUCTS');
    setEditingProduct(product);
    setForm({
      sku: product.sku,
      name: product.name,
      categoryId: product.categoryId || categories[0]?._id || '',
      description: product.description || '',
      imageUrl: product.images?.[0] || '',
      packSize: Number(product.packSize) || 50,
      unit: product.unit || 'KG',
      sellingPrice: Number(product.sellingPrice) || 0,
      mrp: Number(product.mrp) || 0,
      gstPercent: Number(product.gstPercent) || 0,
      hsnCode: product.hsnCode || '23099090',
      stockQuantity: Number(product.stockQuantity) || 0,
      isFeatured: Boolean(product.isFeatured),
      isActive: product.isActive !== false,
    });
    setShowProductForm(true);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleProductImageUpload = async (file: File) => {
    setUploadingImage(true);
    setFeedback(null);
    try {
      const res = await adminApiClient.cms.uploadImage(file, 'holstein-products');
      setForm((prev) => ({ ...prev, imageUrl: res.data.secure_url }));
      setFeedback({ type: 'success', text: 'Product image uploaded. Click Save/Update Product to publish.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Image upload failed',
      });
    } finally {
      setUploadingImage(false);
    }
  };

  const saveProduct = useMutation({
    mutationFn: async () => {
      const nextImages = form.imageUrl.trim()
        ? [
            form.imageUrl.trim(),
            ...(editingProduct?.images?.slice(1) || []),
          ]
        : [];

      const payload = {
        sku: form.sku.trim().toUpperCase(),
        name: form.name.trim(),
        categoryId: form.categoryId || categories[0]?._id,
        description: form.description.trim(),
        images: nextImages,
        packSize: Number(form.packSize),
        unit: form.unit,
        sellingPrice: Number(form.sellingPrice),
        mrp: Number(form.mrp),
        gstPercent: Number(form.gstPercent),
        hsnCode: form.hsnCode.trim() || '23099090',
        stockQuantity: Number(form.stockQuantity),
        isFeatured: form.isFeatured,
        isActive: form.isActive,
      };

      if (editingProduct) {
        return adminApiClient.catalog.updateProduct(editingProduct._id, payload);
      }
      return adminApiClient.catalog.createProduct(payload);
    },
    onSuccess: () => {
      const wasEditing = Boolean(editingProduct);
      queryClient.invalidateQueries({ queryKey: ['admin-products'] });
      queryClient.invalidateQueries({ queryKey: ['admin-stock-movements'] });
      resetProductEditor();
      setFeedback({
        type: 'success',
        text: wasEditing ? 'Product updated successfully.' : 'New product created successfully.',
      });
    },
    onError: (err: Error) => {
      setFeedback({ type: 'error', text: err.message || 'Failed to save product' });
    },
  });

  const deleteProduct = useMutation({
    mutationFn: (id: string) => adminApiClient.catalog.deleteProduct(id),
    onSuccess: () => {
      const removedName = deleteTarget?.name || 'Product';
      queryClient.invalidateQueries({ queryKey: ['admin-products'] });
      if (editingProduct && deleteTarget && editingProduct._id === deleteTarget._id) {
        resetProductEditor();
      }
      setDeleteTarget(null);
      setFeedback({ type: 'success', text: `"${removedName}" has been archived and removed from catalog.` });
    },
    onError: (err: Error) => {
      setFeedback({ type: 'error', text: err.message || 'Failed to delete product' });
    },
  });

  const adjustStock = useMutation({
    mutationFn: () =>
      adminApiClient.erp.adjustStock({
        productId: adjustTarget!._id,
        movementType: Number(adjustDelta) > 0 ? 'PURCHASE' : 'ADJUSTMENT_OUT',
        quantityDelta: Number(adjustDelta),
        note: 'Admin stock adjustment',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-products'] });
      queryClient.invalidateQueries({ queryKey: ['admin-stock-movements'] });
      setAdjustTarget(null);
      setFeedback({ type: 'success', text: 'Inventory stock adjusted.' });
    },
    onError: (err: Error) => {
      setFeedback({ type: 'error', text: err.message || 'Failed to adjust stock' });
    },
  });

  const saveCategory = useMutation({
    mutationFn: async () => {
      if (editingCategory) {
        return adminApiClient.catalog.updateCategory(editingCategory._id, {
          name: catForm.name,
          description: catForm.description,
          sortOrder: Number(catForm.sortOrder),
        });
      }
      return adminApiClient.catalog.createCategory({
        name: catForm.name,
        description: catForm.description,
        sortOrder: Number(catForm.sortOrder),
        isActive: true,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-categories'] });
      setEditingCategory(null);
      setCatForm({ name: '', description: '', sortOrder: 0 });
    },
  });

  const deleteCategory = useMutation({
    mutationFn: (id: string) => adminApiClient.catalog.deleteCategory(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-categories'] });
    },
  });

  const columns: ColumnDef<ProductDTO>[] = [
    { accessorKey: 'sku', header: 'SKU' },
    {
      accessorKey: 'name',
      header: 'Product Name',
      cell: ({ row }) => (
        <div className="flex items-center gap-2.5">
          {row.original.images?.[0] ? (
            <img
              src={row.original.images[0]}
              alt={row.original.name}
              className="h-9 w-9 shrink-0 rounded-lg border border-[#E6DEC8] bg-[#FAF8F3] object-contain p-0.5"
            />
          ) : (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E6DEC8] bg-[#FAF8F3] text-[10px] font-bold text-gray-400">
              IMG
            </div>
          )}
          <div className="min-w-0">
            <div className="font-semibold text-gray-900">{row.original.name}</div>
            <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-gray-500">
              <span>
                {row.original.packSize} {row.original.unit}
              </span>
              {row.original.isFeatured && (
                <span className="rounded bg-[#FDF3DB] px-1.5 py-0.5 font-semibold text-[#8F6828]">
                  Featured
                </span>
              )}
              {row.original.isActive === false && (
                <span className="rounded bg-gray-100 px-1.5 py-0.5 font-semibold text-gray-600">
                  Inactive
                </span>
              )}
            </div>
          </div>
        </div>
      ),
    },
    { accessorKey: 'categoryName', header: 'Category' },
    {
      accessorKey: 'sellingPrice',
      header: 'Price / MRP',
      cell: ({ row }) => (
        <div>
          <div className="font-semibold text-gray-900">{formatCurrency(row.original.sellingPrice)}</div>
          {row.original.mrp > row.original.sellingPrice && (
            <div className="text-[10px] text-gray-400 line-through">{formatCurrency(row.original.mrp)}</div>
          )}
        </div>
      ),
    },
    {
      accessorKey: 'stockQuantity',
      header: 'Stock (Avail / Resv)',
      cell: ({ row }) => `${row.original.stockQuantity} / ${row.original.reservedQuantity}`,
    },
    {
      id: 'actions',
      header: 'Actions',
      cell: ({ row }) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => openEditForm(row.original)}
            className="inline-flex items-center gap-1 rounded-lg bg-[#FDF3DB] px-2.5 py-1 text-[11px] font-semibold text-[#8F6828] hover:bg-[#F7E5B7]"
          >
            <Edit2 className="h-3 w-3" /> Edit
          </button>
          <button
            type="button"
            onClick={() => {
              setAdjustTarget(row.original);
              setDeleteTarget(null);
            }}
            className="rounded-lg border border-[#E6DEC8] bg-white px-2.5 py-1 text-[11px] font-semibold text-gray-700 hover:bg-[#FAF8F3]"
          >
            Adjust Stock
          </button>
          <button
            type="button"
            onClick={() => {
              setDeleteTarget(row.original);
              setAdjustTarget(null);
            }}
            className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-100"
          >
            <Trash2 className="h-3 w-3" /> Delete
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Products, Categories &amp; Inventory</h1>
          <p className="text-xs text-gray-600">
            Create, update, archive/delete catalog SKUs, manage dynamic categories (CRUD), and track stock movements.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setActiveTab('CATEGORIES');
              setEditingCategory(null);
              setCatForm({ name: '', description: '', sortOrder: categories.length + 1 });
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#A57C36] bg-white px-4 py-2 text-xs font-bold text-[#A57C36]"
          >
            <FolderPlus className="h-4 w-4" /> Manage Categories
          </button>
          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#A57C36] px-4 py-2 text-xs font-bold text-white"
          >
            <Plus className="h-4 w-4" /> Add Product
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between rounded-xl px-4 py-3 text-xs font-medium ${
            feedback.type === 'success'
              ? 'border border-green-200 bg-green-50 text-green-800'
              : 'border border-red-200 bg-red-50 text-red-700'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="ml-4 opacity-70 hover:opacity-100">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Section Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'PRODUCTS', label: `Products (${productsRes?.data?.length ?? 0})` },
          { id: 'CATEGORIES', label: `Categories (${categories.length})` },
          { id: 'MOVEMENTS', label: 'Stock Movements Ledger' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id as typeof activeTab)}
            className={`rounded-full px-4 py-1.5 text-xs font-bold ${
              activeTab === t.id
                ? 'bg-[#A57C36] text-white'
                : 'border border-[#E6DEC8] bg-white text-gray-700'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {activeTab === 'PRODUCTS' && (
        <>
          {showProductForm && (
            <div className="rounded-2xl border border-[#A57C36]/40 bg-white p-5 text-xs shadow-sm">
              <div className="mb-4 flex items-center justify-between border-b border-[#EFE9D8] pb-3">
                <div>
                  <h2 className="text-base font-bold text-gray-900">
                    {editingProduct ? `Edit Product: ${editingProduct.name}` : 'Create New Product'}
                  </h2>
                  <p className="text-[11px] text-gray-500">
                    {editingProduct
                      ? `Updating SKU ${editingProduct.sku}. Changes sync immediately to Website & Mobile.`
                      : 'Fill in product pricing, packaging, GST/HSN, and image details.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={resetProductEditor}
                  className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 font-semibold text-gray-600 hover:bg-gray-50"
                >
                  <X className="h-3.5 w-3.5" /> Close
                </button>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className="mb-1 block font-semibold text-gray-600">SKU Code</label>
                  <input
                    placeholder="e.g. HN-PRIME-50"
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value })}
                    className="w-full rounded-xl border px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-gray-600">Product Name</label>
                  <input
                    placeholder="e.g. Xtra Milk 8000"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full rounded-xl border px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-gray-600">Category</label>
                  <select
                    value={form.categoryId || categories[0]?._id || ''}
                    onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                    className="w-full rounded-xl border px-3 py-2"
                  >
                    {categories.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-gray-600">Pack Size</label>
                  <input
                    type="number"
                    value={form.packSize}
                    onChange={(e) => setForm({ ...form, packSize: Number(e.target.value) })}
                    className="w-full rounded-xl border px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-gray-600">Unit</label>
                  <select
                    value={form.unit}
                    onChange={(e) => setForm({ ...form, unit: e.target.value })}
                    className="w-full rounded-xl border px-3 py-2"
                  >
                    {UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-gray-600">Selling Price (₹)</label>
                  <input
                    type="number"
                    value={form.sellingPrice}
                    onChange={(e) => setForm({ ...form, sellingPrice: Number(e.target.value) })}
                    className="w-full rounded-xl border px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-gray-600">MRP (₹)</label>
                  <input
                    type="number"
                    value={form.mrp}
                    onChange={(e) => setForm({ ...form, mrp: Number(e.target.value) })}
                    className="w-full rounded-xl border px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-gray-600">GST % / HSN Code</label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={0}
                      max={28}
                      value={form.gstPercent}
                      onChange={(e) => setForm({ ...form, gstPercent: Number(e.target.value) })}
                      className="w-20 rounded-xl border px-3 py-2"
                      placeholder="GST %"
                    />
                    <input
                      value={form.hsnCode}
                      onChange={(e) => setForm({ ...form, hsnCode: e.target.value })}
                      className="flex-1 rounded-xl border px-3 py-2"
                      placeholder="HSN Code"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-gray-600">
                    {editingProduct ? 'Stock Quantity (Packs)' : 'Opening Stock (Packs)'}
                  </label>
                  <input
                    type="number"
                    value={form.stockQuantity}
                    onChange={(e) => setForm({ ...form, stockQuantity: Number(e.target.value) })}
                    className="w-full rounded-xl border px-3 py-2"
                  />
                </div>
                <div className="sm:col-span-2 lg:col-span-3">
                  <label className="mb-1 block font-semibold text-gray-600">
                    Product Image (Paste URL or Upload File)
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      placeholder="https://..."
                      value={form.imageUrl}
                      onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                      className="min-w-[220px] flex-1 rounded-xl border px-3 py-2"
                    />
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#A57C36] bg-[#FAF8F3] px-3.5 py-2 font-semibold text-[#A57C36] hover:bg-[#FDF3DB]">
                      <Upload className="h-3.5 w-3.5" />
                      {uploadingImage ? 'Uploading...' : 'Upload Image'}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        disabled={uploadingImage}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleProductImageUpload(file);
                          e.target.value = '';
                        }}
                      />
                    </label>
                    {form.imageUrl && (
                      <img
                        src={form.imageUrl}
                        alt="Preview"
                        className="h-10 w-10 rounded-lg border border-[#E6DEC8] object-contain p-0.5"
                      />
                    )}
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-semibold text-gray-600">
                    Description <span className="font-normal text-gray-400">(min 10 characters)</span>
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Product description (min 10 chars)"
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    className="w-full rounded-xl border px-3 py-2"
                  />
                </div>
                <div className="flex flex-col justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-4 pt-1">
                    <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-gray-700">
                      <input
                        type="checkbox"
                        checked={form.isFeatured}
                        onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })}
                        className="rounded border-gray-300"
                      />
                      Featured Product
                    </label>
                    <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-gray-700">
                      <input
                        type="checkbox"
                        checked={form.isActive}
                        onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                        className="rounded border-gray-300"
                      />
                      Active on Storefront
                    </label>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => saveProduct.mutate()}
                      disabled={saveProduct.isPending || uploadingImage}
                      className="flex-1 rounded-xl bg-[#1E5B32] px-4 py-2.5 font-bold text-white disabled:opacity-50"
                    >
                      {saveProduct.isPending
                        ? 'Saving...'
                        : editingProduct
                          ? 'Update Product'
                          : 'Save Product'}
                    </button>
                    {editingProduct && (
                      <button
                        type="button"
                        onClick={resetProductEditor}
                        className="rounded-xl border border-gray-200 px-4 py-2.5 font-semibold text-gray-600 hover:bg-gray-50"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {deleteTarget && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-red-900">
              <div>
                <div className="font-bold">
                  Delete product &ldquo;{deleteTarget.name}&rdquo; ({deleteTarget.sku})?
                </div>
                <div className="text-[11px] text-red-700">
                  This archives the product and removes it from the storefront and mobile catalog.
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={deleteProduct.isPending}
                  onClick={() => deleteProduct.mutate(deleteTarget._id)}
                  className="rounded-xl bg-red-700 px-4 py-2 font-bold text-white hover:bg-red-800 disabled:opacity-50"
                >
                  {deleteProduct.isPending ? 'Deleting...' : 'Confirm Delete'}
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  className="rounded-xl border border-red-200 bg-white px-4 py-2 font-semibold text-gray-700"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {adjustTarget && (
            <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#A57C36] bg-white p-4 text-xs">
              <span>
                Adjusting <strong>{adjustTarget.name}</strong> (Current: {adjustTarget.stockQuantity}):
              </span>
              <input
                type="number"
                value={adjustDelta}
                onChange={(e) => setAdjustDelta(e.target.value)}
                className="w-28 rounded-xl border px-3 py-1.5"
              />
              <button
                type="button"
                onClick={() => adjustStock.mutate()}
                disabled={adjustStock.isPending}
                className="rounded-xl bg-[#1E5B32] px-4 py-1.5 font-bold text-white"
              >
                Apply Movement
              </button>
              <button type="button" onClick={() => setAdjustTarget(null)} className="text-gray-500">
                Cancel
              </button>
            </div>
          )}

          <DataTable columns={columns} data={productsRes?.data || []} />
        </>
      )}

      {activeTab === 'CATEGORIES' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="h-fit rounded-2xl border border-[#E6DEC8] bg-white p-5 text-xs">
            <h2 className="mb-4 text-base font-bold text-gray-900">
              {editingCategory ? `Edit Category: ${editingCategory.name}` : 'Create New Category'}
            </h2>
            <div className="space-y-3">
              <div>
                <label className="mb-1 block font-semibold text-gray-600">Category Name</label>
                <input
                  placeholder="e.g. Mineral Supplements"
                  value={catForm.name}
                  onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
                  className="w-full rounded-xl border px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-gray-600">Description</label>
                <textarea
                  rows={3}
                  placeholder="Short description of this feed category"
                  value={catForm.description}
                  onChange={(e) => setCatForm({ ...catForm, description: e.target.value })}
                  className="w-full rounded-xl border px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-gray-600">Sort Order</label>
                <input
                  type="number"
                  value={catForm.sortOrder}
                  onChange={(e) => setCatForm({ ...catForm, sortOrder: Number(e.target.value) })}
                  className="w-full rounded-xl border px-3 py-2"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={!catForm.name.trim() || saveCategory.isPending}
                  onClick={() => saveCategory.mutate()}
                  className="flex-1 rounded-xl bg-[#1E5B32] py-2.5 font-bold text-white disabled:opacity-50"
                >
                  {saveCategory.isPending
                    ? 'Saving...'
                    : editingCategory
                      ? 'Update Category'
                      : 'Create Category'}
                </button>
                {editingCategory && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCategory(null);
                      setCatForm({ name: '', description: '', sortOrder: 0 });
                    }}
                    className="rounded-xl border px-4 py-2.5 font-semibold text-gray-600"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 lg:col-span-2">
            <h2 className="mb-4 text-base font-bold text-gray-900">
              Active Product Categories ({categories.length})
            </h2>
            <div className="divide-y divide-[#EFE9D8]">
              {categories.map((cat) => (
                <div key={cat._id} className="flex flex-wrap items-center justify-between gap-4 py-3 text-xs">
                  <div>
                    <div className="font-bold text-gray-900">{cat.name}</div>
                    <div className="text-gray-500">
                      Slug: <code>{cat.slug}</code> • Order: {cat.sortOrder}
                    </div>
                    {cat.description && <p className="mt-1 text-gray-600">{cat.description}</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCategory(cat);
                        setCatForm({
                          name: cat.name,
                          description: cat.description || '',
                          sortOrder: cat.sortOrder,
                        });
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#FDF3DB] px-3 py-1.5 font-semibold text-[#A57C36]"
                    >
                      <Edit2 className="h-3.5 w-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteCategory.mutate(cat._id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-3 py-1.5 font-semibold text-red-700 hover:bg-red-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'MOVEMENTS' && (
        <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5">
          <h2 className="mb-3 text-base font-bold">Recent Stock Movements Ledger</h2>
          <div className="space-y-2 text-xs">
            {(movementsRes?.data || []).map((m) => (
              <div key={m._id} className="flex items-center justify-between border-b border-[#EFE9D8] py-2">
                <span>
                  <strong>{m.productName || m.sku}</strong> — {m.movementType}
                </span>
                <span className={m.quantityDelta > 0 ? 'font-bold text-green-700' : 'font-bold text-red-700'}>
                  {m.quantityDelta > 0 ? `+${m.quantityDelta}` : m.quantityDelta} ({m.previousStock} →{' '}
                  {m.newStock})
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
