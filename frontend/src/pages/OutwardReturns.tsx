import React, { useState, useEffect } from "react";
import { useAppStore } from "../store";
import {
  PageHeader,
  Card,
  StatusBadge,
  Btn,
  Modal,
  Field,
  SField,
  ConfirmModal,
  Skeleton
} from "../components/ui";
import { Plus, Search, Download, Eye, Camera, Image as ImageIcon } from "lucide-react";
import { OutwardReturn } from "../types";
import { genId, todayStr } from "../utils";
import * as XLSX from 'xlsx';

export const OutwardReturns = () => {
  const {
    outwardReturns,
    addOutwardReturn,
    updateOutwardReturn,
    deleteOutwardReturn,
    inventory,
    updateInventory,
    role,
    fetchResource,
    uploadImage,
    loading,
    actionLoading
  } = useAppStore();

  useEffect(() => {
    fetchResource('outward-returns', 1);
  }, [fetchResource]);

  const [modal, setModal] = useState(false);
  const [viewModal, setViewModal] = useState<OutwardReturn | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [newReturn, setNewReturn] = useState<Partial<OutwardReturn & { currentStock?: number }>>({
    sku: "",
    name: "",
    qty: 0,
    unit: "",
    condition: "Good",
    sourceSite: "",
    remarks: "",
    handoverFrom: "",
    receivedDate: todayStr(),
    materialPhotoUrl: "",
    handoverPhotoUrl: "",
  });

  const validateForm = (data: any) => {
    const newErrors: Record<string, string> = {};
    if (!data.sku) newErrors.sku = "Item selection is required";
    if (!data.qty || data.qty <= 0) newErrors.qty = "Valid quantity is required";
    if (!data.sourceSite) newErrors.sourceSite = "Source Site is required";
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };
  const [searchItem, setSearchItem] = useState("");

  const handleCreate = async () => {
    if (!validateForm(newReturn)) {
      return;
    }

    try {
      if (isEditing && editingId) {
        const original = outwardReturns.find(r => r.id === editingId);
        if (original) {
          // Adjust inventory
          const oldInv = inventory.find(i => i.sku === original.sku);
          const newInv = inventory.find(i => i.sku === newReturn.sku);
          
          if (original.sku === newReturn.sku) {
            // Same item, different quantity
            if (oldInv) {
              const qtyDiff = Number(newReturn.qty!) - original.qty;
              await updateInventory(original.sku, {
                liveStock: oldInv.liveStock + qtyDiff,
                condition: newReturn.condition as any
              });
            }
          } else {
            // Different item
            if (oldInv) {
              await updateInventory(original.sku, {
                liveStock: Math.max(0, oldInv.liveStock - original.qty)
              });
            }
            if (newInv) {
              await updateInventory(newReturn.sku!, {
                liveStock: newInv.liveStock + Number(newReturn.qty!),
                condition: newReturn.condition as any
              });
            }
          }

          await updateOutwardReturn(editingId, {
            sku: newReturn.sku,
            name: newReturn.name,
            qty: Number(newReturn.qty),
            unit: newReturn.unit,
            receivedDate: newReturn.receivedDate,
            condition: newReturn.condition as any,
            sourceSite: newReturn.sourceSite,
            remarks: newReturn.remarks,
            handoverFrom: newReturn.handoverFrom,
            materialPhotoUrl: newReturn.materialPhotoUrl,
            handoverPhotoUrl: newReturn.handoverPhotoUrl,
          });
        }
      } else {
        const maxIdNum = outwardReturns.reduce((max, ret) => {
          const parts = ret.id.split("-");
          const num = parseInt(parts[parts.length - 1] || "0");
          return num > max ? num : max;
        }, 0);

        const ret: OutwardReturn = {
          id: genId("OR", maxIdNum),
          sku: newReturn.sku!,
          name: newReturn.name!,
          qty: Number(newReturn.qty!),
          unit: newReturn.unit!,
          date: todayStr(),
          receivedDate: newReturn.receivedDate || todayStr(),
          condition: newReturn.condition as any,
          sourceSite: newReturn.sourceSite!,
          remarks: newReturn.remarks,
          handoverFrom: newReturn.handoverFrom,
          materialPhotoUrl: newReturn.materialPhotoUrl,
          handoverPhotoUrl: newReturn.handoverPhotoUrl,
        };

        await addOutwardReturn(ret);

        // Add to inventory
        const inv = inventory.find((i) => i.sku === ret.sku);
        if (inv) {
          await updateInventory(ret.sku, {
            liveStock: inv.liveStock + ret.qty,
            condition: ret.condition,
          });
        }
      }

      setModal(false);
      setIsEditing(false);
      setEditingId(null);
      setNewReturn({
        sku: "",
        name: "",
        qty: 0,
        unit: "",
        condition: "Good",
        sourceSite: "",
        remarks: "",
        handoverFrom: "",
        receivedDate: todayStr(),
        materialPhotoUrl: "",
        handoverPhotoUrl: "",
      });
      setErrors({});
    } catch (error: any) {
      alert(`Failed to process outward return: ${error.message}`);
    }
  };

  const confirmDelete = async () => {
    if (deleteConfirm) {
      try {
        const recordToDelete = outwardReturns.find(r => r.id === deleteConfirm);
        if (recordToDelete) {
          const inv = inventory.find(i => i.sku === recordToDelete.sku);
          if (inv) {
            await updateInventory(recordToDelete.sku, {
              liveStock: Math.max(0, inv.liveStock - recordToDelete.qty)
            });
          }
        }
        await deleteOutwardReturn(deleteConfirm);
        setDeleteConfirm(null);
      } catch (error: any) {
        alert(`Failed to delete: ${error.message}`);
      }
    }
  };

  const handleEdit = (ret: OutwardReturn) => {
    const inv = inventory.find(i => i.sku === ret.sku);
    setNewReturn({
      ...ret,
      currentStock: inv?.liveStock || 0
    });
    setEditingId(ret.id);
    setIsEditing(true);
    setModal(true);
  };

  const selectItem = (item: any) => {
    setNewReturn({
      ...newReturn,
      sku: item.sku,
      name: item.name,
      unit: item.unit,
      currentStock: item.liveStock,
    });
    setSearchItem("");
  };

  const handlePhoto = async (e: React.ChangeEvent<HTMLInputElement>, field: 'materialPhotoUrl' | 'handoverPhotoUrl') => {
    const file = e.target.files?.[0];
    if (file) {
      try {
        const { url } = await uploadImage(file);
        setNewReturn(prev => ({ ...prev, [field]: url }));
      } catch (error: any) {
        alert(`Failed to upload image: ${error.message}`);
      }
    }
  };

  const exportToExcel = () => {
    const worksheet = XLSX.utils.json_to_sheet(outwardReturns);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Outward Returns");
    XLSX.writeFile(workbook, `Outward_Returns_${todayStr()}.xlsx`);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Outward Returns"
        sub="Manage material returns from site (Adds to Inventory)"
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
                label="New Outward Return"
                icon={Plus}
                onClick={() => {
                  setIsEditing(false);
                  setEditingId(null);
                  setNewReturn({
                    sku: "",
                    name: "",
                    qty: 0,
                    unit: "",
                    condition: "Good",
                    sourceSite: "",
                    remarks: "",
                    handoverFrom: "",
                    receivedDate: todayStr(),
                    materialPhotoUrl: "",
                    handoverPhotoUrl: "",
                  });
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
                  ID
                </th>
                <th className="px-4 py-3 text-[11px] font-bold text-[#6B7280] uppercase tracking-wider">
                  Received Date
                </th>
                <th className="px-4 py-3 text-[11px] font-bold text-[#6B7280] uppercase tracking-wider">
                  Source Site
                </th>
                <th className="px-4 py-3 text-[11px] font-bold text-[#6B7280] uppercase tracking-wider">
                  Item
                </th>
                <th className="px-4 py-3 text-[11px] font-bold text-[#6B7280] uppercase tracking-wider text-right">
                  Qty
                </th>
                <th className="px-4 py-3 text-[11px] font-bold text-[#6B7280] uppercase tracking-wider text-right">
                  Current Stock
                </th>
                <th className="px-4 py-3 text-[11px] font-bold text-[#6B7280] uppercase tracking-wider">
                  Condition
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
                outwardReturns.map((ret) => (
                  <tr 
                    key={ret.id} 
                    className="hover:bg-gray-50/50 transition-colors group cursor-pointer"
                    onClick={() => setViewModal(ret)}
                  >
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#1A1A2E] to-[#2A2A4E] flex items-center justify-center text-white font-bold text-sm shadow-sm group-hover:scale-110 transition-transform">
                          {ret.name.substring(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <p className="text-sm font-bold text-[#1A1A2E] leading-tight">{ret.name}</p>
                          <p className="text-[11px] text-[#6B7280] mt-0.5 font-mono">{ret.sku}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex flex-col gap-1">
                        <span className="text-[13px] font-medium text-[#1A1A2E]">{ret.receivedDate || ret.date}</span>
                        <span className="text-[11px] text-[#6B7280] font-mono">ID: {ret.id}</span>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex flex-col gap-1">
                        <span className="text-[13px] font-medium text-[#1A1A2E]">{ret.sourceSite}</span>
                        <span className="text-[11px] text-[#6B7280]">Source Site</span>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-right">
                      <div className="flex flex-col items-end">
                        <span className="text-[13px] font-bold text-[#10B981]">+{ret.qty} {ret.unit}</span>
                        <span className="text-[10px] text-gray-400 uppercase font-bold tracking-wider">Return Qty</span>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-right">
                      <span className="text-[13px] text-gray-500">
                        {inventory.find(i => i.sku === ret.sku)?.liveStock || 0} {ret.unit}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <StatusBadge status={ret.condition} />
                    </td>
                    <td className="px-4 py-4 text-right space-x-2" onClick={(e) => e.stopPropagation()}>
                      <Btn
                        label="View"
                        icon={Eye}
                        small
                        outline
                        onClick={() => setViewModal(ret)}
                      />
                      {["Super Admin", "Director", "Store Incharge"].includes(role || "") && (
                        <Btn
                          label="Edit"
                          small
                          outline
                          onClick={() => handleEdit(ret)}
                        />
                      )}
                      {role === "Super Admin" && (
                        <Btn
                          label="Delete"
                          small
                          outline
                          color="red"
                          onClick={() => setDeleteConfirm(ret.id)}
                        />
                      )}
                    </td>
                  </tr>
                ))
              )}
              {outwardReturns.length === 0 && !loading && (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-8 text-center text-gray-500 text-[13px]"
                  >
                    No outward returns recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {modal && (
        <Modal 
          title={isEditing ? `Edit Outward Return (${editingId})` : "New Outward Return"} 
          onClose={() => {
            setModal(false);
            setIsEditing(false);
            setEditingId(null);
            setErrors({});
          }}
        >
          <div className="space-y-4">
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
                        className="px-4 py-2 hover:bg-gray-50 cursor-pointer text-[13px]"
                      >
                        {i.name} ({i.sku})
                      </div>
                    ))}
                </div>
              )}
            </div>

            {newReturn.sku && (
              <div className="p-3 bg-gray-50 border border-[#E8ECF0] rounded-lg mb-4 flex justify-between items-center">
                <div>
                  <p className="text-[11px] font-bold text-[#6B7280] uppercase">
                    Selected Item
                  </p>
                  <p className="text-[13px] font-medium text-[#1A1A2E] mt-1">
                    {newReturn.name} ({newReturn.sku})
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] font-bold text-[#6B7280] uppercase">
                    Available Stock
                  </p>
                  <p className="text-[13px] font-bold text-blue-600 mt-1">
                    {newReturn.currentStock} {newReturn.unit}
                  </p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field
                label="Quantity"
                type="number"
                value={newReturn.qty}
                onChange={(e: any) =>
                  setNewReturn({ ...newReturn, qty: e.target.value })
                }
                required
                error={errors.qty}
              />
              <Field
                label="Received Date"
                type="date"
                value={newReturn.receivedDate}
                onChange={(e: any) =>
                  setNewReturn({ ...newReturn, receivedDate: e.target.value })
                }
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <SField
                label="Condition"
                value={newReturn.condition}
                onChange={(e: any) =>
                  setNewReturn({ ...newReturn, condition: e.target.value })
                }
                options={["New", "Good", "Needs Repair", "Damaged"]}
                required
                error={errors.condition}
              />
              <Field
                label="Source Site"
                value={newReturn.sourceSite}
                onChange={(e: any) =>
                  setNewReturn({ ...newReturn, sourceSite: e.target.value })
                }
                required
                error={errors.sourceSite}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="block text-[11px] font-bold text-[#6B7280] uppercase tracking-wider">
                  Material Photo
                </label>
                <div className="flex items-center gap-2">
                  <label className="flex-1 flex items-center justify-center gap-2 px-4 py-2 border-2 border-dashed border-[#E8ECF0] rounded-lg cursor-pointer hover:bg-gray-50 transition-colors">
                    <Camera className="w-4 h-4 text-gray-400" />
                    <span className="text-[13px] text-gray-500">
                      {newReturn.materialPhotoUrl ? "Change Photo" : "Upload Photo"}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handlePhoto(e, 'materialPhotoUrl')}
                    />
                  </label>
                  {newReturn.materialPhotoUrl && (
                    <div className="w-10 h-10 rounded-lg border border-[#E8ECF0] overflow-hidden bg-gray-100">
                      <img src={newReturn.materialPhotoUrl} alt="Material" className="w-full h-full object-cover" />
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-bold text-[#6B7280] uppercase tracking-wider">
                  Handover Person Photo
                </label>
                <div className="flex items-center gap-2">
                  <label className="flex-1 flex items-center justify-center gap-2 px-4 py-2 border-2 border-dashed border-[#E8ECF0] rounded-lg cursor-pointer hover:bg-gray-50 transition-colors">
                    <Camera className="w-4 h-4 text-gray-400" />
                    <span className="text-[13px] text-gray-500">
                      {newReturn.handoverPhotoUrl ? "Change Photo" : "Upload Photo"}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handlePhoto(e, 'handoverPhotoUrl')}
                    />
                  </label>
                  {newReturn.handoverPhotoUrl && (
                    <div className="w-10 h-10 rounded-lg border border-[#E8ECF0] overflow-hidden bg-gray-100">
                      <img src={newReturn.handoverPhotoUrl} alt="Handover" className="w-full h-full object-cover" />
                    </div>
                  )}
                </div>
              </div>
            </div>
            <Field
              label="Handover From"
              value={newReturn.handoverFrom}
              onChange={(e: any) =>
                setNewReturn({ ...newReturn, handoverFrom: e.target.value })
              }
            />
            <Field
              label="Remarks"
              value={newReturn.remarks}
              onChange={(e: any) =>
                setNewReturn({ ...newReturn, remarks: e.target.value })
              }
            />

            <div className="flex justify-end gap-2 mt-6">
              <Btn label="Cancel" outline onClick={() => {
                setModal(false);
                setIsEditing(false);
                setEditingId(null);
                setErrors({});
              }} />
              <Btn
                label={isEditing ? "Update Return" : "Create Return"}
                onClick={handleCreate}
                loading={actionLoading}
              />
            </div>
          </div>
        </Modal>
      )}

      {viewModal && (
        <Modal
          title={`Outward Return Details - ${viewModal.id}`}
          onClose={() => setViewModal(null)}
          wide
        >
          <div className="space-y-8 max-h-[70vh] overflow-y-auto pr-2">
            <section>
              <h3 className="text-xs font-bold text-[#1A1A2E] dark:text-[#F1F5F9] uppercase tracking-widest mb-4 border-b border-gray-100 dark:border-[#334155] pb-2">Basic Information</h3>
              <div className="grid grid-cols-2 gap-y-4 gap-x-6">
                <div><p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">Return ID</p><p className="text-sm text-gray-700 dark:text-[#CBD5E1] font-mono">{viewModal.id}</p></div>
                <div><p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">Creation Date</p><p className="text-sm text-gray-700 dark:text-[#CBD5E1]">{viewModal.date}</p></div>
                <div><p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">Received Date</p><p className="text-sm text-gray-700 dark:text-[#CBD5E1]">{viewModal.receivedDate || viewModal.date}</p></div>
                <div><p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">SKU</p><p className="text-sm text-gray-700 dark:text-[#CBD5E1] font-mono">{viewModal.sku}</p></div>
                <div><p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">Item Name</p><p className="text-sm text-gray-700 dark:text-[#CBD5E1]">{viewModal.name}</p></div>
                <div><p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">Quantity</p><p className="text-sm font-bold text-emerald-600 dark:text-emerald-400">+{viewModal.qty} {viewModal.unit}</p></div>
              </div>
            </section>

            <section>
              <h3 className="text-xs font-bold text-[#1A1A2E] dark:text-[#F1F5F9] uppercase tracking-widest mb-4 border-b border-gray-100 dark:border-[#334155] pb-2">Source & Handover</h3>
              <div className="grid grid-cols-2 gap-y-4 gap-x-6">
                <div><p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">Source Site</p><p className="text-sm text-gray-700 dark:text-[#CBD5E1]">{viewModal.sourceSite}</p></div>
                <div><p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">Condition</p><StatusBadge status={viewModal.condition} /></div>
                <div><p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">Handover From</p><p className="text-sm text-gray-700 dark:text-[#CBD5E1]">{viewModal.handoverFrom || "N/A"}</p></div>
                <div className="col-span-2"><p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">Remarks</p><p className="text-sm text-gray-700 dark:text-[#CBD5E1]">{viewModal.remarks || "No remarks"}</p></div>
              </div>
            </section>

            <section>
              <h3 className="text-xs font-bold text-[#1A1A2E] dark:text-[#F1F5F9] uppercase tracking-widest mb-4 border-b border-gray-100 dark:border-[#334155] pb-2">Uploaded Images</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">Material Image</p>
                  {viewModal.materialPhotoUrl ? (
                    <div className="relative group rounded-xl overflow-hidden border border-[#E8ECF0] dark:border-[#334155] aspect-video bg-gray-50 dark:bg-gray-800/50">
                      <img src={viewModal.materialPhotoUrl} alt="Material" className="w-full h-full object-contain" referrerPolicy="no-referrer" />
                      <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity cursor-pointer" onClick={() => setPreviewImage(viewModal.materialPhotoUrl!)}>
                        <Search className="w-6 h-6 text-white" />
                      </div>
                    </div>
                  ) : (
                    <div className="border border-dashed border-[#E8ECF0] dark:border-[#334155] rounded-xl p-8 text-center text-gray-400 dark:text-[#64748B] text-xs">
                      No material image uploaded
                    </div>
                  )}
                </div>
                <div className="space-y-2">
                  <p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">Handover Person Image</p>
                  {viewModal.handoverPhotoUrl ? (
                    <div className="relative group rounded-xl overflow-hidden border border-[#E8ECF0] dark:border-[#334155] aspect-video bg-gray-50 dark:bg-gray-800/50">
                      <img src={viewModal.handoverPhotoUrl} alt="Handover" className="w-full h-full object-contain" referrerPolicy="no-referrer" />
                      <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity cursor-pointer" onClick={() => setPreviewImage(viewModal.handoverPhotoUrl!)}>
                        <Search className="w-6 h-6 text-white" />
                      </div>
                    </div>
                  ) : (
                    <div className="border border-dashed border-[#E8ECF0] dark:border-[#334155] rounded-xl p-8 text-center text-gray-400 dark:text-[#64748B] text-xs">
                      No handover image uploaded
                    </div>
                  )}
                </div>
              </div>
            </section>
          </div>
          <div className="flex justify-end mt-8 pt-6 border-t border-gray-100 dark:border-[#334155]">
            <Btn label="Close" outline onClick={() => setViewModal(null)} />
          </div>
        </Modal>
      )}

      {deleteConfirm && (
        <ConfirmModal
          title="Delete Outward Return"
          message="Are you sure you want to delete this return record? This action cannot be undone."
          onConfirm={confirmDelete}
          onClose={() => setDeleteConfirm(null)}
          loading={actionLoading}
        />
      )}
    </div>
  );
};
