import React, { useState, useCallback, useEffect } from "react";
import { useAppStore } from "../store";
import { PageHeader, Card, Btn, Modal, Field, SField, Pagination, ConfirmModal, Skeleton } from "../components/ui";
import { Plus, Search, Camera, Image as ImageIcon, AlertTriangle, Download, Eye } from "lucide-react";
import { Inward } from "../types";
import * as XLSX from 'xlsx';
import { genId, todayStr } from "../utils";
import { PROJECTS, CATEGORIES } from "../data";

const INITIAL_INWARD: Partial<Inward> = {
  sku: "",
  name: "",
  qty: 0,
  unit: "",
  challanNo: "",
  mrNo: "",
  supplier: "",
  type: "Manual",
  project: "",
  category: "",
  materialPhotoUrl: "",
  personPhotoUrl: "",
};

export const InwardPage = ({ autoOpenForm = false }: { autoOpenForm?: boolean }) => {
  const { 
    inwards, 
    inwardsPagination,
    fetchResource,
    addInward, 
    deleteInward,
    inventory, 
    updateInventory, 
    vendors, 
    role, 
    uploadImage,
    loading,
    actionLoading
  } = useAppStore();

  const [modal, setModal] = useState(false);
  const [viewModal, setViewModal] = useState<Inward | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [newInward, setNewInward] = useState<Partial<Inward>>(INITIAL_INWARD);
  const [searchItem, setSearchItem] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  useEffect(() => {
    fetchResource('inward', 1);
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
    if (!data.supplier) newErrors.supplier = "Supplier is required";
    if (!data.challanNo) newErrors.challanNo = "Challan/Invoice No. is required";
    if (!data.mrNo) newErrors.mrNo = "MR No. is required";
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handlePageChange = useCallback((page: number) => {
    fetchResource('inward', page);
  }, [fetchResource]);

  const exportToExcel = () => {
    const worksheet = XLSX.utils.json_to_sheet(inwards);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Inward Transactions");
    XLSX.writeFile(workbook, `Inward_Transactions_${todayStr()}.xlsx`);
  };

  const handleMaterialPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      try {
        const { url } = await uploadImage(file);
        setNewInward(prev => ({ ...prev, materialPhotoUrl: url }));
      } catch (error: any) {
        alert(`Failed to upload image: ${error.message}`);
      }
    }
  };

  const handlePersonPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      try {
        const { url } = await uploadImage(file);
        setNewInward(prev => ({ ...prev, personPhotoUrl: url }));
      } catch (error: any) {
        alert(`Failed to upload image: ${error.message}`);
      }
    }
  };

  const handleCreate = async () => {
    if (!validateForm(newInward)) {
      return;
    }

    // Find the max ID to avoid duplicates
    const maxIdNum = inwards.reduce((max, inw) => {
      const parts = inw.id.split("-");
      const num = parseInt(parts[parts.length - 1] || "0");
      return num > max ? num : max;
    }, 0);

    const inward: Inward = {
      id: genId("INW", maxIdNum),
      sku: newInward.sku!,
      name: newInward.name!,
      qty: Number(newInward.qty!),
      unit: newInward.unit!,
      date: todayStr(),
      challanNo: newInward.challanNo!,
      mrNo: newInward.mrNo!,
      supplier: newInward.supplier!,
      type: "Manual",
      project: newInward.project,
      category: newInward.category,
      materialPhotoUrl: newInward.materialPhotoUrl,
      personPhotoUrl: newInward.personPhotoUrl,
    };

    const inv = inventory.find((i) => i.sku === inward.sku);
    
    try {
      await addInward(inward);
      if (inv) {
        await updateInventory(inward.sku, {
          liveStock: inv.liveStock + inward.qty,
        });
      }
      setModal(false);
      setSearchItem("");
      setNewInward(INITIAL_INWARD);
      setErrors({});
    } catch (error: any) {
      setErrors({ form: `Failed to record inward: ${error.message}` });
    } finally {
      setModal(false);
      setSearchItem("");
      setNewInward(INITIAL_INWARD);
    }
  };

  const confirmDelete = async () => {
    if (!deleteConfirm) return;
    try {
      const recordToDelete = inwards.find(i => i.id === deleteConfirm);
      if (recordToDelete) {
        const inv = inventory.find(i => i.sku === recordToDelete.sku);
        if (inv) {
          await updateInventory(recordToDelete.sku, {
            liveStock: Math.max(0, inv.liveStock - recordToDelete.qty)
          });
        }
      }
      await deleteInward(deleteConfirm);
      setDeleteConfirm(null);
    } catch (error: any) {
      // Error handled in store
    }
  };

  const selectItem = (item: any) => {
    setNewInward({
      ...newInward,
      sku: item.sku,
      name: item.name,
      unit: item.unit,
      project: item.lastProject || "",
      category: item.category || "",
    });
    setSearchItem("");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inward Transactions"
        sub="Record of all materials received"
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
                label="Manual Inward"
                icon={Plus}
                onClick={() => setModal(true)}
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
                  Date
                </th>
                <th className="px-4 py-3 text-[11px] font-bold text-[#6B7280] uppercase tracking-wider">
                  Item
                </th>
                <th className="px-4 py-3 text-[11px] font-bold text-[#6B7280] uppercase tracking-wider text-right">
                  Qty
                </th>
                <th className="px-4 py-3 text-[11px] font-bold text-[#6B7280] uppercase tracking-wider">
                  Supplier
                </th>
                <th className="px-4 py-3 text-[11px] font-bold text-[#6B7280] uppercase tracking-wider">
                  Challan / MR
                </th>
                <th className="px-4 py-3 text-[11px] font-bold text-[#6B7280] uppercase tracking-wider">
                  Photos
                </th>
                <th className="px-4 py-3 text-[11px] font-bold text-[#6B7280] uppercase tracking-wider">
                  Type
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
                    <td colSpan={8} className="px-4 py-4"><Skeleton className="h-12 w-full" /></td>
                  </tr>
                ))
              ) : (
                inwards.map((inw) => (
                  <tr 
                    key={inw.id} 
                    className="hover:bg-gray-50/50 transition-colors group cursor-pointer"
                    onClick={() => setViewModal(inw)}
                  >
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#1A1A2E] to-[#2A2A4E] flex items-center justify-center text-white font-bold text-sm shadow-sm group-hover:scale-110 transition-transform">
                          {inw.name.substring(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <p className="text-sm font-bold text-[#1A1A2E] leading-tight">{inw.name}</p>
                          <p className="text-[11px] text-[#6B7280] mt-0.5 font-mono">{inw.sku}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex flex-col gap-1">
                        <span className="text-[13px] font-medium text-[#1A1A2E]">{inw.date}</span>
                        <span className="text-[11px] text-[#6B7280]">{inw.project}</span>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-right">
                      <div className="flex flex-col items-end">
                        <span className="text-[13px] font-bold text-[#10B981]">+{inw.qty} {inw.unit}</span>
                        <span className="text-[10px] text-gray-400 uppercase font-bold tracking-wider">Inward Qty</span>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex flex-col gap-1">
                        <span className="text-[13px] font-medium text-[#1A1A2E]">{inw.supplier}</span>
                        <span className="text-[11px] text-[#6B7280] font-mono">CH: {inw.challanNo}</span>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
                        {inw.materialPhotoUrl && (
                          <div 
                            className="w-8 h-8 rounded border border-[#E8ECF0] overflow-hidden cursor-pointer hover:opacity-80 transition-opacity"
                            onClick={() => setPreviewImage(inw.materialPhotoUrl!)}
                            title="Material Photo"
                          >
                            <img src={inw.materialPhotoUrl} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                          </div>
                        )}
                        {inw.personPhotoUrl && (
                          <div 
                            className="w-8 h-8 rounded border border-[#E8ECF0] overflow-hidden cursor-pointer hover:opacity-80 transition-opacity"
                            onClick={() => setPreviewImage(inw.personPhotoUrl!)}
                            title="Person Photo"
                          >
                            <img src={inw.personPhotoUrl} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <span
                        className={`text-[11px] font-bold px-2 py-1 rounded-full ${inw.type === "GRN" ? "bg-purple-100 text-purple-700" : "bg-gray-100 text-gray-700"}`}
                      >
                        {inw.type}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-right space-x-2" onClick={(e) => e.stopPropagation()}>
                      <Btn
                        label="View"
                        icon={Eye}
                        small
                        outline
                        onClick={() => setViewModal(inw)}
                      />
                      {role === "Super Admin" && (
                        <>
                          <Btn
                            label="Edit"
                            small
                            outline
                            onClick={() => {
                              setNewInward(inw);
                              setModal(true);
                            }}
                          />
                          <Btn
                            label="Delete"
                            small
                            outline
                            color="red"
                            onClick={() => setDeleteConfirm(inw.id)}
                          />
                        </>
                      )}
                    </td>
                  </tr>
                ))
              )}
              {inwards.length === 0 && !loading && (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-8 text-center text-gray-500 text-[13px]"
                  >
                    No inward transactions yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {inwardsPagination && (
        <Pagination
          data={inwardsPagination}
          onPageChange={handlePageChange}
        />
      )}

      {modal && (
        <Modal 
          title="Manual Inward" 
          onClose={() => {
            setModal(false);
            if (autoOpenForm) {
              window.location.hash = "#inward";
            }
            setSearchItem("");
            setErrors({});
            setNewInward(INITIAL_INWARD);
          }}
        >
          <div className="space-y-4">
            {errors.form && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-600 text-[13px]">
                {errors.form}
              </div>
            )}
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
                    .filter((i) =>
                      i.name.toLowerCase().includes(searchItem.toLowerCase()),
                    )
                    .map((i) => (
                      <div
                        key={i.sku}
                        onClick={() => selectItem(i)}
                        className="px-4 py-2 hover:bg-gray-50 cursor-pointer text-[13px] flex justify-between items-center"
                      >
                        <span>{i.name} ({i.sku})</span>
                        <span className="font-bold text-[#10B981]">
                          {i.liveStock} {i.unit}
                        </span>
                      </div>
                    ))}
                </div>
              )}
            </div>

            {newInward.sku && (
              <div className="p-3 bg-gray-50 border border-[#E8ECF0] rounded-lg mb-4">
                <p className="text-[11px] font-bold text-[#6B7280] uppercase">
                  Selected Item
                </p>
                <div className="flex justify-between items-center mt-1">
                  <p className="text-[13px] font-medium text-[#1A1A2E]">
                    {newInward.name} ({newInward.sku})
                  </p>
                  <p className="text-[13px] font-bold text-[#10B981]">
                    Available: {inventory.find(i => i.sku === newInward.sku)?.liveStock} {newInward.unit}
                  </p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <SField
                label="Project"
                value={newInward.project}
                onChange={(e: any) => setNewInward(prev => ({ ...prev, project: e.target.value }))}
                options={PROJECTS}
                required
                error={errors.project}
              />
              <SField
                label="Category"
                value={newInward.category}
                onChange={(e: any) => setNewInward(prev => ({ ...prev, category: e.target.value }))}
                options={CATEGORIES}
                required
                error={errors.category}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field
                label="Quantity Received"
                type="number"
                value={newInward.qty}
                onChange={(e: any) =>
                  setNewInward(prev => ({ ...prev, qty: e.target.value }))
                }
                required
                error={errors.qty}
              />
              <SField
                label="Supplier"
                value={newInward.supplier}
                onChange={(e: any) =>
                  setNewInward(prev => ({ ...prev, supplier: e.target.value }))
                }
                options={vendors.map((v) => v.name)}
                required
                error={errors.supplier}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field
                label="Challan / Invoice No."
                value={newInward.challanNo}
                onChange={(e: any) =>
                  setNewInward(prev => ({ ...prev, challanNo: e.target.value }))
                }
                required
                error={errors.challanNo}
              />
              <Field
                label="Material Receipt (MR) No."
                value={newInward.mrNo}
                onChange={(e: any) =>
                  setNewInward(prev => ({ ...prev, mrNo: e.target.value }))
                }
                required
                error={errors.mrNo}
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
                    id="material-photo-inw"
                  />
                  <label
                    htmlFor="material-photo-inw"
                    className="flex items-center justify-center w-full h-24 border-2 border-dashed border-[#E8ECF0] rounded-lg cursor-pointer hover:border-[#F97316] transition-colors overflow-hidden relative"
                  >
                    {newInward.materialPhotoUrl ? (
                      <div className="relative w-full h-full group">
                        <img
                          src={newInward.materialPhotoUrl}
                          className="w-full h-full object-cover"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setPreviewImage(newInward.materialPhotoUrl!);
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
                            setNewInward(prev => ({ ...prev, materialPhotoUrl: "" }));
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
                  Person Photo
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePersonPhoto}
                    className="hidden"
                    id="person-photo-inw"
                  />
                  <label
                    htmlFor="person-photo-inw"
                    className="flex items-center justify-center w-full h-24 border-2 border-dashed border-[#E8ECF0] rounded-lg cursor-pointer hover:border-[#F97316] transition-colors overflow-hidden relative"
                  >
                    {newInward.personPhotoUrl ? (
                      <div className="relative w-full h-full group">
                        <img
                          src={newInward.personPhotoUrl}
                          className="w-full h-full object-cover"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setPreviewImage(newInward.personPhotoUrl!);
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
                            setNewInward(prev => ({ ...prev, personPhotoUrl: "" }));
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
                  setSearchItem("");
                  setErrors({});
                  setNewInward(INITIAL_INWARD);
                }} 
              />
              <Btn
                label={loading ? "Processing..." : "Confirm Inward"}
                onClick={handleCreate}
                loading={actionLoading}
                color="green"
              />
            </div>
          </div>
        </Modal>
      )}

      {viewModal && (
        <Modal
          title={`Inward Details - ${viewModal.id}`}
          onClose={() => setViewModal(null)}
          wide
        >
          <div className="space-y-8 max-h-[70vh] overflow-y-auto pr-2">
            <section>
              <h3 className="text-xs font-bold text-[#1A1A2E] dark:text-[#F1F5F9] uppercase tracking-widest mb-4 border-b border-gray-100 dark:border-[#334155] pb-2">Basic Information</h3>
              <div className="grid grid-cols-2 gap-y-4 gap-x-6">
                <div><p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">Inward ID</p><p className="text-sm text-gray-700 dark:text-[#CBD5E1] font-mono">{viewModal.id}</p></div>
                <div><p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">Date</p><p className="text-sm text-gray-700 dark:text-[#CBD5E1]">{viewModal.date}</p></div>
                <div><p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">SKU</p><p className="text-sm text-gray-700 dark:text-[#CBD5E1] font-mono">{viewModal.sku}</p></div>
                <div><p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">Item Name</p><p className="text-sm text-gray-700 dark:text-[#CBD5E1]">{viewModal.name}</p></div>
                <div><p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">Quantity</p><p className="text-sm font-bold text-emerald-600 dark:text-emerald-400">+{viewModal.qty} {viewModal.unit}</p></div>
                <div><p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">Supplier</p><p className="text-sm text-gray-700 dark:text-[#CBD5E1]">{viewModal.supplier}</p></div>
              </div>
            </section>

            <section>
              <h3 className="text-xs font-bold text-[#1A1A2E] dark:text-[#F1F5F9] uppercase tracking-widest mb-4 border-b border-gray-100 dark:border-[#334155] pb-2">Document & Type</h3>
              <div className="grid grid-cols-2 gap-y-4 gap-x-6">
                <div><p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">Challan No.</p><p className="text-sm text-gray-700 dark:text-[#CBD5E1]">{viewModal.challanNo}</p></div>
                <div><p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">MR No.</p><p className="text-sm text-gray-700 dark:text-[#CBD5E1]">{viewModal.mrNo}</p></div>
                <div><p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">Type</p>
                  <span className={`text-[11px] font-bold px-2 py-1 rounded-full ${viewModal.type === "GRN" ? "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400" : "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400"}`}>
                    {viewModal.type}
                  </span>
                </div>
                <div><p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">Project</p><p className="text-sm text-gray-700 dark:text-[#CBD5E1]">{viewModal.project || "N/A"}</p></div>
                <div><p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">Category</p><p className="text-sm text-gray-700 dark:text-[#CBD5E1]">{viewModal.category || "N/A"}</p></div>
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
                {viewModal.personPhotoUrl && (
                  <div className="space-y-2">
                    <p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">Person Photo</p>
                    <div className="relative group rounded-xl overflow-hidden border border-[#E8ECF0] dark:border-[#334155] aspect-video bg-gray-50 dark:bg-gray-800/50">
                      <img src={viewModal.personPhotoUrl} className="w-full h-full object-contain" referrerPolicy="no-referrer" />
                      <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity cursor-pointer" onClick={() => setPreviewImage(viewModal.personPhotoUrl!)}>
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
          title="Delete Inward Record"
          message="Are you sure you want to delete this inward record? This action cannot be undone."
          onConfirm={confirmDelete}
          onCancel={() => setDeleteConfirm(null)}
          loading={actionLoading}
        />
      )}
    </div>
  );
};
