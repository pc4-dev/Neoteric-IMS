import React, { useState, useCallback, useEffect } from "react";
import { useAppStore } from "../store";
import { PageHeader, Card, Btn, Modal, Field, SField, Pagination, ConfirmModal, Skeleton } from "../components/ui";
import { Plus, Search, AlertTriangle, Camera, Image as ImageIcon, Edit2, Trash2, Download, Eye } from "lucide-react";
import { Outward } from "../types";
import { genId, todayStr } from "../utils";
import * as XLSX from 'xlsx';
import { PROJECTS, CATEGORIES, UNITS } from "../data";

const INITIAL_OUTWARD: Partial<Outward> = {
  sku: "",
  name: "",
  qty: 0,
  unit: "",
  location: "",
  handoverTo: "",
  project: "",
  category: "",
  materialPhotoUrl: "",
  handoverPhotoUrl: "",
};

export const OutwardPage = ({ autoOpenForm = false }: { autoOpenForm?: boolean }) => {
  const { 
    outwards, 
    outwardsPagination,
    fetchResource,
    addOutward, 
    updateOutward, 
    deleteOutward, 
    inventory, 
    updateInventory, 
    role, 
    uploadImage,
    loading,
    actionLoading
  } = useAppStore();

  const [modal, setModal] = useState(false);
  const [viewModal, setViewModal] = useState<Outward | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [newOutward, setNewOutward] = useState<Partial<Outward>>(INITIAL_OUTWARD);
  const [searchItem, setSearchItem] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [deleteConfirm, setDeleteConfirm] = useState<Outward | null>(null);

  const exportToExcel = () => {
    const worksheet = XLSX.utils.json_to_sheet(outwards);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Outwards");
    XLSX.writeFile(workbook, `Outwards_${todayStr()}.xlsx`);
  };

  useEffect(() => {
    fetchResource('outward', 1);
    if (autoOpenForm) {
      setModal(true);
    }
  }, [fetchResource, autoOpenForm]);

  const validateForm = (data: any) => {
    const newErrors: Record<string, string> = {};
    if (!data.sku) newErrors.sku = "Item selection is required";
    if (!data.project) newErrors.project = "Project is required";
    if (!data.category) newErrors.category = "Category is required";
    if (!data.qty || data.qty <= 0) newErrors.qty = "Valid quantity is required";
    if (!data.unit) newErrors.unit = "Unit is required";
    if (!data.location) newErrors.location = "Location is required";
    if (!data.handoverTo) newErrors.handoverTo = "Handover To is required";
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handlePageChange = useCallback((page: number) => {
    fetchResource('outward', page);
  }, [fetchResource]);

  const handleMaterialPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      try {
        const { url } = await uploadImage(file);
        setNewOutward(prev => ({ ...prev, materialPhotoUrl: url }));
      } catch (error: any) {
        alert(`Failed to upload image: ${error.message}`);
      }
    }
  };

  const handleHandoverPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      try {
        const { url } = await uploadImage(file);
        setNewOutward(prev => ({ ...prev, handoverPhotoUrl: url }));
      } catch (error: any) {
        alert(`Failed to upload image: ${error.message}`);
      }
    }
  };

  const handleCreate = async () => {
    if (!validateForm(newOutward)) {
      return;
    }

    const inv = inventory.find((i) => i.sku === newOutward.sku);
    if (!inv) {
      setErrors({ sku: "Item not found in inventory!" });
      return;
    }

    if (!isEditing && inv.liveStock < newOutward.qty!) {
      setErrors({ qty: "Insufficient stock!" });
      return;
    }

    setErrors({});
    try {
      if (isEditing && editingId) {
        const original = outwards.find(o => o.id === editingId);
        if (original) {
          // Adjust inventory if quantity changed
          const qtyDiff = Number(newOutward.qty!) - original.qty;
          if (inv.liveStock < qtyDiff) {
            setErrors({ qty: "Insufficient stock for this update!" });
            return;
          }
          await updateOutward(editingId, {
            ...newOutward,
            qty: Number(newOutward.qty!),
          });
          await updateInventory(original.sku, {
            liveStock: inv.liveStock - qtyDiff
          });
        }
      } else {
        // Find the max ID to avoid duplicates
        const maxIdNum = outwards.reduce((max, o) => {
          const parts = o.id.split("-");
          const num = parseInt(parts[parts.length - 1] || "0");
          return num > max ? num : max;
        }, 0);

        const outward: Outward = {
          id: genId("MIS", maxIdNum),
          sku: newOutward.sku!,
          name: newOutward.name!,
          qty: Number(newOutward.qty!),
          unit: newOutward.unit!,
          date: todayStr(),
          location: newOutward.location!,
          handoverTo: newOutward.handoverTo!,
          project: newOutward.project,
          category: newOutward.category,
          materialPhotoUrl: newOutward.materialPhotoUrl,
          handoverPhotoUrl: newOutward.handoverPhotoUrl,
        };

        await addOutward(outward);
        await updateInventory(outward.sku, {
          liveStock: inv.liveStock - outward.qty,
        });
      }
      
      setModal(false);
      setIsEditing(false);
      setEditingId(null);
      setNewOutward(INITIAL_OUTWARD);
      setSearchItem("");
      setErrors({});
    } catch (error: any) {
      setErrors({ form: `Failed to process material issue: ${error.message}` });
    } finally {
      setModal(false);
      setIsEditing(false);
      setEditingId(null);
      setNewOutward(INITIAL_OUTWARD);
      setSearchItem("");
    }
  };

  const handleEdit = (out: Outward) => {
    setNewOutward(out);
    setEditingId(out.id);
    setIsEditing(true);
    setModal(true);
  };

  const handleDelete = async () => {
    if (!deleteConfirm) return;
    
    setErrors({});
    try {
      const out = deleteConfirm;
      const inv = inventory.find(i => i.sku === out.sku);
      if (inv) {
        await updateInventory(out.sku, {
          liveStock: inv.liveStock + out.qty
        });
      }
      await deleteOutward(out.id);
      setDeleteConfirm(null);
    } catch (error: any) {
      setErrors({ form: `Failed to delete: ${error.message}` });
    } finally {
      setDeleteConfirm(null);
    }
  };

  const selectItem = (item: any) => {
    setNewOutward({
      ...newOutward,
      sku: item.sku,
      name: item.name,
      unit: item.unit,
      category: item.category,
    });
    setSearchItem("");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Outward & Material Issue"
        sub="Issue materials to site locations"
        actions={
          <div className="flex gap-2">
            <Btn
              label="Export"
              icon={Download}
              outline
              onClick={exportToExcel}
            />
            {["Super Admin", "Director", "Store Incharge"].includes(role || "") && (
              <Btn
                label="Issue Material"
                icon={Plus}
                onClick={() => {
                  setNewOutward(INITIAL_OUTWARD);
                  setIsEditing(false);
                  setEditingId(null);
                  setModal(true);
                }}
              />
            )}
          </div>
        }
      />

      <Card className="p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 border-b border-[#E8ECF0]">
                <th className="px-4 py-3 text-[11px] font-bold text-[#6B7280] uppercase tracking-wider">
                  MIS No.
                </th>
                <th className="px-4 py-3 text-[11px] font-bold text-[#6B7280] uppercase tracking-wider">
                  Date
                </th>
                <th className="px-4 py-3 text-[11px] font-bold text-[#6B7280] uppercase tracking-wider">
                  Project
                </th>
                <th className="px-4 py-3 text-[11px] font-bold text-[#6B7280] uppercase tracking-wider">
                  Category
                </th>
                <th className="px-4 py-3 text-[11px] font-bold text-[#6B7280] uppercase tracking-wider">
                  Item
                </th>
                <th className="px-4 py-3 text-[11px] font-bold text-[#6B7280] uppercase tracking-wider text-right">
                  Qty
                </th>
                <th className="px-4 py-3 text-[11px] font-bold text-[#6B7280] uppercase tracking-wider">
                  Location
                </th>
                <th className="px-4 py-3 text-[11px] font-bold text-[#6B7280] uppercase tracking-wider">
                  Handover To
                </th>
                <th className="px-4 py-3 text-[11px] font-bold text-[#6B7280] uppercase tracking-wider">
                  Photos
                </th>
                <th className="px-4 py-3 text-[11px] font-bold text-[#6B7280] uppercase tracking-wider text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8ECF0]">
              {loading ? (
                Array(5).fill(0).map((_, i) => (
                  <tr key={i}>
                    <td colSpan={10} className="px-4 py-4"><Skeleton className="h-12 w-full" /></td>
                  </tr>
                ))
              ) : (
                outwards.map((out) => (
                <tr 
                  key={out.id} 
                  className="hover:bg-gray-50/50 transition-colors group cursor-pointer"
                  onClick={() => setViewModal(out)}
                >
                  <td className="px-4 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#1A1A2E] to-[#2A2A4E] flex items-center justify-center text-white font-bold text-sm shadow-sm group-hover:scale-110 transition-transform">
                        {out.name.substring(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <p className="text-sm font-bold text-[#1A1A2E] leading-tight">{out.name}</p>
                        <p className="text-[11px] text-[#6B7280] mt-0.5 font-mono">{out.sku}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-4">
                    <div className="flex flex-col gap-1">
                      <span className="text-[13px] font-medium text-[#1A1A2E]">{out.date}</span>
                      <span className="text-[11px] text-[#6B7280] font-mono">MIS: {out.id}</span>
                    </div>
                  </td>
                  <td className="px-4 py-4">
                    <div className="flex flex-col gap-1">
                      <span className="text-[13px] font-medium text-[#1A1A2E]">{out.project || "-"}</span>
                      <span className="text-[11px] text-[#6B7280]">{out.category || "-"}</span>
                    </div>
                  </td>
                  <td className="px-4 py-4 text-right">
                    <div className="flex flex-col items-end">
                      <span className="text-[13px] font-bold text-[#EF4444]">- {out.qty} {out.unit}</span>
                      <span className="text-[10px] text-gray-400 uppercase font-bold tracking-wider">Outward Qty</span>
                    </div>
                  </td>
                  <td className="px-4 py-4">
                    <div className="flex flex-col gap-1">
                      <span className="text-[13px] font-medium text-[#1A1A2E]">{out.handoverTo}</span>
                      <span className="text-[11px] text-[#6B7280]">{out.location}</span>
                    </div>
                  </td>
                  <td className="px-4 py-4">
                    <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
                      {out.materialPhotoUrl && (
                        <div 
                          className="w-8 h-8 rounded border border-[#E8ECF0] overflow-hidden cursor-pointer hover:opacity-80 transition-opacity"
                          onClick={() => setPreviewImage(out.materialPhotoUrl!)}
                          title="Material Photo"
                        >
                          <img src={out.materialPhotoUrl} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                        </div>
                      )}
                      {out.handoverPhotoUrl && (
                        <div 
                          className="w-8 h-8 rounded border border-[#E8ECF0] overflow-hidden cursor-pointer hover:opacity-80 transition-opacity"
                          onClick={() => setPreviewImage(out.handoverPhotoUrl!)}
                          title="Handover Photo"
                        >
                          <img src={out.handoverPhotoUrl} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                        </div>
                      )}
                      {!out.materialPhotoUrl && !out.handoverPhotoUrl && (
                        <span className="text-[11px] text-gray-400 italic">No photos</span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-4 text-right" onClick={(e) => e.stopPropagation()}>
                    <div className="flex justify-end gap-2">
                      <Btn
                        label="View"
                        icon={Eye}
                        small
                        outline
                        onClick={() => setViewModal(out)}
                      />
                      {role === "Super Admin" && (
                        <>
                          <Btn
                            icon={Edit2}
                            small
                            outline
                            onClick={() => handleEdit(out)}
                            title="Edit"
                          />
                          <Btn
                            icon={Trash2}
                            small
                            outline
                            color="red"
                            onClick={() => setDeleteConfirm(out)}
                            title="Delete"
                          />
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
              {outwards.length === 0 && !loading && (
                <tr>
                  <td
                    colSpan={10}
                    className="px-4 py-8 text-center text-gray-500 text-[13px]"
                  >
                    No materials issued yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {outwardsPagination && (
        <Pagination
          data={outwardsPagination}
          onPageChange={handlePageChange}
        />
      )}

      {modal && (
        <Modal 
          title={isEditing ? `Edit Material Issue (${editingId})` : "Issue Material (MIS)"} 
          onClose={() => {
            setModal(false);
            if (autoOpenForm) {
              window.location.hash = "#outward";
            }
            setNewOutward(INITIAL_OUTWARD);
            setSearchItem("");
            setErrors({});
          }}
        >
          <div className="space-y-4">
            {errors.form && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2 text-red-600 text-[13px]">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                {errors.form}
              </div>
            )}
            {!isEditing && (
              <div className="relative mb-4">
                <label className="block text-[11px] font-bold text-[#6B7280] uppercase tracking-wider mb-1">
                  Select Item *
                </label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Search inventory..."
                    value={searchItem}
                    onChange={(e) => setSearchItem(e.target.value)}
                    className={`w-full pl-9 pr-4 py-2 border rounded-lg text-[13px] focus:outline-none focus:border-[#F97316] ${errors.sku ? "border-red-500" : "border-[#E8ECF0]"}`}
                  />
                </div>
                {errors.sku && (
                  <p className="text-[11px] text-red-500 mt-1">{errors.sku}</p>
                )}
                {searchItem && (
                  <div className="absolute z-10 w-full mt-1 bg-white border border-[#E8ECF0] rounded-lg shadow-lg max-h-48 overflow-y-auto">
                    {inventory
                      .filter(
                        (i) =>
                          i.name
                            .toLowerCase()
                            .includes(searchItem.toLowerCase()) &&
                          i.liveStock > 0,
                      )
                      .map((i) => (
                        <div
                          key={i.sku}
                          onClick={() => selectItem(i)}
                          className="px-4 py-2 hover:bg-gray-50 cursor-pointer text-[13px] flex justify-between"
                        >
                          <span>
                            {i.name} ({i.sku})
                          </span>
                          <span className="font-bold text-[#10B981]">
                            {i.liveStock} {i.unit}
                          </span>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            )}

            {newOutward.sku && (
              <div className="p-3 bg-gray-50 border border-[#E8ECF0] rounded-lg mb-4">
                <p className="text-[11px] font-bold text-[#6B7280] uppercase">
                  Selected Item
                </p>
                <div className="flex justify-between items-center mt-1">
                  <p className="text-[13px] font-medium text-[#1A1A2E]">
                    {newOutward.name}
                  </p>
                  <p className="text-[13px] font-bold text-[#10B981]">
                    Available:{" "}
                    {inventory.find((i) => i.sku === newOutward.sku)?.liveStock}{" "}
                    {newOutward.unit}
                  </p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <SField
                label="Project *"
                value={newOutward.project}
                onChange={(e: any) =>
                  setNewOutward(prev => ({ ...prev, project: e.target.value }))
                }
                options={PROJECTS}
                required
                error={errors.project}
              />
              <SField
                label="Category *"
                value={newOutward.category}
                onChange={(e: any) =>
                  setNewOutward(prev => ({ ...prev, category: e.target.value }))
                }
                options={CATEGORIES}
                required
                error={errors.category}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field
                label="Quantity to Issue *"
                type="number"
                value={newOutward.qty}
                onChange={(e: any) =>
                  setNewOutward(prev => ({ ...prev, qty: e.target.value }))
                }
                required
                error={errors.qty}
              />
              <SField
                label="Unit *"
                value={newOutward.unit}
                onChange={(e: any) =>
                  setNewOutward(prev => ({ ...prev, unit: e.target.value }))
                }
                options={UNITS}
                required
                error={errors.unit}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <SField
                label="Location *"
                value={newOutward.location}
                onChange={(e: any) =>
                  setNewOutward(prev => ({ ...prev, location: e.target.value }))
                }
                options={[
                  "Villa No.",
                  "Club House",
                  "Plant",
                  "G+10",
                  "Main Gate",
                  "Other",
                ]}
                required
                error={errors.location}
              />
              <Field
                label="Handover To *"
                value={newOutward.handoverTo}
                onChange={(e: any) =>
                  setNewOutward(prev => ({ ...prev, handoverTo: e.target.value }))
                }
                required
                error={errors.handoverTo}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-bold text-[#6B7280] uppercase tracking-wider mb-1">
                  Material Photo
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleMaterialPhoto}
                    className="hidden"
                    id="material-photo"
                  />
                  <label
                    htmlFor="material-photo"
                    className="flex items-center justify-center w-full h-24 border-2 border-dashed border-[#E8ECF0] rounded-lg cursor-pointer hover:border-[#F97316] transition-colors overflow-hidden relative"
                  >
                    {newOutward.materialPhotoUrl ? (
                      <div className="relative w-full h-full group">
                        <img
                          src={newOutward.materialPhotoUrl}
                          className="w-full h-full object-cover"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setPreviewImage(newOutward.materialPhotoUrl!);
                          }}
                          referrerPolicy="no-referrer"
                        />
                        <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                          <Search className="w-5 h-5 text-white" />
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setNewOutward(prev => ({ ...prev, materialPhotoUrl: "" }));
                          }}
                          className="absolute top-1 right-1 bg-red-500 text-white p-1 rounded-full opacity-0 group-hover:opacity-100 transition-opacity z-10"
                        >
                          <Plus className="w-3 h-3 rotate-45" />
                        </button>
                      </div>
                    ) : (
                      <div className="text-center">
                        <Camera className="w-6 h-6 text-gray-400 mx-auto" />
                        <span className="text-[10px] text-gray-500">Upload</span>
                      </div>
                    )}
                  </label>
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#6B7280] uppercase tracking-wider mb-1">
                  Handover Photo
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleHandoverPhoto}
                    className="hidden"
                    id="handover-photo"
                  />
                  <label
                    htmlFor="handover-photo"
                    className="flex items-center justify-center w-full h-24 border-2 border-dashed border-[#E8ECF0] rounded-lg cursor-pointer hover:border-[#F97316] transition-colors overflow-hidden relative"
                  >
                    {newOutward.handoverPhotoUrl ? (
                      <div className="relative w-full h-full group">
                        <img
                          src={newOutward.handoverPhotoUrl}
                          className="w-full h-full object-cover"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setPreviewImage(newOutward.handoverPhotoUrl!);
                          }}
                          referrerPolicy="no-referrer"
                        />
                        <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                          <Search className="w-5 h-5 text-white" />
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setNewOutward(prev => ({ ...prev, handoverPhotoUrl: "" }));
                          }}
                          className="absolute top-1 right-1 bg-red-500 text-white p-1 rounded-full opacity-0 group-hover:opacity-100 transition-opacity z-10"
                        >
                          <Plus className="w-3 h-3 rotate-45" />
                        </button>
                      </div>
                    ) : (
                      <div className="text-center">
                        <Camera className="w-6 h-6 text-gray-400 mx-auto" />
                        <span className="text-[10px] text-gray-500">Upload</span>
                      </div>
                    )}
                  </label>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 mt-6">
              <Btn 
                label="Cancel" 
                outline 
                onClick={() => {
                  setModal(false);
                  setNewOutward(INITIAL_OUTWARD);
                  setSearchItem("");
                  setErrors({});
                }} 
              />
              <Btn
                label={loading ? "Processing..." : (isEditing ? "Update Issue" : "Generate MIS")}
                onClick={handleCreate}
                loading={actionLoading}
              />
            </div>
          </div>
        </Modal>
      )}
      {viewModal && (
        <Modal
          title={`Outward Details - ${viewModal.id}`}
          onClose={() => setViewModal(null)}
          wide
        >
          <div className="space-y-8 max-h-[70vh] overflow-y-auto pr-2">
            <section>
              <h3 className="text-xs font-bold text-[#1A1A2E] dark:text-[#F1F5F9] uppercase tracking-widest mb-4 border-b border-gray-100 dark:border-[#334155] pb-2">Basic Information</h3>
              <div className="grid grid-cols-2 gap-y-4 gap-x-6">
                <div><p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">MIS No.</p><p className="text-sm text-gray-700 dark:text-[#CBD5E1] font-mono">{viewModal.id}</p></div>
                <div><p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">Date</p><p className="text-sm text-gray-700 dark:text-[#CBD5E1]">{viewModal.date}</p></div>
                <div><p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">SKU</p><p className="text-sm text-gray-700 dark:text-[#CBD5E1] font-mono">{viewModal.sku}</p></div>
                <div><p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">Item Name</p><p className="text-sm text-gray-700 dark:text-[#CBD5E1]">{viewModal.name}</p></div>
                <div><p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">Quantity</p><p className="text-sm font-bold text-red-600 dark:text-red-400">-{viewModal.qty} {viewModal.unit}</p></div>
                <div><p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">Project</p><p className="text-sm text-gray-700 dark:text-[#CBD5E1]">{viewModal.project || "N/A"}</p></div>
                <div><p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">Category</p><p className="text-sm text-gray-700 dark:text-[#CBD5E1]">{viewModal.category || "N/A"}</p></div>
              </div>
            </section>

            <section>
              <h3 className="text-xs font-bold text-[#1A1A2E] dark:text-[#F1F5F9] uppercase tracking-widest mb-4 border-b border-gray-100 dark:border-[#334155] pb-2">Handover Details</h3>
              <div className="grid grid-cols-2 gap-y-4 gap-x-6">
                <div><p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">Location</p><p className="text-sm text-gray-700 dark:text-[#CBD5E1]">{viewModal.location}</p></div>
                <div><p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">Handover To</p><p className="text-sm text-gray-700 dark:text-[#CBD5E1]">{viewModal.handoverTo}</p></div>
              </div>
            </section>

            <section>
              <h3 className="text-xs font-bold text-[#1A1A2E] dark:text-[#F1F5F9] uppercase tracking-widest mb-4 border-b border-gray-100 dark:border-[#334155] pb-2">Uploaded Photos</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                {viewModal.materialPhotoUrl && (
                  <div className="space-y-2">
                    <p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">Material Photo</p>
                    <div className="relative group rounded-xl overflow-hidden border border-[#E8ECF0] dark:border-[#334155] aspect-video bg-gray-50 dark:bg-gray-800/50">
                      <img src={viewModal.materialPhotoUrl} className="w-full h-full object-contain" referrerPolicy="no-referrer" />
                      <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity cursor-pointer" onClick={() => setPreviewImage(viewModal.materialPhotoUrl!)}>
                        <Search className="w-6 h-6 text-white" />
                      </div>
                    </div>
                  </div>
                )}
                {viewModal.handoverPhotoUrl && (
                  <div className="space-y-2">
                    <p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">Handover Photo</p>
                    <div className="relative group rounded-xl overflow-hidden border border-[#E8ECF0] dark:border-[#334155] aspect-video bg-gray-50 dark:bg-gray-800/50">
                      <img src={viewModal.handoverPhotoUrl} className="w-full h-full object-contain" referrerPolicy="no-referrer" />
                      <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity cursor-pointer" onClick={() => setPreviewImage(viewModal.handoverPhotoUrl!)}>
                        <Search className="w-6 h-6 text-white" />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </section>
          </div>
          <div className="flex justify-end mt-8 pt-6 border-t border-gray-100 dark:border-[#334155]">
            <Btn label="Close" outline onClick={() => setViewModal(null)} />
          </div>
        </Modal>
      )}

      {previewImage && (
        <Modal title="Image Preview" onClose={() => setPreviewImage(null)}>
          <div className="flex justify-center items-center p-2">
            <img 
              src={previewImage} 
              alt="Preview" 
              className="max-w-full max-h-[70vh] rounded-lg shadow-xl" 
            />
          </div>
          <div className="flex justify-end mt-4">
            <Btn label="Close" outline onClick={() => setPreviewImage(null)} />
          </div>
        </Modal>
      )}
      {deleteConfirm && (
        <ConfirmModal
          title="Delete Outward Record"
          message={`This will delete the issue record for ${deleteConfirm.name} (${deleteConfirm.id}). Inventory stock will be restored by ${deleteConfirm.qty} ${deleteConfirm.unit}.`}
          onConfirm={handleDelete}
          onCancel={() => setDeleteConfirm(null)}
          loading={actionLoading}
        />
      )}
    </div>
  );
};
