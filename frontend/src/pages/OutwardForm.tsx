import React, { useState, useEffect } from "react";
import { useAppStore } from "../store";
import { Card, Btn, Field, SField } from "../components/ui";
import { Search, Camera, CheckCircle2, ArrowLeft, AlertTriangle } from "lucide-react";
import { Outward } from "../types";
import { genId, todayStr } from "../utils";
import { PROJECTS, CATEGORIES, UNITS } from "../data";
import { motion, AnimatePresence } from "motion/react";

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

export const OutwardForm = () => {
  const { 
    outwards, 
    fetchResource,
    addOutward, 
    inventory, 
    updateInventory, 
    uploadImage,
    loading,
    actionLoading
  } = useAppStore();

  const [newOutward, setNewOutward] = useState<Partial<Outward>>(INITIAL_OUTWARD);
  const [searchItem, setSearchItem] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    fetchResource('outward', 1);
    fetchResource('inventory', 1);
  }, [fetchResource]);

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

    if (inv.liveStock < newOutward.qty!) {
      setErrors({ qty: "Insufficient stock!" });
      return;
    }

    setErrors({});
    try {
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
      
      setSuccess(true);
      setNewOutward(INITIAL_OUTWARD);
      setSearchItem("");
      setErrors({});
      setTimeout(() => setSuccess(false), 5000);
    } catch (error: any) {
      setErrors({ form: `Failed to process material issue: ${error.message}` });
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
    <div className="max-w-2xl mx-auto py-8 px-4">
      <div className="mb-6 flex items-center justify-between">
        <a href="#dashboard" className="text-[#F97316] flex items-center gap-2 text-sm font-medium hover:underline">
          <ArrowLeft className="w-4 h-4" /> Back to Dashboard
        </a>
        <h1 className="text-2xl font-bold text-[#1A1A2E]">Material Issue Form (Outward)</h1>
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
              <p className="text-sm">Material issue (MIS) has been recorded successfully.</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <Card className="p-6">
        <div className="space-y-6">
          {errors.form && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2 text-red-600 text-[13px]">
              <AlertTriangle className="w-4 h-4 shrink-0" />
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
                  .filter(
                    (i) =>
                      (i.name.toLowerCase().includes(searchItem.toLowerCase()) ||
                      i.sku.toLowerCase().includes(searchItem.toLowerCase())) &&
                      i.liveStock > 0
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

          {newOutward.sku && (
            <div className="p-4 bg-orange-50/50 border border-orange-100 rounded-xl">
              <p className="text-[11px] font-bold text-[#F97316] uppercase tracking-wider">
                Selected Item
              </p>
              <div className="flex justify-between items-center mt-1">
                <div>
                  <p className="text-[15px] font-bold text-[#1A1A2E]">
                    {newOutward.name}
                  </p>
                  <p className="text-[12px] text-gray-500">{newOutward.sku}</p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] text-gray-400 uppercase font-bold">Available Stock</p>
                  <p className="text-[15px] font-bold text-[#10B981]">
                    {inventory.find((i) => i.sku === newOutward.sku)?.liveStock}{" "}
                    {newOutward.unit}
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <Field
              label="Location *"
              value={newOutward.location}
              onChange={(e: any) =>
                setNewOutward(prev => ({ ...prev, location: e.target.value }))
              }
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
                  id="material-photo-out-form"
                />
                <label
                  htmlFor="material-photo-out-form"
                  className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-[#E8ECF0] rounded-xl cursor-pointer hover:border-[#F97316] hover:bg-orange-50/30 transition-all overflow-hidden relative"
                >
                  {newOutward.materialPhotoUrl ? (
                    <img
                      src={newOutward.materialPhotoUrl}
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
                Handover Photo
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleHandoverPhoto}
                  className="hidden"
                  id="handover-photo-form"
                />
                <label
                  htmlFor="handover-photo-form"
                  className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-[#E8ECF0] rounded-xl cursor-pointer hover:border-[#F97316] hover:bg-orange-50/30 transition-all overflow-hidden relative"
                >
                  {newOutward.handoverPhotoUrl ? (
                    <img
                      src={newOutward.handoverPhotoUrl}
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
              label={actionLoading ? "Processing..." : "Generate MIS Entry"}
              onClick={handleCreate}
              loading={actionLoading}
              color="red"
              className="w-full py-3 text-base"
            />
          </div>
        </div>
      </Card>
    </div>
  );
};
