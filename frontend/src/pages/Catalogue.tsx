import React, { useState, useMemo, useCallback, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { useAppStore } from "../store";
import {
  PageHeader,
  Card,
  StatusBadge,
  Btn,
  Modal,
  Field,
  SField,
  Pagination,
} from "../components/ui";
import { Plus, Search, Image as ImageIcon, Check, ArrowLeft, Edit2, Trash2, AlertCircle, Download } from "lucide-react";
import { CatalogueEntry } from "../types";
import { ConfirmModal } from "../components/ui";
import { cn } from "../lib/utils";
import * as XLSX from 'xlsx';
import { todayStr } from "../utils";

export const Catalogue = () => {
  const { 
    catalogue, 
    cataloguePagination,
    fetchResource,
    addCatalogue, 
    updateCatalogue, 
    deleteCatalogue, 
    inventory, 
    role, 
    uploadImage,
    loading,
    actionLoading
  } = useAppStore();

  useEffect(() => {
    fetchResource('catalogue', 1);
  }, [fetchResource]);

  const [search, setSearch] = useState("");
  const [modal, setModal] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [selectedEntry, setSelectedEntry] = useState<CatalogueEntry | null>(null);
  const [deletingSku, setDeletingSku] = useState<string | null>(null);
  const [newEntry, setNewEntry] = useState<Partial<CatalogueEntry>>({
    sku: "",
    name: "",
    brand: "",
    description: "",
    category: "",
    uom: "",
    location: "",
    minStock: 0,
    imageUrl: "",
    status: "Draft",
  });

  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const exportToExcel = () => {
    const worksheet = XLSX.utils.json_to_sheet(catalogue);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Catalogue");
    XLSX.writeFile(workbook, `Catalogue_${todayStr()}.xlsx`);
  };

  const validateForm = (data: any) => {
    const newErrors: Record<string, string> = {};
    if (!data.sku) newErrors.sku = "SKU is required";
    if (!data.name) newErrors.name = "Item name is required";
    if (!data.brand) newErrors.brand = "Brand is required";
    if (!data.category) newErrors.category = "Category is required";
    if (!data.uom) newErrors.uom = "UOM is required";
    if (!data.location) newErrors.location = "Location is required";
    if (data.minStock < 0) newErrors.minStock = "Cannot be negative";
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handlePageChange = useCallback((page: number) => {
    fetchResource('catalogue', page);
  }, [fetchResource]);

  const filtered = catalogue.filter((c) => {
    return (
      c.name?.toLowerCase().includes(search.toLowerCase()) ||
      c.sku.toLowerCase().includes(search.toLowerCase()) ||
      c.brand.toLowerCase().includes(search.toLowerCase())
    );
  });

  const handleSelectItem = (sku: string) => {
    const item = inventory.find(i => i.sku === sku);
    if (item) {
      setNewEntry({
        ...newEntry,
        sku: item.sku,
        name: item.name,
        category: item.category,
        uom: item.unit,
      });
    }
  };

  const handleCreate = async () => {
    if (!validateForm(newEntry)) {
      return;
    }

    const entry: CatalogueEntry = {
      sku: newEntry.sku!,
      name: newEntry.name!,
      brand: newEntry.brand!,
      description: newEntry.description!,
      category: newEntry.category!,
      uom: newEntry.uom!,
      location: newEntry.location!,
      minStock: Number(newEntry.minStock),
      imageUrl: newEntry.imageUrl || "",
      status: isEditing ? (newEntry.status as any) : "Draft",
    };
    try {
      if (isEditing) {
        await updateCatalogue(entry.sku, entry);
        if (selectedEntry && selectedEntry.sku === entry.sku) {
          setSelectedEntry(entry);
        }
      } else {
        await addCatalogue(entry);
      }
      setModal(false);
      setIsEditing(false);
      setErrors({});
      setNewEntry({
        sku: "",
        name: "",
        brand: "",
        description: "",
        category: "",
        uom: "",
        location: "",
        minStock: 0,
        imageUrl: "",
        status: "Draft",
      });
    } catch (error: any) {
      alert(`Failed to save catalogue entry: ${error.message}`);
    }
  };

  const handleApprove = async (sku: string) => {
    await updateCatalogue(sku, { status: "Approved" });
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      try {
        const { url } = await uploadImage(file);
        setNewEntry(prev => ({ ...prev, imageUrl: url }));
      } catch (error: any) {
        alert(`Failed to upload image: ${error.message}`);
      }
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingSku) return;
    try {
      await deleteCatalogue(deletingSku);
      setDeletingSku(null);
    } catch (error: any) {
      console.error("Failed to delete catalogue entry:", error);
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-6">
        <PageHeader
          title="Product Catalogue"
          sub="Detailed product specifications and images"
          actions={
            <div className="flex gap-2">
              <Btn
                label="Export"
                icon={Download}
                outline
                onClick={exportToExcel}
              />
              {["Super Admin", "Director"].includes(role || "") && (
                <Btn label="Add Entry" icon={Plus} onClick={() => {
                  setIsEditing(false);
                  setNewEntry({
                    sku: "",
                    name: "",
                    brand: "",
                    description: "",
                    category: "",
                    uom: "",
                    location: "",
                    minStock: 0,
                    imageUrl: "",
                    status: "Draft",
                  });
                  setModal(true);
                }} />
              )}
            </div>
          }
        />

        <div className="relative max-w-md mb-6">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search catalogue..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 border border-[#E8ECF0] rounded-lg text-[13px] focus:outline-none focus:border-[#F97316]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-6">
          {filtered.map((cat) => {
            const inv = inventory.find((i) => i.sku === cat.sku);

            return (
              <div 
                key={cat.sku} 
                className="group cursor-pointer flex flex-col bg-white border border-[#E8ECF0] rounded-2xl overflow-hidden hover:shadow-[0_8px_30px_rgb(0,0,0,0.04)] transition-all duration-500" 
                onClick={() => setSelectedEntry(cat)}
              >
                {/* Image Container */}
                <div 
                  className="aspect-[4/3] bg-[#F9FAFB] relative overflow-hidden flex items-center justify-center"
                  onClick={(e) => {
                    if (cat.imageUrl) {
                      e.stopPropagation();
                      setPreviewImage(cat.imageUrl);
                    }
                  }}
                >
                  {cat.imageUrl ? (
                    <img
                      src={cat.imageUrl}
                      alt={cat.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-2 opacity-20">
                      <ImageIcon className="w-8 h-8 text-[#1A1A2E]" />
                    </div>
                  )}
                  
                  {/* Status Overlay */}
                  <div className="absolute top-3 right-3">
                    <StatusBadge status={cat.status} />
                  </div>

                  {/* Quick View Icon */}
                  <div className="absolute inset-0 bg-[#1A1A2E]/0 group-hover:bg-[#1A1A2E]/5 transition-all duration-500 flex items-center justify-center">
                    <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transform translate-y-2 group-hover:translate-y-0 transition-all duration-500 shadow-sm">
                      <Search className="w-4 h-4 text-[#1A1A2E]" />
                    </div>
                  </div>
                </div>

                {/* Content */}
                <div className="p-5 flex-1 flex flex-col">
                  <div className="mb-3">
                    <div className="flex items-center gap-2 mb-1.5">
                      <span className="text-[10px] font-bold text-[#F97316] uppercase tracking-widest">
                        {cat.category}
                      </span>
                      <span className="w-1 h-1 rounded-full bg-gray-200"></span>
                      <span className="text-[10px] font-medium text-gray-400 uppercase tracking-wider">
                        {cat.sku}
                      </span>
                    </div>
                    <h3 className="text-[15px] font-bold text-[#1A1A2E] leading-snug group-hover:text-[#F97316] transition-colors line-clamp-1">
                      {cat.name}
                    </h3>
                  </div>

                  <p className="text-[12px] text-gray-500 mb-5 flex-1 line-clamp-2 font-normal leading-relaxed">
                    {cat.description || "Standard inventory item maintained with precise specifications."}
                  </p>

                  {/* Stats Footer */}
                  <div className="pt-4 border-t border-gray-50 flex items-center justify-between">
                    <div>
                      <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest mb-0.5">Live Stock</p>
                      <p className={`text-[13px] font-bold ${inv && inv.liveStock <= cat.minStock ? "text-red-500" : "text-emerald-600"}`}>
                        {inv ? inv.liveStock : 0} <span className="text-[10px] text-gray-400 font-medium ml-0.5">{cat.uom}</span>
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest mb-0.5">Brand</p>
                      <p className="text-[12px] font-bold text-[#1A1A2E] truncate max-w-[90px]">{cat.brand}</p>
                    </div>
                  </div>

                  {/* Admin Actions (Hidden by default, shown on hover) */}
                  {role === "Super Admin" && (
                    <div className="flex gap-2 mt-4 pt-4 border-t border-gray-50 opacity-0 group-hover:opacity-100 transition-all duration-300 translate-y-1 group-hover:translate-y-0" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => {
                          setNewEntry(cat);
                          setIsEditing(true);
                          setModal(true);
                        }}
                        className="flex-1 h-8 rounded-lg border border-gray-100 text-[10px] font-bold text-gray-600 hover:bg-gray-50 hover:text-[#1A1A2E] transition-all uppercase tracking-wider"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => setDeletingSku(cat.sku)}
                        className="flex-1 h-8 rounded-lg border border-red-50 text-[10px] font-bold text-red-400 hover:bg-red-50 hover:text-red-600 transition-all uppercase tracking-wider"
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {cataloguePagination && (
          <Pagination
            data={cataloguePagination}
            onPageChange={handlePageChange}
          />
        )}
      </div>

      {previewImage && (
        <Modal title="Image Preview" onClose={() => setPreviewImage(null)}>
          <div className="flex items-center justify-center bg-gray-50 rounded-xl overflow-hidden">
            <img 
              src={previewImage} 
              alt="Preview" 
              className="max-w-full max-h-[70vh] object-contain shadow-2xl"
              referrerPolicy="no-referrer"
            />
          </div>
          <div className="mt-4 flex justify-center">
            <Btn label="Close" outline onClick={() => setPreviewImage(null)} />
          </div>
        </Modal>
      )}

      {selectedEntry && (
        <Modal 
          title="Product Details" 
          onClose={() => setSelectedEntry(null)}
          wide
        >
          {(() => {
            const inv = inventory.find((i) => i.sku === selectedEntry.sku);
            return (
              <div className="space-y-8">
                <div className="flex items-center justify-between">
                  <div className="flex gap-3">
                    {role === "Super Admin" && (
                      <>
                        <button 
                          onClick={() => {
                            setNewEntry(selectedEntry);
                            setIsEditing(true);
                            setModal(true);
                          }}
                          className="flex items-center gap-2 px-4 py-2 rounded-lg border border-[#E8ECF0] text-[12px] font-bold text-[#1A1A2E] hover:bg-[#F9FAFB] transition-all"
                        >
                          <Edit2 className="w-4 h-4" />
                          Edit
                        </button>
                        <button 
                          onClick={async () => {
                            if (confirm("Are you sure you want to delete this catalogue entry?")) {
                              try {
                                await deleteCatalogue(selectedEntry.sku);
                                setSelectedEntry(null);
                              } catch (error: any) {
                                alert(`Failed to delete catalogue entry: ${error.message}`);
                              }
                            }
                          }}
                          className="flex items-center gap-2 px-4 py-2 rounded-lg border border-[#FEE2E2] text-[12px] font-bold text-[#EF4444] hover:bg-[#FEF2F2] transition-all"
                        >
                          <Trash2 className="w-4 h-4" />
                          Delete
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-start">
                  {/* Left Column: Image Showcase */}
                  <div className="space-y-6">
                    <div className="relative bg-white rounded-2xl border border-[#E8ECF0] overflow-hidden aspect-square flex items-center justify-center shadow-sm">
                      {selectedEntry.imageUrl ? (
                        <img
                          src={selectedEntry.imageUrl}
                          alt={selectedEntry.name}
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="flex flex-col items-center gap-4">
                          <ImageIcon className="w-12 h-12 text-gray-200" />
                          <span className="text-gray-400 text-sm font-medium">No image</span>
                        </div>
                      )}
                      <div className="absolute top-4 left-4">
                        <StatusBadge status={selectedEntry.status} />
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-3 gap-3">
                      <div className="bg-gray-50 p-4 rounded-xl border border-[#E8ECF0] text-center">
                        <p className="text-[9px] font-bold text-[#9CA3AF] uppercase tracking-widest mb-1">UOM</p>
                        <p className="text-sm font-bold text-[#1A1A2E]">{selectedEntry.uom}</p>
                      </div>
                      <div className="bg-gray-50 p-4 rounded-xl border border-[#E8ECF0] text-center">
                        <p className="text-[9px] font-bold text-[#9CA3AF] uppercase tracking-widest mb-1">Location</p>
                        <p className="text-sm font-bold text-[#1A1A2E]">{selectedEntry.location}</p>
                      </div>
                      <div className="bg-gray-50 p-4 rounded-xl border border-[#E8ECF0] text-center">
                        <p className="text-[9px] font-bold text-[#9CA3AF] uppercase tracking-widest mb-1">Min Stock</p>
                        <p className="text-sm font-bold text-[#1A1A2E]">{selectedEntry.minStock}</p>
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Product Narrative & Specs */}
                  <div className="space-y-6">
                    <div>
                      <div className="flex items-center gap-3 mb-4">
                        <span className="px-2 py-0.5 rounded bg-[#1A1A2E] text-white text-[9px] font-bold tracking-wider uppercase">
                          {selectedEntry.sku}
                        </span>
                        <span className="text-[10px] font-bold text-[#F97316] uppercase tracking-wider">
                          {selectedEntry.category}
                        </span>
                      </div>
                      
                      <h2 className="text-3xl font-bold text-[#1A1A2E] leading-tight mb-4">
                        {selectedEntry.name}
                      </h2>
                      
                      <div className="space-y-2">
                        <h3 className="text-[10px] font-bold text-[#9CA3AF] uppercase tracking-wider">Description</h3>
                        <p className="text-sm text-[#4B5563] leading-relaxed">
                          {selectedEntry.description || "Detailed product information is maintained in our central catalogue for operational efficiency."}
                        </p>
                      </div>
                    </div>

                    <div className="p-6 rounded-2xl bg-[#1A1A2E] text-white relative overflow-hidden">
                      <div className="relative z-10">
                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">Live Inventory</p>
                        <div className="flex items-baseline gap-2">
                          <span className={`text-4xl font-bold ${inv && inv.liveStock <= selectedEntry.minStock ? "text-[#FCA5A5]" : "text-[#34D399]"}`}>
                            {inv ? inv.liveStock : 0}
                          </span>
                          <span className="text-sm text-gray-400">{selectedEntry.uom}</span>
                        </div>
                        
                        {inv && inv.liveStock <= selectedEntry.minStock && (
                          <div className="mt-3 inline-block bg-[#EF4444] text-white text-[9px] font-black px-3 py-1 rounded-full uppercase tracking-widest">
                            Low Stock Alert
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-6 pt-6 border-t border-[#E8ECF0]">
                      <div>
                        <p className="text-[10px] font-bold text-[#9CA3AF] uppercase tracking-wider mb-1">Brand</p>
                        <p className="text-lg font-bold text-[#1A1A2E]">{selectedEntry.brand}</p>
                      </div>
                      <div>
                        <p className="text-[10px] font-bold text-[#9CA3AF] uppercase tracking-wider mb-1">Storage Zone</p>
                        <p className="text-lg font-bold text-[#1A1A2E]">{selectedEntry.location}</p>
                      </div>
                    </div>

                    {role === "Super Admin" && selectedEntry.status === "Draft" && (
                      <button
                        onClick={async () => {
                          await handleApprove(selectedEntry.sku);
                          setSelectedEntry(prev => prev ? { ...prev, status: "Approved" } : null);
                        }}
                        className="w-full py-4 bg-[#10B981] hover:bg-[#059669] text-white rounded-xl font-bold transition-all flex items-center justify-center gap-2"
                      >
                        <Check className="w-5 h-5" />
                        Approve Product
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}
        </Modal>
      )}

      {modal && (
        <Modal title={isEditing ? "Edit Catalogue Entry" : "Add Catalogue Entry"} onClose={() => {
          setModal(false);
          setErrors({});
        }}>
          <div className="space-y-4">
            {!isEditing && (
              <SField
                label="Select Item (Inventory Search)"
                value={newEntry.sku}
                onChange={(e: any) => handleSelectItem(e.target.value)}
                options={inventory
                  .filter((i) => !catalogue.find((c) => c.sku === i.sku))
                  .map((i) => ({ value: i.sku, label: `${i.name} (${i.sku})` }))}
                required
                error={errors.sku}
              />
            )}
            
            <div className="grid grid-cols-2 gap-4">
              <Field
                label="Item Name"
                value={newEntry.name}
                readOnly
                className="bg-gray-50 dark:bg-gray-800/50 cursor-not-allowed"
                required
                error={errors.name}
              />
              <Field
                label="SKU Code"
                value={newEntry.sku}
                readOnly
                className="bg-gray-50 dark:bg-gray-800/50 cursor-not-allowed"
                required
                error={errors.sku}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <Field
                label="Category"
                value={newEntry.category}
                readOnly
                className="bg-gray-50 dark:bg-gray-800/50 cursor-not-allowed"
                required
                error={errors.category}
              />
              <Field
                label="UOM (Unit of Measure)"
                value={newEntry.uom}
                readOnly
                className="bg-gray-50 dark:bg-gray-800/50 cursor-not-allowed"
                required
                error={errors.uom}
              />
            </div>

            <Field
              label="Brand / Manufacturer"
              value={newEntry.brand}
              onChange={(e: any) =>
                setNewEntry(prev => ({ ...prev, brand: e.target.value }))
              }
              required
              error={errors.brand}
            />

            <div className="mb-4">
              <label className="block text-[11px] font-bold text-[#6B7280] uppercase tracking-wider mb-1">
                Description (Size, Weight, etc.)
              </label>
              <textarea
                value={newEntry.description}
                onChange={(e) =>
                  setNewEntry(prev => ({ ...prev, description: e.target.value }))
                }
                className={cn(
                  "w-full px-3 py-2 border border-[#E8ECF0] rounded-lg text-[13px] focus:outline-none focus:border-[#F97316]",
                  errors.description && "border-red-500"
                )}
                rows={3}
                placeholder="Enter details like size, weight, etc."
              />
              {errors.description && <p className="text-[11px] text-red-500 mt-1">{errors.description}</p>}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <Field
                label="Storage Location"
                value={newEntry.location}
                onChange={(e: any) =>
                  setNewEntry(prev => ({ ...prev, location: e.target.value }))
                }
                required
                error={errors.location}
              />
              <Field
                label="Min Stock Level"
                type="number"
                value={newEntry.minStock}
                onChange={(e: any) =>
                  setNewEntry(prev => ({ ...prev, minStock: e.target.value }))
                }
                required
                error={errors.minStock}
              />
            </div>

            <div className="mb-4">
              <label className="block text-[11px] font-bold text-[#6B7280] uppercase tracking-wider mb-1">
                Product Photos
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="w-full text-[13px]"
              />
              {newEntry.imageUrl && (
                <div className="mt-2 h-32 w-32 rounded-lg overflow-hidden border border-[#E8ECF0]">
                  <img
                    src={newEntry.imageUrl}
                    alt="Preview"
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 mt-6">
              <Btn label="Cancel" outline onClick={() => {
                setModal(false);
                setErrors({});
              }} />
              <Btn
                label={isEditing ? "Update" : "Save as Draft"}
                onClick={handleCreate}
              />
            </div>
          </div>
        </Modal>
      )}

      {deletingSku && (
        <ConfirmModal
          title="Delete Catalogue Entry"
          message={`Are you sure you want to delete ${deletingSku}? This will remove it from the catalogue.`}
          onConfirm={handleConfirmDelete}
          onCancel={() => setDeletingSku(null)}
          loading={actionLoading}
        />
      )}
    </div>
  );
};
