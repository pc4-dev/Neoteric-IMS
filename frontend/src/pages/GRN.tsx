import React, { useState, useCallback, useEffect } from "react";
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
  ConfirmModal,
  Skeleton,
} from "../components/ui";
import { Plus, Camera, FileUp, X, Download, Eye } from "lucide-react";
import { GRN, GRNItem, Inward } from "../types";
import { genId, todayStr } from "../utils";
import * as XLSX from 'xlsx';

export const GRNPage = () => {
  const {
    grns,
    grnsPagination,
    fetchResource,
    addGRN,
    updateGRN,
    deleteGRN,
    pos,
    inventory,
    updateInventory,
    addInward,
    role,
    uploadImage,
    loading,
    actionLoading
  } = useAppStore();

  useEffect(() => {
    fetchResource('grn', 1);
  }, [fetchResource]);

  const [modal, setModal] = useState(false);
  const [viewModal, setViewModal] = useState<GRN | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validateForm = (data: any) => {
    const newErrors: Record<string, string> = {};
    if (!data.poId) newErrors.poId = "PO selection is required";
    if (!data.challan) newErrors.challan = "Challan/Invoice No. is required";
    if (!data.mrNo) newErrors.mrNo = "MR No. is required";
    if (!data.docType) newErrors.docType = "Document Type is required";
    if (!data.items || data.items.length === 0) newErrors.items = "At least one item is required";
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };
  const [newGRN, setNewGRN] = useState<Partial<GRN>>({
    poId: "",
    challan: "",
    mrNo: "",
    docType: "Challan",
    items: [],
  });

  const exportToExcel = () => {
    const worksheet = XLSX.utils.json_to_sheet(grns);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "GRNs");
    XLSX.writeFile(workbook, `GRNs_${todayStr()}.xlsx`);
  };

  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  const confirmDelete = async () => {
    if (!deleteConfirm) return;
    try {
      await deleteGRN(deleteConfirm);
      setDeleteConfirm(null);
    } catch (error: any) {
      // Error handled in store
    }
  };

  const handlePageChange = useCallback((page: number) => {
    fetchResource('grn', page);
  }, [fetchResource]);

  const approvedPOs = pos.filter((p) => p.status === "Approved");
  const canEdit = ["Super Admin", "Director", "Store Incharge"].includes(role || "");

  const handlePOSelect = (poId: string) => {
    const po = pos.find((p) => p.id === poId);
    if (!po) return;

    const items: GRNItem[] = po.items.map((i) => ({
      sku: i.sku,
      name: i.name,
      ordered: i.qty,
      received: i.qty,
      variance: 0,
    }));

    setNewGRN({
      ...newGRN,
      poId,
      project: po.project,
      vendor: po.vendor,
      items,
    });
  };

  const handleFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
    field: "materialImageUrl" | "challanImageUrl"
  ) => {
    const file = e.target.files?.[0];
    if (file) {
      try {
        const { url } = await uploadImage(file);
        setNewGRN({ ...newGRN, [field]: url });
      } catch (error: any) {
        alert(`Failed to upload image: ${error.message}`);
      }
    }
  };

  const updateItem = (index: number, received: number) => {
    const items = [...(newGRN.items || [])];
    const item = { ...items[index], received };
    item.variance = item.received - item.ordered;
    items[index] = item;
    setNewGRN({ ...newGRN, items });
  };

  const handleCreate = async () => {
    if (!validateForm(newGRN)) {
      return;
    }

    if (isEditing && newGRN.id) {
      try {
        await updateGRN(newGRN.id, newGRN);
        setModal(false);
        setNewGRN({
          poId: "",
          challan: "",
          mrNo: "",
          docType: "Challan",
          items: [],
        });
        setIsEditing(false);
        setErrors({});
      } catch (error: any) {
        alert(`Failed to update GRN: ${error.message}`);
      }
      return;
    }

    // Find the max ID to avoid duplicates
    const maxIdNum = grns.reduce((max, g) => {
      const parts = g.id.split("-");
      const num = parseInt(parts[parts.length - 1] || "0");
      return num > max ? num : max;
    }, 0);

    const grnId = genId("GRN", maxIdNum);
    const grn: GRN = {
      id: grnId,
      poId: newGRN.poId!,
      project: newGRN.project!,
      vendor: newGRN.vendor!,
      date: todayStr(),
      challan: newGRN.challan!,
      mrNo: newGRN.mrNo!,
      docType: newGRN.docType as any,
      items: newGRN.items!,
      status: "Confirmed",
      materialImageUrl: newGRN.materialImageUrl,
      challanImageUrl: newGRN.challanImageUrl,
    };

    try {
      // Create GRN first
      await addGRN(grn);

      // Update inventory and create inward entries
      for (const item of grn.items) {
        const inv = inventory.find((i) => i.sku === item.sku);
        if (inv) {
          await updateInventory(item.sku, {
            liveStock: inv.liveStock + item.received,
          });
        }

        await addInward({
          id: `INW-${Date.now()}-${item.sku}`,
          sku: item.sku,
          name: item.name,
          qty: item.received,
          unit: inv?.unit || "NOS",
          date: grn.date,
          challanNo: grn.challan,
          mrNo: grn.mrNo,
          supplier: grn.vendor,
          type: "GRN",
          grnRef: grn.id,
          materialPhotoUrl: grn.materialImageUrl,
        });
      }

      setModal(false);
      setNewGRN({
        poId: "",
        challan: "",
        mrNo: "",
        docType: "Challan",
        items: [],
        materialImageUrl: undefined,
        challanImageUrl: undefined,
      });
      setErrors({});
    } catch (error: any) {
      alert(`Failed to create GRN: ${error.message}`);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Goods Receipt Note (GRN)"
        sub="Receive materials against approved POs"
        actions={
          <div className="flex gap-2">
            <Btn
              label="Export"
              icon={Download}
              outline
              onClick={exportToExcel}
            />
            {canEdit && (
              <Btn
                label="Create GRN"
                icon={Plus}
                onClick={() => {
                  setNewGRN({
                    poId: "",
                    challan: "",
                    mrNo: "",
                    docType: "Challan",
                    items: [],
                  });
                  setIsEditing(false);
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
                  GRN No.
                </th>
                <th className="px-4 py-3 text-[11px] font-bold text-[#6B7280] uppercase tracking-wider">
                  Date
                </th>
                <th className="px-4 py-3 text-[11px] font-bold text-[#6B7280] uppercase tracking-wider">
                  PO Ref
                </th>
                <th className="px-4 py-3 text-[11px] font-bold text-[#6B7280] uppercase tracking-wider">
                  Vendor
                </th>
                <th className="px-4 py-3 text-[11px] font-bold text-[#6B7280] uppercase tracking-wider">
                  Images
                </th>
                <th className="px-4 py-3 text-[11px] font-bold text-[#6B7280] uppercase tracking-wider">
                  Status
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
                    <td colSpan={6} className="px-4 py-4"><Skeleton className="h-12 w-full" /></td>
                  </tr>
                ))
              ) : (
                grns.map((grn) => (
                  <tr 
                    key={grn.id} 
                    className="hover:bg-gray-50/50 transition-colors group cursor-pointer"
                    onClick={() => setViewModal(grn)}
                  >
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#1A1A2E] to-[#2A2A4E] flex items-center justify-center text-white font-bold text-sm shadow-sm group-hover:scale-110 transition-transform">
                          {grn.vendor.substring(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <p className="text-sm font-bold text-[#1A1A2E] leading-tight">{grn.vendor}</p>
                          <p className="text-[11px] text-[#6B7280] mt-0.5 font-mono">{grn.id}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex flex-col gap-1">
                        <span className="text-[13px] font-medium text-[#1A1A2E]">{grn.date}</span>
                        <span className="text-[11px] text-[#6B7280] font-mono">PO: {grn.poId}</span>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex flex-col gap-1">
                        <span className="text-[13px] font-medium text-[#1A1A2E]">{grn.project}</span>
                        <span className="text-[11px] text-[#6B7280]">Challan: {grn.challan}</span>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                        {grn.materialImageUrl && (
                          <div
                            className="w-8 h-8 rounded overflow-hidden border border-gray-200 cursor-pointer hover:opacity-80 transition-opacity"
                            onClick={() => setPreviewImage(grn.materialImageUrl!)}
                          >
                            <img
                              src={grn.materialImageUrl}
                              alt="Material"
                              className="w-full h-full object-cover"
                              referrerPolicy="no-referrer"
                            />
                          </div>
                        )}
                        {grn.challanImageUrl && (
                          <div
                            className="w-8 h-8 rounded overflow-hidden border border-gray-200 cursor-pointer hover:opacity-80 transition-opacity"
                            onClick={() => setPreviewImage(grn.challanImageUrl!)}
                          >
                            <img
                              src={grn.challanImageUrl}
                              alt="Challan"
                              className="w-full h-full object-cover"
                              referrerPolicy="no-referrer"
                            />
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <StatusBadge status={grn.status} />
                    </td>
                    <td className="px-4 py-4 text-right space-x-2" onClick={(e) => e.stopPropagation()}>
                      <Btn
                        label="View"
                        icon={Eye}
                        small
                        outline
                        onClick={() => setViewModal(grn)}
                      />
                      {canEdit && (
                        <>
                          <Btn
                            label="Edit"
                            small
                            outline
                            onClick={() => {
                              setNewGRN(grn);
                              setIsEditing(true);
                              setModal(true);
                            }}
                          />
                          <Btn
                            label="Delete"
                            small
                            outline
                            color="red"
                            onClick={() => setDeleteConfirm(grn.id)}
                          />
                        </>
                      )}
                    </td>
                  </tr>
                ))
              )}
              {grns.length === 0 && !loading && (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-gray-500 text-[13px]"
                  >
                    No GRNs created yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {grnsPagination && (
        <Pagination
          data={grnsPagination}
          onPageChange={handlePageChange}
        />
      )}

      {modal && (
        <Modal
          title={isEditing ? "Edit GRN" : "Create GRN"}
          wide
          onClose={() => {
            setModal(false);
            setErrors({});
          }}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
            <SField
              label="Select Approved PO"
              value={newGRN.poId}
              onChange={(e: any) => handlePOSelect(e.target.value)}
              options={approvedPOs.map((p) => ({
                value: p.id,
                label: `${p.id} - ${p.vendor}`,
              }))}
              required
              error={errors.poId}
            />
            <SField
              label="Document Type"
              value={newGRN.docType}
              onChange={(e: any) =>
                setNewGRN({ ...newGRN, docType: e.target.value })
              }
              options={[
                "Challan",
                "Invoice",
                "Bilty",
                "Gate Pass",
                "Without Challan",
                "Without Gate Pass",
              ]}
              required
              error={errors.docType}
            />
            <Field
              label="Challan / Invoice No."
              value={newGRN.challan}
              onChange={(e: any) =>
                setNewGRN({ ...newGRN, challan: e.target.value })
              }
              required
              error={errors.challan}
            />
            <Field
              label="Material Receipt (MR) No."
              value={newGRN.mrNo}
              onChange={(e: any) =>
                setNewGRN({ ...newGRN, mrNo: e.target.value })
              }
              required
              error={errors.mrNo}
            />
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-[#6B7280] uppercase tracking-wider">
                Material Image
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleFileChange(e, "materialImageUrl")}
                  className="hidden"
                  id="materialImageUrl"
                />
                <label
                  htmlFor="materialImageUrl"
                  className="flex items-center gap-2 px-3 py-2 border border-dashed border-gray-300 rounded-lg cursor-pointer hover:bg-gray-50 transition-colors text-[13px] text-gray-600"
                >
                  <Camera className="w-4 h-4" />
                  {newGRN.materialImageUrl ? "Change Image" : "Upload Material Image"}
                </label>
                {newGRN.materialImageUrl && (
                  <div className="relative w-10 h-10 rounded overflow-hidden border">
                    <img
                      src={newGRN.materialImageUrl}
                      alt="Material"
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                    <button
                      onClick={() =>
                        setNewGRN({ ...newGRN, materialImageUrl: undefined })
                      }
                      className="absolute top-0 right-0 bg-red-500 text-white p-0.5 rounded-bl"
                    >
                      <X className="w-2 h-2" />
                    </button>
                  </div>
                )}
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-[#6B7280] uppercase tracking-wider">
                Challan / Invoice Image
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleFileChange(e, "challanImageUrl")}
                  className="hidden"
                  id="challanImageUrl"
                />
                <label
                  htmlFor="challanImageUrl"
                  className="flex items-center gap-2 px-3 py-2 border border-dashed border-gray-300 rounded-lg cursor-pointer hover:bg-gray-50 transition-colors text-[13px] text-gray-600"
                >
                  <FileUp className="w-4 h-4" />
                  {newGRN.challanImageUrl ? "Change Image" : "Upload Challan Image"}
                </label>
                {newGRN.challanImageUrl && (
                  <div className="relative w-10 h-10 rounded overflow-hidden border">
                    <img
                      src={newGRN.challanImageUrl}
                      alt="Challan"
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                    <button
                      onClick={() =>
                        setNewGRN({ ...newGRN, challanImageUrl: undefined })
                      }
                      className="absolute top-0 right-0 bg-red-500 text-white p-0.5 rounded-bl"
                    >
                      <X className="w-2 h-2" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {newGRN.items && newGRN.items.length > 0 && (
            <div className="mb-6">
              <h3 className="text-[13px] font-bold text-[#1A1A2E] mb-3">
                Receipt Items
              </h3>
              {errors.items && (
                <p className="text-[11px] text-red-500 mb-2">{errors.items}</p>
              )}
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse mb-4">
                  <thead>
                    <tr className="bg-gray-50 border-b border-[#E8ECF0]">
                      <th className="px-2 py-2 text-[11px] font-bold text-[#6B7280] uppercase min-w-[150px]">
                        Item
                      </th>
                      <th className="px-2 py-2 text-[11px] font-bold text-[#6B7280] uppercase text-right w-24">
                        Ordered
                      </th>
                      <th className="px-2 py-2 text-[11px] font-bold text-[#6B7280] uppercase text-right w-24">
                        Received
                      </th>
                      <th className="px-2 py-2 text-[11px] font-bold text-[#6B7280] uppercase text-right w-24">
                        Variance
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8ECF0]">
                    {newGRN.items.map((item, idx) => (
                      <tr key={idx}>
                        <td className="px-2 py-2 text-[13px]">{item.name}</td>
                        <td className="px-2 py-2 text-[13px] font-medium text-right">
                          {item.ordered}
                        </td>
                        <td className="px-2 py-2">
                          <input
                            type="number"
                            value={item.received}
                            onChange={(e) =>
                              updateItem(idx, Number(e.target.value))
                            }
                            className="w-full px-2 py-1 border rounded text-[13px] text-right"
                          />
                        </td>
                        <td
                          className={`px-2 py-2 text-[13px] font-bold text-right ${item.variance > 0 ? "text-blue-500" : item.variance < 0 ? "text-red-500" : "text-gray-500"}`}
                        >
                          {item.variance > 0
                            ? `+${item.variance}`
                            : item.variance}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-4 border-t border-[#E8ECF0]">
            <Btn label="Cancel" outline onClick={() => {
              setModal(false);
              setErrors({});
            }} />
            <Btn
              label={isEditing ? "Update GRN" : "Confirm GRN"}
              onClick={handleCreate}
              loading={actionLoading}
              color="green"
            />
          </div>
        </Modal>
      )}

      {viewModal && (
        <Modal
          title={`GRN Details - ${viewModal.id}`}
          onClose={() => setViewModal(null)}
          wide
        >
          <div className="space-y-8 max-h-[70vh] overflow-y-auto pr-2">
            <section>
              <h3 className="text-xs font-bold text-[#1A1A2E] dark:text-[#F1F5F9] uppercase tracking-widest mb-4 border-b border-gray-100 dark:border-[#334155] pb-2">Basic Information</h3>
              <div className="grid grid-cols-2 gap-y-4 gap-x-6">
                <div><p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">GRN No.</p><p className="text-sm text-gray-700 dark:text-[#CBD5E1] font-mono">{viewModal.id}</p></div>
                <div><p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">Date</p><p className="text-sm text-gray-700 dark:text-[#CBD5E1]">{viewModal.date}</p></div>
                <div><p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">PO Ref</p><p className="text-sm text-gray-700 dark:text-[#CBD5E1] font-mono">{viewModal.poId}</p></div>
                <div><p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">Vendor</p><p className="text-sm text-gray-700 dark:text-[#CBD5E1]">{viewModal.vendor}</p></div>
                <div><p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">Project</p><p className="text-sm text-gray-700 dark:text-[#CBD5E1]">{viewModal.project}</p></div>
                <div><p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">Status</p><StatusBadge status={viewModal.status} /></div>
              </div>
            </section>

            <section>
              <h3 className="text-xs font-bold text-[#1A1A2E] dark:text-[#F1F5F9] uppercase tracking-widest mb-4 border-b border-gray-100 dark:border-[#334155] pb-2">Document Details</h3>
              <div className="grid grid-cols-2 gap-y-4 gap-x-6">
                <div><p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">Challan No.</p><p className="text-sm text-gray-700 dark:text-[#CBD5E1]">{viewModal.challan}</p></div>
                <div><p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">MR No.</p><p className="text-sm text-gray-700 dark:text-[#CBD5E1]">{viewModal.mrNo}</p></div>
              </div>
            </section>

            <section>
              <h3 className="text-xs font-bold text-[#1A1A2E] dark:text-[#F1F5F9] uppercase tracking-widest mb-4 border-b border-gray-100 dark:border-[#334155] pb-2">Receipt Items</h3>
              <div className="border border-[#E8ECF0] dark:border-[#334155] rounded-xl overflow-hidden">
                <table className="w-full text-left text-sm">
                  <thead className="bg-gray-50 dark:bg-gray-800/50 border-b border-[#E8ECF0] dark:border-[#334155]">
                    <tr>
                      <th className="px-4 py-3 font-bold text-gray-600 dark:text-[#94A3B8] text-[11px] uppercase tracking-wider">Item Name</th>
                      <th className="px-4 py-3 font-bold text-gray-600 dark:text-[#94A3B8] text-[11px] uppercase tracking-wider">SKU</th>
                      <th className="px-4 py-3 font-bold text-gray-600 dark:text-[#94A3B8] text-[11px] uppercase tracking-wider text-right">Ordered</th>
                      <th className="px-4 py-3 font-bold text-gray-600 dark:text-[#94A3B8] text-[11px] uppercase tracking-wider text-right">Received</th>
                      <th className="px-4 py-3 font-bold text-gray-600 dark:text-[#94A3B8] text-[11px] uppercase tracking-wider text-right">Variance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8ECF0] dark:divide-[#334155]">
                    {viewModal.items.map((item, idx) => (
                      <tr key={idx} className="hover:bg-gray-50/50 dark:hover:bg-gray-800/30 transition-colors">
                        <td className="px-4 py-3 font-medium text-gray-700 dark:text-[#CBD5E1]">{item.name}</td>
                        <td className="px-4 py-3 font-mono text-xs text-gray-500 dark:text-[#94A3B8]">{item.sku}</td>
                        <td className="px-4 py-3 text-right text-gray-600 dark:text-[#94A3B8]">{item.ordered}</td>
                        <td className="px-4 py-3 text-right font-bold text-gray-700 dark:text-[#CBD5E1]">{item.received}</td>
                        <td className={`px-4 py-3 text-right font-bold ${item.variance > 0 ? "text-blue-600 dark:text-blue-400" : item.variance < 0 ? "text-red-600 dark:text-red-400" : "text-green-600 dark:text-green-400"}`}>
                          {item.variance > 0 ? `+${item.variance}` : item.variance}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section>
              <h3 className="text-xs font-bold text-[#1A1A2E] dark:text-[#F1F5F9] uppercase tracking-widest mb-4 border-b border-gray-100 dark:border-[#334155] pb-2">Uploaded Images</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                {viewModal.materialImageUrl && (
                  <div className="space-y-2">
                    <p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">Material Image</p>
                    <div className="relative group rounded-xl overflow-hidden border border-[#E8ECF0] dark:border-[#334155] aspect-video bg-gray-50 dark:bg-gray-800/50">
                      <img src={viewModal.materialImageUrl} className="w-full h-full object-contain" referrerPolicy="no-referrer" />
                      <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity cursor-pointer" onClick={() => setPreviewImage(viewModal.materialImageUrl!)}>
                        <Eye className="w-6 h-6 text-white" />
                      </div>
                    </div>
                  </div>
                )}
                {viewModal.challanImageUrl && (
                  <div className="space-y-2">
                    <p className="text-[10px] text-gray-400 dark:text-[#94A3B8] uppercase font-bold">Challan Image</p>
                    <div className="relative group rounded-xl overflow-hidden border border-[#E8ECF0] dark:border-[#334155] aspect-video bg-gray-50 dark:bg-gray-800/50">
                      <img src={viewModal.challanImageUrl} className="w-full h-full object-contain" referrerPolicy="no-referrer" />
                      <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity cursor-pointer" onClick={() => setPreviewImage(viewModal.challanImageUrl!)}>
                        <Eye className="w-6 h-6 text-white" />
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
              referrerPolicy="no-referrer"
            />
          </div>
          <div className="flex justify-end mt-4">
            <Btn label="Close" outline onClick={() => setPreviewImage(null)} />
          </div>
        </Modal>
      )}

      {deleteConfirm && (
        <ConfirmModal
          title="Delete GRN Record"
          message="Are you sure you want to delete this GRN record? This action cannot be undone."
          onConfirm={confirmDelete}
          onCancel={() => setDeleteConfirm(null)}
          loading={actionLoading}
        />
      )}
    </div>
  );
};
