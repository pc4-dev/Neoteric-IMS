import React, { useState, useEffect } from "react";
import { useAppStore } from "../store";
import { Card, Btn, Field, SField } from "../components/ui";
import { Search, Camera, CheckCircle2, ArrowLeft } from "lucide-react";
import { Inward } from "../types";
import { genId, todayStr } from "../utils";
import { PROJECTS, CATEGORIES } from "../data";
import { motion, AnimatePresence } from "motion/react";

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

export const InwardForm = () => {
  const { 
    inwards, 
    fetchResource,
    addInward, 
    inventory, 
    updateInventory, 
    vendors, 
    uploadImage,
    loading,
    actionLoading
  } = useAppStore();

  const [newInward, setNewInward] = useState<Partial<Inward>>(INITIAL_INWARD);
  const [searchItem, setSearchItem] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    fetchResource('inward', 1);
    fetchResource('inventory', 1);
    fetchResource('vendors', 1);
  }, [fetchResource]);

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
      setSuccess(true);
      setNewInward(INITIAL_INWARD);
      setSearchItem("");
      setErrors({});
      setTimeout(() => setSuccess(false), 5000);
    } catch (error: any) {
      setErrors({ form: `Failed to record inward: ${error.message}` });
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
    <div className="max-w-2xl mx-auto py-8 px-4">
      <div className="mb-6 flex items-center justify-between">
        <a href="#dashboard" className="text-[#F97316] flex items-center gap-2 text-sm font-medium hover:underline">
          <ArrowLeft className="w-4 h-4" /> Back to Dashboard
        </a>
        <h1 className="text-2xl font-bold text-[#1A1A2E]">Manual Inward Form</h1>
      </div>

      <AnimatePresence>
        {success && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="mb-6 p-4 bg-green-50 border border-green-200 rounded-xl flex items-center gap-3 text-green-700"
          >
            <CheckCircle2 className="w-5 h-5" />
            <div>
              <p className="font-bold">Success!</p>
              <p className="text-sm">Inward transaction has been recorded successfully.</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <Card className="p-6">
        <div className="space-y-6">
          {errors.form && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-600 text-[13px]">
              {errors.form}
            </div>
          )}
          
          <div className="relative">
            <label className="block text-[11px] font-bold text-[#6B7280] uppercase tracking-wider mb-1">
              Select Item *
            </label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search inventory by name or SKU..."
                value={searchItem}
                onChange={(e) => setSearchItem(e.target.value)}
                className={`w-full pl-9 pr-4 py-2.5 border rounded-lg text-[14px] focus:outline-none focus:border-[#F97316] transition-colors ${errors.sku ? "border-red-500" : "border-[#E8ECF0]"}`}
              />
            </div>
            {errors.sku && (
              <p className="text-[11px] text-red-500 mt-1">{errors.sku}</p>
            )}
            {searchItem && (
              <div className="absolute z-10 w-full mt-1 bg-white border border-[#E8ECF0] rounded-lg shadow-xl max-h-60 overflow-y-auto">
                {inventory
                  .filter((i) =>
                    i.name.toLowerCase().includes(searchItem.toLowerCase()) ||
                    i.sku.toLowerCase().includes(searchItem.toLowerCase())
                  )
                  .map((i) => (
                    <div
                      key={i.sku}
                      onClick={() => selectItem(i)}
                      className="px-4 py-3 hover:bg-orange-50 cursor-pointer text-[14px] flex justify-between items-center border-b border-gray-50 last:border-0"
                    >
                      <div>
                        <p className="font-medium text-[#1A1A2E]">{i.name}</p>
                        <p className="text-[11px] text-gray-500">{i.sku}</p>
                      </div>
                      <span className="font-bold text-[#10B981] bg-green-50 px-2 py-1 rounded">
                        {i.liveStock} {i.unit}
                      </span>
                    </div>
                  ))}
              </div>
            )}
          </div>

          {newInward.sku && (
            <div className="p-4 bg-orange-50/50 border border-orange-100 rounded-xl">
              <p className="text-[11px] font-bold text-[#F97316] uppercase tracking-wider">
                Selected Item
              </p>
              <div className="flex justify-between items-center mt-1">
                <div>
                  <p className="text-[15px] font-bold text-[#1A1A2E]">
                    {newInward.name}
                  </p>
                  <p className="text-[12px] text-gray-500">{newInward.sku}</p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] text-gray-400 uppercase font-bold">Current Stock</p>
                  <p className="text-[15px] font-bold text-[#10B981]">
                    {inventory.find(i => i.sku === newInward.sku)?.liveStock} {newInward.unit}
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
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
            <Field
              label="Supplier Name *"
              value={newInward.supplier}
              onChange={(e: any) =>
                setNewInward(prev => ({ ...prev, supplier: e.target.value }))
              }
              required
              error={errors.supplier}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <label className="block text-[11px] font-bold text-[#6B7280] uppercase tracking-wider mb-2">
                Material Photo
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleMaterialPhoto}
                  className="hidden"
                  id="material-photo-form"
                />
                <label
                  htmlFor="material-photo-form"
                  className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-[#E8ECF0] rounded-xl cursor-pointer hover:border-[#F97316] hover:bg-orange-50/30 transition-all overflow-hidden relative"
                >
                  {newInward.materialPhotoUrl ? (
                    <img
                      src={newInward.materialPhotoUrl}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="text-center">
                      <Camera className="w-8 h-8 text-gray-400 mx-auto mb-1" />
                      <span className="text-[11px] text-gray-500 font-medium">Click to upload</span>
                    </div>
                  )}
                </label>
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#6B7280] uppercase tracking-wider mb-2">
                Person Photo
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePersonPhoto}
                  className="hidden"
                  id="person-photo-form"
                />
                <label
                  htmlFor="person-photo-form"
                  className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-[#E8ECF0] rounded-xl cursor-pointer hover:border-[#F97316] hover:bg-orange-50/30 transition-all overflow-hidden relative"
                >
                  {newInward.personPhotoUrl ? (
                    <img
                      src={newInward.personPhotoUrl}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="text-center">
                      <Camera className="w-8 h-8 text-gray-400 mx-auto mb-1" />
                      <span className="text-[11px] text-gray-500 font-medium">Click to upload</span>
                    </div>
                  )}
                </label>
              </div>
            </div>
          </div>

          <div className="pt-4">
            <Btn
              label={actionLoading ? "Processing..." : "Submit Inward Entry"}
              onClick={handleCreate}
              loading={actionLoading}
              color="green"
              className="w-full py-3 text-base"
            />
          </div>
        </div>
      </Card>
    </div>
  );
};
