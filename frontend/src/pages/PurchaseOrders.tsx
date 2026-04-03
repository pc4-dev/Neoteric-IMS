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
  Skeleton,
  ConfirmModal,
} from "../components/ui";
import {
  Plus,
  Search,
  AlertTriangle,
  X,
  FileText,
  Download,
} from "lucide-react";
import { PurchaseOrder, POLineItem } from "../types";
import { fmtCur, genId, todayStr } from "../utils";
import { PROJECTS } from "../data";
import toast from "react-hot-toast";
import * as XLSX from 'xlsx';

export const PurchaseOrders = () => {
  const { 
    pos, 
    posPagination,
    fetchResource,
    addPO, 
    updatePO, 
    deletePO, 
    role, 
    inventory, 
    vendors, 
    settings,
    loading,
    actionLoading
  } = useAppStore();
  const [modal, setModal] = useState(false);
  const [viewModal, setViewModal] = useState(false);
  const [selectedPO, setSelectedPO] = useState<PurchaseOrder | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const canEdit = ["Super Admin", "Director", "Project Manager"].includes(role || "");

  const validateForm = (data: any) => {
    const newErrors: Record<string, string> = {};
    if (!data.project) newErrors.project = "Project is required";
    if (!data.phase) newErrors.phase = "Phase/Block is required";
    if (!data.milestone) newErrors.milestone = "Milestone is required";
    if (!data.vendor) newErrors.vendor = "Vendor is required";
    if (!data.items || data.items.length === 0) newErrors.items = "At least one item is required";
    
    const hasReusable = data.items?.some((i: any) => {
      const inv = inventory.find((inv) => inv.sku === i.sku);
      return (
        inv &&
        ["Good", "Needs Repair"].includes(inv.condition) &&
        inv.liveStock > 0
      );
    });

    if (hasReusable && !data.justification) {
      newErrors.justification = "Justification is required for ordering items with reusable stock available";
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  useEffect(() => {
    fetchResource('pos', 1);
  }, [fetchResource]);

  const handlePageChange = useCallback((page: number) => {
    fetchResource('pos', page);
  }, [fetchResource]);

  const initialPO: Partial<PurchaseOrder> = {
    project: "",
    phase: "",
    workType: "",
    milestone: "",
    vendor: "",
    items: [],
    justification: "",
    priority: "Normal",
    applicatedArea: "",
    requirementBy: "",
    location: "",
  };

  const [newPO, setNewPO] = useState<Partial<PurchaseOrder>>(initialPO);
  const [searchItem, setSearchItem] = useState("");

  const exportToExcel = () => {
    const worksheet = XLSX.utils.json_to_sheet(pos);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Purchase Orders");
    XLSX.writeFile(workbook, `Purchase_Orders_${todayStr()}.xlsx`);
  };

  const handleCreate = async () => {
    if (!validateForm(newPO)) {
      toast.error("Please fix the errors in the form");
      return;
    }

    const totalValue =
      newPO.items?.reduce((sum, item) => sum + item.totalWithGST, 0) || 0;

    if (isEditing && newPO.id) {
      try {
        await updatePO(newPO.id, {
          ...newPO,
          totalValue,
          status: "Pending L1",
          approvalL1: "Pending",
          approvalL2: "Pending",
        });
        toast.success("Purchase Order updated successfully");
        setModal(false);
        setNewPO(initialPO);
        setIsEditing(false);
        setErrors({});
      } catch (error: any) {
        toast.error(`Failed to update PO: ${error.message}`);
      }
      return;
    }

    // Find the max ID to avoid duplicates
    const maxIdNum = pos.reduce((max, p) => {
      const parts = p.id.split("-");
      const num = parseInt(parts[parts.length - 1] || "0");
      return num > max ? num : max;
    }, 0);

    const po: PurchaseOrder = {
      id: genId("PO", maxIdNum),
      project: newPO.project!,
      phase: newPO.phase!,
      workType: newPO.workType!,
      milestone: newPO.milestone!,
      vendor: newPO.vendor!,
      items: newPO.items!,
      totalValue,
      status: "Pending L1",
      approvalL1: "Pending",
      approvalL2: "Pending",
      justification: newPO.justification,
      createdBy: role!,
      date: todayStr(),
      priority: newPO.priority || "Normal",
      applicatedArea: newPO.applicatedArea,
      requirementBy: newPO.requirementBy,
      location: newPO.location,
    };

      try {
        await addPO(po);
        toast.success("Purchase Order created successfully");
        setModal(false);
        setNewPO(initialPO);
        setErrors({});
      } catch (error: any) {
        toast.error(`Failed to create PO: ${error.message}`);
      }
    };

  const confirmDelete = async () => {
    if (!deleteConfirm) return;
    try {
      await deletePO(deleteConfirm);
      toast.success("Purchase Order deleted successfully");
      setDeleteConfirm(null);
    } catch (error: any) {
      toast.error(`Failed to delete PO: ${error.message}`);
    }
  };

  const handleApproveL1 = async (id: string) => {
    try {
      await updatePO(id, { approvalL1: "Approved", status: "Pending L2" });
      toast.success("L1 Approval successful");
    } catch (error: any) {
      toast.error(`Approval failed: ${error.message}`);
    }
  };

  const handleApproveL2 = async (id: string) => {
    try {
      await updatePO(id, { approvalL2: "Approved", status: "Approved" });
      toast.success("L2 Approval successful");
    } catch (error: any) {
      toast.error(`Approval failed: ${error.message}`);
    }
  };

  const handleCancel = async (id: string) => {
    try {
      await updatePO(id, { status: "Blocked" });
      toast.success("PO cancelled successfully");
    } catch (error: any) {
      toast.error(`Cancellation failed: ${error.message}`);
    }
  };

  const addItem = (invItem: any) => {
    const item: POLineItem = {
      sku: invItem.sku,
      name: invItem.name,
      qty: 1,
      unit: invItem.unit,
      rate: 0,
      gstPct: 18,
      total: 0,
      totalWithGST: 0,
      currentStock: invItem.liveStock,
      category: invItem.category,
      requirementQty: 1,
    };
    setNewPO({ ...newPO, items: [...(newPO.items || []), item] });
    setSearchItem("");
  };

  const updateItem = (index: number, field: string, value: number) => {
    const items = [...(newPO.items || [])];
    const item = { ...items[index], [field]: value };
    item.total = item.qty * item.rate;
    item.totalWithGST = item.total * (1 + item.gstPct / 100);
    items[index] = item;
    setNewPO({ ...newPO, items });
  };

  const removeItem = (index: number) => {
    const items = [...(newPO.items || [])];
    items.splice(index, 1);
    setNewPO({ ...newPO, items });
  };

  const hasReusable = newPO.items?.some((i) => {
    const inv = inventory.find((inv) => inv.sku === i.sku);
    return (
      inv &&
      ["Good", "Needs Repair"].includes(inv.condition) &&
      inv.liveStock > 0
    );
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Purchase Orders"
        sub="Manage and approve POs"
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
                label="Create PO"
                icon={Plus}
                onClick={() => {
                  setNewPO(initialPO);
                  setIsEditing(false);
                  setModal(true);
                }}
              />
            )}
          </div>
        }
      />

      <Card className="p-0 overflow-hidden border-gray-200 dark:border-gray-800">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-200 dark:border-gray-800">
                <th className="px-4 py-3 text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  PO No.
                </th>
                <th className="px-4 py-3 text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Date
                </th>
                <th className="px-4 py-3 text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Items
                </th>
                <th className="px-4 py-3 text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Project
                </th>
                <th className="px-4 py-3 text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Vendor
                </th>
                <th className="px-4 py-3 text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider text-right">
                  Value
                </th>
                <th className="px-4 py-3 text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-4 py-3 text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  L1 (AGM)
                </th>
                <th className="px-4 py-3 text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  L2 (Director)
                </th>
                <th className="px-4 py-3 text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
              {loading && pos.length === 0 ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td className="px-4 py-4"><Skeleton className="h-4 w-16" /></td>
                    <td className="px-4 py-4"><Skeleton className="h-4 w-20" /></td>
                    <td className="px-4 py-4"><Skeleton className="h-4 w-40" /></td>
                    <td className="px-4 py-4"><Skeleton className="h-4 w-24" /></td>
                    <td className="px-4 py-4"><Skeleton className="h-4 w-24" /></td>
                    <td className="px-4 py-4 text-right"><Skeleton className="h-4 w-16 ml-auto" /></td>
                    <td className="px-4 py-4"><Skeleton className="h-6 w-20 rounded-full" /></td>
                    <td className="px-4 py-4"><Skeleton className="h-6 w-16 rounded-full" /></td>
                    <td className="px-4 py-4"><Skeleton className="h-6 w-16 rounded-full" /></td>
                    <td className="px-4 py-4 text-right"><Skeleton className="h-8 w-24 ml-auto" /></td>
                  </tr>
                ))
              ) : pos.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-12 text-center">
                    <div className="flex flex-col items-center gap-2 text-gray-400">
                      <FileText className="w-12 h-12 opacity-20" />
                      <p className="text-sm">No purchase orders found</p>
                    </div>
                  </td>
                </tr>
              ) : (
                pos.map((po) => (
                  <tr key={po.id} className="hover:bg-gray-50/50 dark:hover:bg-gray-800/30 transition-colors">
                    <td className="px-4 py-3 text-[13px] font-medium text-gray-900 dark:text-white">
                      {po.id}
                    </td>
                    <td className="px-4 py-3 text-[13px] text-gray-500 dark:text-gray-400">
                      {po.date}
                    </td>
                    <td className="px-4 py-3 text-[13px] text-gray-500 dark:text-gray-400 max-w-[200px]">
                      <div className="truncate" title={po.items.map(i => `${i.name} (${i.sku})`).join(", ")}>
                        {po.items.map(i => `${i.name} (${i.sku})`).join(", ")}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[13px] text-gray-500 dark:text-gray-400">
                      {po.project}
                    </td>
                    <td className="px-4 py-3 text-[13px] text-gray-500 dark:text-gray-400">
                      {po.vendor}
                    </td>
                    <td className="px-4 py-3 text-[13px] font-bold text-right text-gray-900 dark:text-white">
                      {fmtCur(po.totalValue)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={po.status} />
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        po.approvalL1 === 'Approved' ? 'bg-emerald-100 text-emerald-700' : 
                        po.approvalL1 === 'Rejected' ? 'bg-red-100 text-red-700' : 
                        'bg-amber-100 text-amber-700'
                      }`}>
                        {po.approvalL1 || 'Pending'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        po.approvalL2 === 'Approved' ? 'bg-emerald-100 text-emerald-700' : 
                        po.approvalL2 === 'Rejected' ? 'bg-red-100 text-red-700' : 
                        'bg-amber-100 text-amber-700'
                      }`}>
                        {po.approvalL2 || 'Pending'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right space-x-2">
                      <Btn
                        label="View"
                        small
                        outline
                        onClick={() => {
                          setSelectedPO(po);
                          setViewModal(true);
                        }}
                      />
                      {canEdit && (
                        <>
                          <Btn
                            label="Edit"
                            small
                            outline
                            onClick={() => {
                              setNewPO(po);
                              setIsEditing(true);
                              setModal(true);
                            }}
                          />
                          <Btn
                            label="Delete"
                            small
                            outline
                            color="red"
                            onClick={() => setDeleteConfirm(po.id)}
                          />
                        </>
                      )}
                      {role === "AGM" && po.status === "Pending L1" && (
                        <Btn
                          label="Approve L1"
                          small
                          color="green"
                          onClick={() => handleApproveL1(po.id)}
                          loading={actionLoading}
                        />
                      )}
                      {role === "Director" && po.status === "Pending L2" && (
                        <Btn
                          label="Approve L2"
                          small
                          color="green"
                          onClick={() => handleApproveL2(po.id)}
                          loading={actionLoading}
                        />
                      )}
                      {role === "Director" && po.status === "Approved" && (
                        <Btn
                          label="Cancel"
                          small
                          color="red"
                          outline
                          onClick={() => handleCancel(po.id)}
                          loading={actionLoading}
                        />
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {posPagination && (
        <Pagination
          data={posPagination}
          onPageChange={handlePageChange}
        />
      )}

      {modal && (
        <Modal
          title={isEditing ? "Edit Purchase Order" : "Create Purchase Order"}
          wide
          onClose={() => {
            setModal(false);
            setErrors({});
          }}
        >
          <div className="mb-6 p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-100 dark:border-blue-800">
            <h4 className="text-[11px] font-bold text-blue-800 dark:text-blue-400 uppercase mb-2">Approval Flow</h4>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <div className="w-5 h-5 rounded-full bg-blue-500 text-white flex items-center justify-center text-[10px] font-bold">1</div>
                <span className="text-[12px] text-gray-700 dark:text-gray-300">L1 Approval (AGM)</span>
              </div>
              <div className="w-4 h-px bg-gray-300 dark:bg-gray-700"></div>
              <div className="flex items-center gap-2">
                <div className="w-5 h-5 rounded-full bg-blue-500 text-white flex items-center justify-center text-[10px] font-bold">2</div>
                <span className="text-[12px] text-gray-700 dark:text-gray-300">L2 Approval (Director)</span>
              </div>
            </div>
            <p className="text-[10px] text-blue-600 dark:text-blue-400 mt-2 italic">
              * All Purchase Orders require L1 (AGM) and L2 (Director) approval.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
            <SField
              label="Project"
              value={newPO.project}
              onChange={(e: any) =>
                setNewPO({ ...newPO, project: e.target.value })
              }
              options={PROJECTS}
              required
              error={errors.project}
            />
            <Field
              label="Phase/Block"
              value={newPO.phase}
              onChange={(e: any) =>
                setNewPO({ ...newPO, phase: e.target.value })
              }
              required
              error={errors.phase}
            />
            <Field
              label="Milestone"
              value={newPO.milestone}
              onChange={(e: any) =>
                setNewPO({ ...newPO, milestone: e.target.value })
              }
              required
              error={errors.milestone}
            />
            <SField
              label="Vendor"
              value={newPO.vendor}
              onChange={(e: any) =>
                setNewPO({ ...newPO, vendor: e.target.value })
              }
              options={vendors.map((v) => v.name)}
              required
              error={errors.vendor}
            />
            <Field
              label="Location"
              value={newPO.location}
              onChange={(e: any) =>
                setNewPO({ ...newPO, location: e.target.value })
              }
              error={errors.location}
            />
            <Field
              label="Requirement By"
              value={newPO.requirementBy}
              onChange={(e: any) =>
                setNewPO({ ...newPO, requirementBy: e.target.value })
              }
              error={errors.requirementBy}
            />
            <Field
              label="Applicated Area"
              value={newPO.applicatedArea}
              onChange={(e: any) =>
                setNewPO({ ...newPO, applicatedArea: e.target.value })
              }
              error={errors.applicatedArea}
            />
            <SField
              label="Priority"
              value={newPO.priority}
              onChange={(e: any) =>
                setNewPO({ ...newPO, priority: e.target.value })
              }
              options={["Urgent", "Normal", "Low"]}
              error={errors.priority}
            />
          </div>

          <div className="mb-6">
            <h3 className="text-[13px] font-bold text-gray-900 dark:text-white mb-3">
              Line Items
            </h3>

            {errors.items && (
              <p className="text-[11px] text-red-500 mb-2">{errors.items}</p>
            )}

            <div className="relative mb-4">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search inventory to add items..."
                value={searchItem}
                onChange={(e) => setSearchItem(e.target.value)}
                className="w-full pl-9 pr-4 py-2 border border-gray-200 dark:border-gray-800 rounded-lg text-[13px] focus:outline-none focus:border-orange-500 bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
              />
              {searchItem && (
                <div className="absolute z-10 w-full mt-1 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg shadow-lg max-h-48 overflow-y-auto">
                  {inventory
                    .filter((i) =>
                      i.name.toLowerCase().includes(searchItem.toLowerCase()),
                    )
                    .map((i) => (
                      <div
                        key={i.sku}
                        onClick={() => addItem(i)}
                        className="px-4 py-2 hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer text-[13px] text-gray-900 dark:text-white"
                      >
                        {i.name} ({i.sku}) - Stock: {i.liveStock}
                      </div>
                    ))}
                </div>
              )}
            </div>

            {newPO.items && newPO.items.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse mb-4">
                  <thead>
                    <tr className="bg-gray-50 dark:bg-gray-800/50 border-b border-gray-200 dark:border-gray-800">
                      <th className="px-2 py-2 text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase min-w-[150px]">
                        Item
                      </th>
                      <th className="px-2 py-2 text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase w-20">
                        Stock
                      </th>
                      <th className="px-2 py-2 text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase w-20">
                        Unit
                      </th>
                      <th className="px-2 py-2 text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase w-20">
                        Req Qty
                      </th>
                      <th className="px-2 py-2 text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase w-20">
                        Order Qty
                      </th>
                      <th className="px-2 py-2 text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase w-24">
                        Rate
                      </th>
                      <th className="px-2 py-2 text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase w-20">
                        GST %
                      </th>
                      <th className="px-2 py-2 text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase text-right">
                        Total
                      </th>
                      <th className="px-2 py-2 text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase w-10"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 dark:divide-gray-800">
                    {newPO.items.map((item, idx) => (
                      <tr key={idx}>
                        <td className="px-2 py-2">
                          <p className="text-[13px] font-medium text-gray-900 dark:text-white">{item.name}</p>
                          <p className="text-[11px] text-gray-400 font-mono">{item.sku}</p>
                        </td>
                        <td className="px-2 py-2 text-[13px] font-medium text-gray-500 dark:text-gray-400">
                          {item.currentStock ?? 0}
                        </td>
                        <td className="px-2 py-2 text-[13px] text-gray-500 dark:text-gray-400">
                          {item.unit}
                        </td>
                        <td className="px-2 py-2">
                          <input
                            type="number"
                            value={item.requirementQty ?? 0}
                            onChange={(e) =>
                              updateItem(idx, "requirementQty", Number(e.target.value))
                            }
                            className="w-full px-2 py-1 border border-gray-200 dark:border-gray-800 rounded text-[13px] bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
                          />
                        </td>
                        <td className="px-2 py-2">
                          <input
                            type="number"
                            value={item.qty ?? 0}
                            onChange={(e) =>
                              updateItem(idx, "qty", Number(e.target.value))
                            }
                            className="w-full px-2 py-1 border border-gray-200 dark:border-gray-800 rounded text-[13px] bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
                          />
                        </td>
                        <td className="px-2 py-2">
                          <input
                            type="number"
                            value={item.rate ?? 0}
                            onChange={(e) =>
                              updateItem(idx, "rate", Number(e.target.value))
                            }
                            className="w-full px-2 py-1 border border-gray-200 dark:border-gray-800 rounded text-[13px] bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
                          />
                        </td>
                        <td className="px-2 py-2">
                          <select
                            value={item.gstPct}
                            onChange={(e) =>
                              updateItem(idx, "gstPct", Number(e.target.value))
                            }
                            className="w-full px-2 py-1 border border-gray-200 dark:border-gray-800 rounded text-[13px] bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
                          >
                            <option value={5}>5%</option>
                            <option value={12}>12%</option>
                            <option value={18}>18%</option>
                            <option value={28}>28%</option>
                          </select>
                        </td>
                        <td className="px-2 py-2 text-[13px] font-bold text-right text-gray-900 dark:text-white">
                          {fmtCur(item.totalWithGST)}
                        </td>
                        <td className="px-2 py-2 text-right">
                          <button
                            onClick={() => removeItem(idx)}
                            className="p-1 text-gray-400 hover:text-red-500 transition-colors"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {hasReusable && (
              <div className="p-4 bg-blue-50 dark:bg-blue-900/10 border border-blue-200 dark:border-blue-800 rounded-lg mb-4">
                <div className="flex items-start gap-2 text-blue-800 dark:text-blue-400">
                  <AlertTriangle className="w-5 h-5 shrink-0" />
                  <div>
                    <p className="text-[13px] font-bold">
                      Reusable Stock Available
                    </p>
                    <p className="text-[13px] mt-1">
                      Some items in this PO have reusable stock available.
                      Please provide justification for ordering new stock.
                    </p>
                  </div>
                </div>
                <div className="mt-3">
                  <Field
                    label="Justification"
                    value={newPO.justification}
                    onChange={(e: any) =>
                      setNewPO({ ...newPO, justification: e.target.value })
                    }
                    required
                    error={errors.justification}
                  />
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t border-gray-200 dark:border-gray-800">
            <Btn label="Cancel" outline onClick={() => {
              setModal(false);
              setErrors({});
            }} />
            <Btn
              label={isEditing ? "Update PO" : "Create PO"}
              onClick={handleCreate}
              loading={actionLoading}
            />
          </div>
        </Modal>
      )}

      {viewModal && selectedPO && (
        <Modal
          title={`Purchase Order Details - ${selectedPO.id}`}
          wide
          onClose={() => {
            setViewModal(false);
            setSelectedPO(null);
          }}
        >
          <div id="printable-po" className="border border-gray-300 dark:border-gray-700 text-[11px] font-sans text-gray-800 dark:text-gray-200 bg-white dark:bg-gray-900">
            {/* Header Section */}
            <div className="grid grid-cols-12 border-b border-gray-300 dark:border-gray-700">
              <div className="col-span-2 p-2 border-r border-gray-300 dark:border-gray-700 flex items-center justify-center">
                <div className="text-center">
                  <p className="text-orange-500 font-black text-lg leading-none">Neoteric</p>
                  <p className="text-gray-900 dark:text-white font-bold text-[10px] tracking-tighter">PROPERTIES</p>
                  <p className="text-[6px] text-gray-400 mt-0.5">APNO KE LIYE. SAPNO KE LIYE.</p>
                </div>
              </div>
              <div className="col-span-7 p-2 border-r border-gray-300 dark:border-gray-700 text-center flex flex-col justify-center">
                <h2 className="font-bold text-[14px] underline tracking-wide uppercase text-gray-900 dark:text-white">NEOTERIC GROUP</h2>
                <p className="text-[10px] font-medium underline">Gwalior, Madhya Pradesh.</p>
              </div>
              <div className="col-span-3 p-2 text-center flex flex-col justify-center bg-gray-50/30 dark:bg-gray-800/30">
                <p className="font-bold underline text-[11px] uppercase tracking-wider">Estimate Order</p>
                <div className="mt-2 pt-2 border-t border-gray-200 dark:border-gray-700">
                  <p className="font-bold underline text-[12px] text-gray-900 dark:text-white">{selectedPO.project}</p>
                  <p className="text-[10px] text-gray-600 dark:text-gray-400">{selectedPO.phase} • {selectedPO.milestone}</p>
                </div>
              </div>
            </div>

            {/* Info Grid Row 1 */}
            <div className="grid grid-cols-12 border-b border-gray-300 dark:border-gray-700">
              <div className="col-span-1.5 bg-gray-100 dark:bg-gray-800 p-2 border-r border-gray-300 dark:border-gray-700 font-bold flex items-center">Vendor</div>
              <div className="col-span-3.5 p-2 border-r border-gray-300 dark:border-gray-700 flex items-center font-bold text-gray-900 dark:text-white uppercase">{selectedPO.vendor}</div>
              <div className="col-span-1.5 bg-gray-100 dark:bg-gray-800 p-2 border-r border-gray-300 dark:border-gray-700 font-bold flex items-center">Location</div>
              <div className="col-span-2.5 p-2 border-r border-gray-300 dark:border-gray-700 flex items-center font-medium">{selectedPO.location || "N/A"}</div>
              <div className="col-span-1 bg-gray-100 dark:bg-gray-800 p-2 border-r border-gray-300 dark:border-gray-700 font-bold flex items-center justify-center text-center leading-tight">Order Date</div>
              <div className="col-span-2 p-2 flex items-center justify-center font-bold">{selectedPO.date}</div>
            </div>

            {/* Info Grid Row 2 */}
            <div className="grid grid-cols-12 border-b border-gray-300 dark:border-gray-700">
              <div className="col-span-1.5 bg-gray-100 dark:bg-gray-800 p-2 border-r border-gray-300 dark:border-gray-700 font-bold flex items-center">Order No.</div>
              <div className="col-span-3.5 p-2 border-r border-gray-300 dark:border-gray-700 flex items-center bg-emerald-50 dark:bg-emerald-900/20 font-bold text-emerald-700 dark:text-emerald-400">{selectedPO.id}</div>
              <div className="col-span-1.5 bg-gray-100 dark:bg-gray-800 p-2 border-r border-gray-300 dark:border-gray-700 font-bold flex items-center justify-center text-center leading-tight">Entered By</div>
              <div className="col-span-2.5 p-2 border-r border-gray-300 dark:border-gray-700 flex items-center justify-center font-medium">{selectedPO.createdBy}</div>
              <div className="col-span-1 bg-gray-100 dark:bg-gray-800 p-2 border-r border-gray-300 dark:border-gray-700 font-bold flex items-center justify-center text-center leading-tight">Priority</div>
              <div className={`col-span-2 p-2 flex items-center justify-center font-bold text-white ${selectedPO.priority === 'Urgent' ? 'bg-red-600' : selectedPO.priority === 'Low' ? 'bg-blue-500' : 'bg-green-600'}`}>
                {selectedPO.priority || "Normal"}
              </div>
            </div>

            {/* Info Grid Row 3 */}
            <div className="grid grid-cols-12 border-b border-gray-300 dark:border-gray-700">
              <div className="col-span-1.5 bg-gray-100 dark:bg-gray-800 p-2 border-r border-gray-300 dark:border-gray-700 font-bold flex items-center">Applicated Area</div>
              <div className="col-span-4.5 p-2 border-r border-gray-300 dark:border-gray-700 flex items-center font-medium italic text-gray-600 dark:text-gray-400">
                {selectedPO.applicatedArea || "N/A"}
              </div>
              <div className="col-span-1.5 bg-gray-100 dark:bg-gray-800 p-2 border-r border-gray-300 dark:border-gray-700 font-bold flex items-center">Requirement By</div>
              <div className="col-span-3.5 p-2 border-r border-gray-300 dark:border-gray-700 flex items-center font-bold text-gray-900 dark:text-white">{selectedPO.requirementBy || "N/A"}</div>
              <div className="col-span-1 flex flex-col">
                <div className="bg-gray-100 dark:bg-gray-800 p-1 text-center border-b border-gray-300 dark:border-gray-700 font-bold text-[9px] uppercase">Total</div>
                <div className="p-1 text-center font-bold text-[13px]">{selectedPO.totalValue.toLocaleString()}</div>
              </div>
            </div>

            {/* Approvals Row */}
            <div className="grid grid-cols-12 border-b border-gray-300 dark:border-gray-700">
              <div className="col-span-1.5 bg-gray-100 dark:bg-gray-800 p-2 border-r border-gray-300 dark:border-gray-700 font-bold flex items-center">L1 Approval</div>
              <div className="col-span-4.5 p-2 border-r border-gray-300 dark:border-gray-700 flex items-center gap-2">
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                  selectedPO.approvalL1 === 'Approved' ? 'bg-emerald-100 text-emerald-700' : 
                  selectedPO.approvalL1 === 'Rejected' ? 'bg-red-100 text-red-700' : 
                  'bg-amber-100 text-amber-700'
                }`}>
                  {selectedPO.approvalL1 || 'Pending'}
                </span>
                <span className="text-[10px] text-gray-400 font-medium">(AGM)</span>
              </div>
              <div className="col-span-1.5 bg-gray-100 dark:bg-gray-800 p-2 border-r border-gray-300 dark:border-gray-700 font-bold flex items-center">L2 Approval</div>
              <div className="col-span-4.5 p-2 flex items-center gap-2">
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                  selectedPO.approvalL2 === 'Approved' ? 'bg-emerald-100 text-emerald-700' : 
                  selectedPO.approvalL2 === 'Rejected' ? 'bg-red-100 text-red-700' : 
                  'bg-amber-100 text-amber-700'
                }`}>
                  {selectedPO.approvalL2 || 'Pending'}
                </span>
                <span className="text-[10px] text-gray-400 font-medium">(Director)</span>
              </div>
            </div>

            {/* Table Section */}
            <div className="overflow-x-auto">
              <table className="w-full border-collapse border-none">
                <thead>
                  <tr className="bg-gray-100 dark:bg-gray-800 text-[10px] font-bold uppercase tracking-tight">
                    <th className="border border-gray-300 dark:border-gray-700 p-1.5 text-center w-8">Sr. No.</th>
                    <th className="border border-gray-300 dark:border-gray-700 p-1.5 text-left min-w-[150px]">Product Name</th>
                    <th className="border border-gray-300 dark:border-gray-700 p-1.5 text-center w-12">Image</th>
                    <th className="border border-gray-300 dark:border-gray-700 p-1.5 text-center">SKU Code</th>
                    <th className="border border-gray-300 dark:border-gray-700 p-1.5 text-center w-12">Unit</th>
                    <th className="border border-gray-300 dark:border-gray-700 p-1.5 text-center">Current Stock</th>
                    <th className="border border-gray-300 dark:border-gray-700 p-1.5 text-center">Rate</th>
                    <th className="border border-gray-300 dark:border-gray-700 p-1.5 text-center">Total</th>
                    <th className="border border-gray-300 dark:border-gray-700 p-1.5 text-center">GST %</th>
                    <th className="border border-gray-300 dark:border-gray-700 p-1.5 text-center">Total With GST</th>
                    <th className="border border-gray-300 dark:border-gray-700 p-1.5 text-center">Requirement Qty</th>
                    <th className="border border-gray-300 dark:border-gray-700 p-1.5 text-center bg-gray-200 dark:bg-gray-700">Order Qty</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedPO.items.map((item, idx) => {
                    const invItem = inventory.find(i => i.sku === item.sku);
                    const currentStock = invItem ? invItem.liveStock : (item.currentStock ?? 0);

                    return (
                      <tr key={idx} className="text-[11px]">
                        <td className="border border-gray-300 dark:border-gray-700 p-1.5 text-center font-medium">{idx + 1}</td>
                        <td className="border border-gray-300 dark:border-gray-700 p-1.5 font-medium">{item.name}</td>
                        <td className="border border-gray-300 dark:border-gray-700 p-1.5 text-center"></td>
                        <td className="border border-gray-300 dark:border-gray-700 p-1.5 text-center font-mono text-[10px]">{item.sku}</td>
                        <td className="border border-gray-300 dark:border-gray-700 p-1.5 text-center font-bold">{item.unit}</td>
                        <td className="border border-gray-300 dark:border-gray-700 p-1.5 text-center font-medium">{currentStock}</td>
                        <td className="border border-gray-300 dark:border-gray-700 p-1.5 text-center">{item.rate || ""}</td>
                        <td className="border border-gray-300 dark:border-gray-700 p-1.5 text-center">{item.total || ""}</td>
                        <td className="border border-gray-300 dark:border-gray-700 p-1.5 text-center">{item.gstPct}%</td>
                        <td className="border border-gray-300 dark:border-gray-700 p-1.5 text-center font-bold">{item.totalWithGST || ""}</td>
                        <td className="border border-gray-300 dark:border-gray-700 p-1.5 text-center font-medium">{item.requirementQty || 0}</td>
                        <td className="border border-gray-300 dark:border-gray-700 p-1.5 text-center font-bold bg-gray-50 dark:bg-gray-800">{item.qty} {item.unit}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {selectedPO.justification && (
              <div className="p-3 border-t border-gray-300 dark:border-gray-700 bg-orange-50/30 dark:bg-orange-900/10">
                <p className="text-[10px] font-bold text-orange-800 dark:text-orange-400 uppercase mb-1">Justification:</p>
                <p className="italic text-gray-600 dark:text-gray-400">"{selectedPO.justification}"</p>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-3 pt-6 no-print">
            <Btn label="Close" outline onClick={() => setViewModal(false)} />
            <Btn label="Print PO" onClick={() => window.print()} />
          </div>

          <style dangerouslySetInnerHTML={{ __html: `
            @media print {
              .no-print { display: none !important; }
              body * { visibility: hidden; }
              #printable-po, #printable-po * { visibility: visible; }
              #printable-po { position: absolute; left: 0; top: 0; width: 100%; }
            }
          `}} />
        </Modal>
      )}

      {deleteConfirm && (
        <ConfirmModal
          title="Delete Purchase Order"
          message={`Are you sure you want to delete PO ${deleteConfirm}? This action cannot be undone.`}
          onConfirm={confirmDelete}
          onCancel={() => setDeleteConfirm(null)}
          loading={actionLoading}
        />
      )}
    </div>
  );
};
