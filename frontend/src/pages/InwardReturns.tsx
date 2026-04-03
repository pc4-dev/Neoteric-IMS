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
import { Plus, Search, Download, Eye, Upload, X } from "lucide-react";
import { InwardReturn } from "../types";
import { genId, todayStr } from "../utils";
import * as XLSX from 'xlsx';

export const InwardReturns = () => {
  const {
    inwardReturns,
    addInwardReturn,
    updateInwardReturn,
    deleteInwardReturn,
    inventory,
    updateInventory,
    role,
    fetchResource,
    uploadImage,
    loading,
    actionLoading
  } = useAppStore();

  useEffect(() => {
    fetchResource('inward-returns', 1);
  }, [fetchResource]);

  const [modal, setModal] = useState(false);
  const [viewModal, setViewModal] = useState<InwardReturn | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [uploading, setUploading] = useState<Record<string, boolean>>({});
  const [newReturn, setNewReturn] = useState<Partial<InwardReturn & { currentStock?: number }>>({
    sku: "",
    name: "",
    qty: 0,
    unit: "",
    condition: "Good",
    supplierName: "",
    remarks: "",
    handoverTo: "",
    receivingDate: todayStr(),
    issueDate: todayStr(),
    inType: "Return",
    challanNo: "",
    poNo: "",
    challanPhotoUrl: "",
    materialPhotoUrl: "",
  });

  const validateForm = (data: any) => {
    const newErrors: Record<string, string> = {};
    if (!data.sku) newErrors.sku = "Item selection is required";
    if (!data.qty || data.qty <= 0) newErrors.qty = "Valid quantity is required";
    if (!data.supplierName) newErrors.supplierName = "Supplier Name is required";
    if (!data.receivingDate) newErrors.receivingDate = "Receiving Date is required";
    if (!data.challanNo) newErrors.challanNo = "Challan No. is required";
    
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
        const original = inwardReturns.find(r => r.id === editingId);
        if (original) {
          // Adjust inventory
          const oldInv = inventory.find(i => i.sku === original.sku);
          const newInv = inventory.find(i => i.sku === newReturn.sku);

          if (original.sku === newReturn.sku) {
            // Same item, different quantity
            if (oldInv) {
              const qtyDiff = Number(newReturn.qty!) - original.qty;
              // For Inward Return, we SUBTRACT from inventory.
              // If new qty is larger, we subtract MORE.
              await updateInventory(original.sku, {
                liveStock: Math.max(0, oldInv.liveStock - qtyDiff)
              });
            }
          } else {
            // Different item
            if (oldInv) {
              // Add back original qty to old item
              await updateInventory(original.sku, {
                liveStock: oldInv.liveStock + original.qty
              });
            }
            if (newInv) {
              // Subtract new qty from new item
              await updateInventory(newReturn.sku!, {
                liveStock: Math.max(0, newInv.liveStock - Number(newReturn.qty!))
              });
            }
          }

          await updateInwardReturn(editingId, {
            sku: newReturn.sku,
            name: newReturn.name,
            qty: Number(newReturn.qty),
            unit: newReturn.unit,
            condition: newReturn.condition as any,
            supplierName: newReturn.supplierName,
            remarks: newReturn.remarks,
            handoverTo: newReturn.handoverTo,
            receivingDate: newReturn.receivingDate,
            issueDate: newReturn.issueDate,
            inType: newReturn.inType,
            challanNo: newReturn.challanNo,
            poNo: newReturn.poNo,
            challanPhotoUrl: newReturn.challanPhotoUrl,
            materialPhotoUrl: newReturn.materialPhotoUrl,
          });
        }
      } else {
        const maxIdNum = inwardReturns.reduce((max, ret) => {
          const parts = ret.id.split("-");
          const num = parseInt(parts[parts.length - 1] || "0");
          return num > max ? num : max;
        }, 0);

        const ret: InwardReturn = {
          id: genId("IR", maxIdNum),
          sku: newReturn.sku!,
          name: newReturn.name!,
          qty: Number(newReturn.qty!),
          unit: newReturn.unit!,
          date: todayStr(),
          receivingDate: newReturn.receivingDate || todayStr(),
          issueDate: newReturn.issueDate || todayStr(),
          inType: newReturn.inType || "Return",
          challanNo: newReturn.challanNo!,
          poNo: newReturn.poNo,
          condition: newReturn.condition as any,
          supplierName: newReturn.supplierName!,
          remarks: newReturn.remarks,
          handoverTo: newReturn.handoverTo,
          challanPhotoUrl: newReturn.challanPhotoUrl,
          materialPhotoUrl: newReturn.materialPhotoUrl,
        };

        await addInwardReturn(ret);

        // Subtract from inventory as requested
        const inv = inventory.find((i) => i.sku === ret.sku);
        if (inv) {
          await updateInventory(ret.sku, {
            liveStock: Math.max(0, inv.liveStock - ret.qty),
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
        supplierName: "",
        remarks: "",
        handoverTo: "",
        receivingDate: todayStr(),
        issueDate: todayStr(),
        inType: "Return",
        challanNo: "",
        poNo: "",
        challanPhotoUrl: "",
        materialPhotoUrl: "",
      });
      setErrors({});
    } catch (error: any) {
      alert(`Failed to process inward return: ${error.message}`);
    }
  };

  const confirmDelete = async () => {
    if (deleteConfirm) {
      try {
        const recordToDelete = inwardReturns.find(r => r.id === deleteConfirm);
        if (recordToDelete) {
          const inv = inventory.find(i => i.sku === recordToDelete.sku);
          if (inv) {
            await updateInventory(recordToDelete.sku, {
              liveStock: inv.liveStock + recordToDelete.qty
            });
          }
        }
        await deleteInwardReturn(deleteConfirm);
        setDeleteConfirm(null);
      } catch (error: any) {
        alert(`Failed to delete: ${error.message}`);
      }
    }
  };

  const handleEdit = (ret: InwardReturn) => {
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
      currentStock: item.liveStock
    });
    setSearchItem("");
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, field: 'challanPhotoUrl' | 'materialPhotoUrl') => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(prev => ({ ...prev, [field]: true }));
    try {
      const res = await uploadImage(file);
      setNewReturn(prev => ({ ...prev, [field]: res.url }));
    } catch (error: any) {
      alert(`Upload failed: ${error.message}`);
    } finally {
      setUploading(prev => ({ ...prev, [field]: false }));
    }
  };

  const exportToExcel = () => {
    const data = inwardReturns.map(ret => ({
      ID: ret.id,
      "Creation Date": ret.date,
      "Receiving Date": ret.receivingDate,
      "Issue Date": ret.issueDate,
      "Supplier Name": ret.supplierName,
      "Challan No.": ret.challanNo,
      "PO No.": ret.poNo,
      "In Type": ret.inType,
      SKU: ret.sku,
      Item: ret.name,
      Qty: ret.qty,
      Unit: ret.unit,
      Condition: ret.condition,
      "Handover To": ret.handoverTo,
      Remarks: ret.remarks
    }));
    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Inward Returns");
    XLSX.writeFile(workbook, `Inward_Returns_${todayStr()}.xlsx`);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inward Returns"
        sub="Manage material returns to vendors (Subtracts from Inventory)"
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
                label="New Inward Return"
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
                    supplierName: "",
                    remarks: "",
                    handoverTo: "",
                    receivingDate: todayStr(),
                    issueDate: todayStr(),
                    inType: "Return",
                    challanNo: "",
                    poNo: "",
                    challanPhotoUrl: "",
                    materialPhotoUrl: "",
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
                  Date
                </th>
                <th className="px-4 py-3 text-[11px] font-bold text-[#6B7280] uppercase tracking-wider">
                  Supplier Name
                </th>
                <th className="px-4 py-3 text-[11px] font-bold text-[#6B7280] uppercase tracking-wider">
                  Challan No.
                </th>
                <th className="px-4 py-3 text-[11px] font-bold text-[#6B7280] uppercase tracking-wider">
                  Item
                </th>
                <th className="px-4 py-3 text-[11px] font-bold text-[#6B7280] uppercase tracking-wider text-right">
                  Qty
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
                inwardReturns.map((ret) => (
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
                        <span className="text-[13px] font-medium text-[#1A1A2E]">{ret.date}</span>
                        <span className="text-[11px] text-[#6B7280] font-mono">ID: {ret.id}</span>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex flex-col gap-1">
                        <span className="text-[13px] font-medium text-[#1A1A2E]">{ret.supplierName}</span>
                        <span className="text-[11px] text-[#6B7280] font-mono">CH: {ret.challanNo}</span>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-right">
                      <div className="flex flex-col items-end">
                        <span className="text-[13px] font-bold text-red-600">-{ret.qty} {ret.unit}</span>
                        <span className="text-[10px] text-gray-400 uppercase font-bold tracking-wider">Return Qty</span>
                      </div>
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
              {inwardReturns.length === 0 && !loading && (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-8 text-center text-gray-500 text-[13px]"
                  >
                    No inward returns recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {modal && (
        <Modal 
          title={isEditing ? `Edit Inward Return (${editingId})` : "New Inward Return"} 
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
                      i.name.toLowerCase().includes(searchItem.toLowerCase()) ||
                      i.sku.toLowerCase().includes(searchItem.toLowerCase())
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
              <div className="grid grid-cols-2 gap-4 p-3 bg-gray-50 border border-[#E8ECF0] rounded-lg mb-4">
                <div>
                  <p className="text-[10px] font-bold text-[#6B7280] uppercase">Selected Item</p>
                  <p className="text-[13px] font-medium text-[#1A1A2E] mt-1">{newReturn.name} ({newReturn.sku})</p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-bold text-[#6B7280] uppercase">Available Stock</p>
                  <p className="text-[13px] font-bold text-[#F97316] mt-1">{newReturn.currentStock} {newReturn.unit}</p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field
                label="Receiving Date"
                type="date"
                value={newReturn.receivingDate}
                onChange={(e: any) => setNewReturn({ ...newReturn, receivingDate: e.target.value })}
                required
                error={errors.receivingDate}
              />
              <Field
                label="Issue Date"
                type="date"
                value={newReturn.issueDate}
                onChange={(e: any) => setNewReturn({ ...newReturn, issueDate: e.target.value })}
              />
            </div>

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
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field
                label="In Type"
                value={newReturn.inType}
                onChange={(e: any) => setNewReturn({ ...newReturn, inType: e.target.value })}
              />
              <Field
                label="Challan/Invoice No."
                value={newReturn.challanNo}
                onChange={(e: any) => setNewReturn({ ...newReturn, challanNo: e.target.value })}
                required
                error={errors.challanNo}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field
                label="PO No."
                value={newReturn.poNo}
                onChange={(e: any) => setNewReturn({ ...newReturn, poNo: e.target.value })}
              />
              <Field
                label="Supplier Name"
                value={newReturn.supplierName}
                onChange={(e: any) =>
                  setNewReturn({ ...newReturn, supplierName: e.target.value })
                }
                required
                error={errors.supplierName}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field
                label="Handover To"
                value={newReturn.handoverTo}
                onChange={(e: any) =>
                  setNewReturn({ ...newReturn, handoverTo: e.target.value })
                }
              />
              <Field
                label="Remarks"
                value={newReturn.remarks}
                onChange={(e: any) =>
                  setNewReturn({ ...newReturn, remarks: e.target.value })
                }
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="block text-[11px] font-bold text-[#6B7280] uppercase tracking-wider">
                  Challan/Invoice Image
                </label>
                <div className="flex items-center gap-4">
                  {newReturn.challanPhotoUrl ? (
                    <div className="relative w-20 h-20 border rounded-lg overflow-hidden group">
                      <img src={newReturn.challanPhotoUrl} alt="Challan" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                      <button 
                        onClick={() => setNewReturn({ ...newReturn, challanPhotoUrl: "" })}
                        className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    <label className="w-20 h-20 border-2 border-dashed border-gray-200 rounded-lg flex flex-col items-center justify-center cursor-pointer hover:border-[#F97316] transition-colors">
                      <Upload className={`w-5 h-5 ${uploading.challanPhotoUrl ? "animate-bounce text-[#F97316]" : "text-gray-400"}`} />
                      <span className="text-[10px] text-gray-500 mt-1">Upload</span>
                      <input type="file" className="hidden" onChange={(e) => handleFileUpload(e, 'challanPhotoUrl')} accept="image/*" />
                    </label>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-[11px] font-bold text-[#6B7280] uppercase tracking-wider">
                  Material Image
                </label>
                <div className="flex items-center gap-4">
                  {newReturn.materialPhotoUrl ? (
                    <div className="relative w-20 h-20 border rounded-lg overflow-hidden group">
                      <img src={newReturn.materialPhotoUrl} alt="Material" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                      <button 
                        onClick={() => setNewReturn({ ...newReturn, materialPhotoUrl: "" })}
                        className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    <label className="w-20 h-20 border-2 border-dashed border-gray-200 rounded-lg flex flex-col items-center justify-center cursor-pointer hover:border-[#F97316] transition-colors">
                      <Upload className={`w-5 h-5 ${uploading.materialPhotoUrl ? "animate-bounce text-[#F97316]" : "text-gray-400"}`} />
                      <span className="text-[10px] text-gray-500 mt-1">Upload</span>
                      <input type="file" className="hidden" onChange={(e) => handleFileUpload(e, 'materialPhotoUrl')} accept="image/*" />
                    </label>
                  )}
                </div>
              </div>
            </div>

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
          title={`Inward Return Details - ${viewModal.id}`}
          onClose={() => setViewModal(null)}
          wide
        >
          <div className="space-y-8 max-h-[70vh] overflow-y-auto pr-2">
            <section>
              <h3 className="text-xs font-bold text-[#1A1A2E] dark:text-[#F1F5F9] uppercase tracking-widest mb-4 border-b border-gray-100 dark:border-[#334155] pb-2">Basic Information</h3>
              <div className="grid grid-cols-2 gap-y-4 gap-x-6">
                <div><p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">Return ID</p><p className="text-sm text-gray-700 dark:text-[#CBD5E1] font-mono">{viewModal.id}</p></div>
                <div><p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">Creation Date</p><p className="text-sm text-gray-700 dark:text-[#CBD5E1]">{viewModal.date}</p></div>
                <div><p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">Receiving Date</p><p className="text-sm text-gray-700 dark:text-[#CBD5E1]">{viewModal.receivingDate}</p></div>
                <div><p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">Issue Date</p><p className="text-sm text-gray-700 dark:text-[#CBD5E1]">{viewModal.issueDate || "N/A"}</p></div>
                <div><p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">SKU</p><p className="text-sm text-gray-700 dark:text-[#CBD5E1] font-mono">{viewModal.sku}</p></div>
                <div><p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">Item Name</p><p className="text-sm text-gray-700 dark:text-[#CBD5E1]">{viewModal.name}</p></div>
                <div><p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">Quantity</p><p className="text-sm font-bold text-red-600 dark:text-red-400">-{viewModal.qty} {viewModal.unit}</p></div>
                <div><p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">Supplier Name</p><p className="text-sm text-gray-700 dark:text-[#CBD5E1]">{viewModal.supplierName}</p></div>
              </div>
            </section>

            <section>
              <h3 className="text-xs font-bold text-[#1A1A2E] dark:text-[#F1F5F9] uppercase tracking-widest mb-4 border-b border-gray-100 dark:border-[#334155] pb-2">Document & Condition</h3>
              <div className="grid grid-cols-2 gap-y-4 gap-x-6">
                <div><p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">Challan No.</p><p className="text-sm text-gray-700 dark:text-[#CBD5E1]">{viewModal.challanNo}</p></div>
                <div><p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">PO No.</p><p className="text-sm text-gray-700 dark:text-[#CBD5E1]">{viewModal.poNo || "N/A"}</p></div>
                <div><p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">In Type</p><p className="text-sm text-gray-700 dark:text-[#CBD5E1]">{viewModal.inType}</p></div>
                <div><p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">Condition</p><StatusBadge status={viewModal.condition} /></div>
                <div><p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">Handover To</p><p className="text-sm text-gray-700 dark:text-[#CBD5E1]">{viewModal.handoverTo || "N/A"}</p></div>
                <div className="col-span-2"><p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">Remarks</p><p className="text-sm text-gray-700 dark:text-[#CBD5E1]">{viewModal.remarks || "No remarks"}</p></div>
              </div>
            </section>

            <section>
              <h3 className="text-xs font-bold text-[#1A1A2E] dark:text-[#F1F5F9] uppercase tracking-widest mb-4 border-b border-gray-100 dark:border-[#334155] pb-2">Uploaded Images</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">Challan/Invoice Image</p>
                  {viewModal.challanPhotoUrl ? (
                    <div className="relative group rounded-xl overflow-hidden border border-[#E8ECF0] dark:border-[#334155] aspect-video bg-gray-50 dark:bg-gray-800/50">
                      <img src={viewModal.challanPhotoUrl} alt="Challan" className="w-full h-full object-contain" referrerPolicy="no-referrer" />
                      <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity cursor-pointer" onClick={() => setPreviewImage(viewModal.challanPhotoUrl!)}>
                        <Search className="w-6 h-6 text-white" />
                      </div>
                    </div>
                  ) : (
                    <div className="border border-dashed border-[#E8ECF0] dark:border-[#334155] rounded-xl p-8 text-center text-gray-400 dark:text-[#64748B] text-xs">
                      No challan image uploaded
                    </div>
                  )}
                </div>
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
          title="Delete Inward Return"
          message="Are you sure you want to delete this return record? This action cannot be undone."
          onConfirm={confirmDelete}
          onClose={() => setDeleteConfirm(null)}
          loading={actionLoading}
        />
      )}
    </div>
  );
};
