import { useState, useEffect } from 'react';
import { Minus, Plus, Flame, Check, Ban } from 'lucide-react';
import type { AddOnOption, MenuItem } from '../types/database';
import { Modal } from './ui/Modal';
import { Button } from './ui/Button';
import { formatCurrency } from '../lib/format';
import { useCart } from '../contexts/CartContext';

export function DishModal({
  item,
  currencySymbol,
  onClose,
}: {
  item: MenuItem | null;
  currencySymbol: string;
  onClose: () => void;
}) {
  const { addItem } = useCart();
  const [selectedAddOns, setSelectedAddOns] = useState<AddOnOption[]>([]);
  const [removedIngredients, setRemovedIngredients] = useState<string[]>([]);
  const [spiceLevel, setSpiceLevel] = useState<string>('');
  const [specialNotes, setSpecialNotes] = useState('');
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    if (!item) return;
    setSelectedAddOns([]);
    setRemovedIngredients([]);
    const levels = item.customization_options?.spice_levels ?? [];
    setSpiceLevel(levels.includes('Medium') ? 'Medium' : levels[0] ?? '');
    setSpecialNotes('');
    setQuantity(1);
  }, [item]);

  if (!item) return null;

  const addOns = item.customization_options?.add_ons ?? [];
  const removables = item.customization_options?.removable_ingredients ?? [];
  const spiceLevels = item.customization_options?.spice_levels ?? [];

  const toggleAddOn = (opt: AddOnOption) => {
    setSelectedAddOns((prev) =>
      prev.some((a) => a.name === opt.name)
        ? prev.filter((a) => a.name !== opt.name)
        : [...prev, opt]
    );
  };

  const toggleRemoved = (ing: string) => {
    setRemovedIngredients((prev) =>
      prev.includes(ing) ? prev.filter((r) => r !== ing) : [...prev, ing]
    );
  };

  const addOnsTotal = selectedAddOns.reduce((sum, a) => sum + Number(a.price || 0), 0);
  const unitPrice = Number(item.price) + addOnsTotal;
  const lineTotal = unitPrice * quantity;
  const maxQty =
    item.stock_quantity !== null && item.stock_quantity !== undefined && item.stock_quantity > 0
      ? item.stock_quantity
      : 99;

  const handleAdd = () => {
    addItem({
      menu_item_id: item.id,
      name: item.name,
      base_price: Number(item.price),
      unit_price: unitPrice,
      quantity,
      image_url: item.image_url,
      is_veg: item.is_veg,
      customization: {
        add_ons: selectedAddOns,
        removed_ingredients: removedIngredients,
        spice_level: spiceLevel || undefined,
        special_notes: specialNotes.trim() || undefined,
      },
    });
    onClose();
  };

  return (
    <Modal open={Boolean(item)} onClose={onClose} maxWidth="max-w-lg">
      <div>
        {item.image_url && (
          <div className="relative h-48 sm:h-56 w-full overflow-hidden bg-slate-100">
            <img
              src={item.image_url}
              alt={item.name}
              className="h-full w-full object-cover"
            />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="absolute right-3 top-3 rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-slate-800 shadow hover:bg-white cursor-pointer"
            >
              Close
            </button>
          </div>
        )}

        <div className="p-5 space-y-5">
          <div>
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex h-4 w-4 items-center justify-center rounded-sm border-2 ${
                  item.is_veg ? 'border-emerald-600' : 'border-rose-600'
                }`}
                title={item.is_veg ? 'Vegetarian' : 'Non-Vegetarian'}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    item.is_veg ? 'bg-emerald-600' : 'bg-rose-600'
                  }`}
                />
              </span>
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                {item.category}
              </span>
            </div>
            <h3 className="mt-1 text-xl font-bold text-slate-900">{item.name}</h3>
            {item.description && (
              <p className="mt-1 text-sm text-slate-600 leading-relaxed">{item.description}</p>
            )}
            <p className="mt-2 text-base font-bold text-orange-600">
              {formatCurrency(item.price, currencySymbol)}
              {item.stock_quantity !== null &&
                item.stock_quantity !== undefined &&
                item.stock_quantity > 0 &&
                item.stock_quantity <= 5 && (
                  <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                    Only {item.stock_quantity} left!
                  </span>
                )}
            </p>
          </div>

          {spiceLevels.length > 0 && (
            <div>
              <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 mb-2">
                <Flame className="h-4 w-4 text-orange-500" />
                Spice Level
              </div>
              <div className="flex flex-wrap gap-2">
                {spiceLevels.map((lvl) => {
                  const active = spiceLevel === lvl;
                  return (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setSpiceLevel(lvl)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border transition-all cursor-pointer ${
                        active
                          ? 'bg-orange-600 border-orange-600 text-white shadow-sm'
                          : 'bg-white border-slate-200 text-slate-700 hover:border-orange-300'
                      }`}
                    >
                      {lvl}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {addOns.length > 0 && (
            <div>
              <p className="text-sm font-semibold text-slate-900 mb-2">Add-ons (Optional)</p>
              <div className="space-y-2">
                {addOns.map((opt) => {
                  const selected = selectedAddOns.some((a) => a.name === opt.name);
                  return (
                    <button
                      key={opt.name}
                      type="button"
                      onClick={() => toggleAddOn(opt)}
                      className={`w-full flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-sm transition-colors cursor-pointer ${
                        selected
                          ? 'border-orange-500 bg-orange-50 text-orange-950'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 font-medium">
                        <span
                          className={`flex h-5 w-5 items-center justify-center rounded-md border ${
                            selected
                              ? 'border-orange-600 bg-orange-600 text-white'
                              : 'border-slate-300 bg-white'
                          }`}
                        >
                          {selected && <Check className="h-3.5 w-3.5" />}
                        </span>
                        {opt.name}
                      </span>
                      <span className="font-semibold text-slate-900">
                        +{formatCurrency(opt.price, currencySymbol)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {removables.length > 0 && (
            <div>
              <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 mb-2">
                <Ban className="h-4 w-4 text-rose-500" />
                Remove Ingredients
              </div>
              <div className="flex flex-wrap gap-2">
                {removables.map((ing) => {
                  const removed = removedIngredients.includes(ing);
                  return (
                    <button
                      key={ing}
                      type="button"
                      onClick={() => toggleRemoved(ing)}
                      className={`rounded-full px-3 py-1.5 text-xs font-medium border transition-colors cursor-pointer ${
                        removed
                          ? 'bg-rose-50 border-rose-400 text-rose-700 line-through'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      {removed ? `No ${ing}` : ing}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <label className="block text-sm font-semibold text-slate-900 mb-1.5">
              Special Kitchen Notes
            </label>
            <textarea
              rows={2}
              value={specialNotes}
              onChange={(e) => setSpecialNotes(e.target.value)}
              placeholder="e.g. Make it less oily, cut into 4 pieces, no peanuts..."
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-200"
            />
          </div>
        </div>

        <div className="sticky bottom-0 flex items-center gap-3 border-t border-slate-100 bg-white px-5 py-4">
          <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              className="rounded-lg p-2 text-slate-700 hover:bg-white cursor-pointer"
              aria-label="Decrease quantity"
            >
              <Minus className="h-4 w-4" />
            </button>
            <span className="w-8 text-center text-sm font-bold text-slate-900">{quantity}</span>
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
              disabled={quantity >= maxQty}
              className="rounded-lg p-2 text-slate-700 hover:bg-white disabled:opacity-40 cursor-pointer"
              aria-label="Increase quantity"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
          <Button variant="primary" size="lg" className="flex-1 text-sm sm:text-base" onClick={handleAdd}>
            Add Item • {formatCurrency(lineTotal, currencySymbol)}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
