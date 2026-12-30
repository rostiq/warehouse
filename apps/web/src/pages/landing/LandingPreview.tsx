import { ArrowDownLeft, Box, Boxes, ChevronDown, CornerDownRight, MapPin, Package, Warehouse } from 'lucide-react';
import { landingMessages } from '@/i18n/landing';
import { useLanguage } from '@/i18n/useLanguage';

export function LandingPreview() {
  const { language } = useLanguage();
  const copy = landingMessages[language];
  const locations = [
    { icon: Warehouse, label: copy.warehouse, depth: 0, code: 'WH-01' },
    { icon: Boxes, label: copy.rack, depth: 1, code: 'R-A' },
    { icon: MapPin, label: copy.bin, depth: 2, code: 'A-01' },
    { icon: MapPin, label: copy.reserve, depth: 1, code: 'RES' },
  ];
  const items = [
    { sku: 'PLT-001', name: copy.pallet, qty: '1', nested: false, icon: Boxes },
    { sku: 'BOX-010', name: copy.box, qty: '4', nested: true, icon: Box },
    { sku: 'BRG-6204', name: copy.bearings, qty: '48', nested: true, icon: Package },
    { sku: 'M8-100', name: copy.fasteners, qty: '120', nested: false, icon: Package },
  ];

  return (
    <figure aria-label={copy.preview} className="relative min-w-0 rounded-2xl border border-slate-700/80 bg-[#121923] p-2 shadow-[0_24px_90px_-25px_#020617] sm:p-3">
      <div className="overflow-hidden rounded-xl border border-slate-700/70 bg-[#0c121a]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-[#131c28] px-3 py-3 sm:px-4">
          <span className="flex items-center gap-2 text-xs font-semibold text-slate-100">
            <Warehouse aria-hidden="true" className="size-4 text-violet-300" /> Warehouse ERP
          </span>
          <span className="flex items-center gap-1.5 text-[10px] text-slate-300">
            <span className="size-1.5 rounded-full bg-violet-400" /> {copy.sample}
          </span>
        </div>
        <div className="grid gap-2 p-2 sm:grid-cols-[.85fr_1.15fr] sm:gap-3 sm:p-3">
          <div className="rounded-lg border border-slate-800 bg-[#111923] p-3">
            <p className="mb-4 flex items-center gap-1.5 text-xs font-semibold text-slate-100">
              <MapPin aria-hidden="true" className="size-3.5 text-violet-300" /> {copy.locations}
            </p>
            <ul className="space-y-2">
              {locations.map(({ icon: Icon, label, depth, code }) => (
                <li key={code} className={`flex min-w-0 items-center gap-1.5 rounded-md px-2 py-2 text-[11px] ${depth === 2 ? 'border border-violet-400/30 bg-violet-400/10 text-violet-200' : 'text-slate-300'} ${depth === 1 ? 'ml-2' : depth === 2 ? 'ml-4' : ''}`}>
                  {depth === 0 ? <ChevronDown aria-hidden="true" className="size-3 shrink-0" /> : <CornerDownRight aria-hidden="true" className="size-3 shrink-0 text-slate-500" />}
                  <Icon aria-hidden="true" className="size-3.5 shrink-0" />
                  <span className="min-w-0 break-words">{label}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="min-w-0 rounded-lg border border-slate-800 bg-[#111923] p-3">
            <p className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-slate-100">
              <Boxes aria-hidden="true" className="size-3.5 text-violet-300" /> {copy.items}
            </p>
            <table className="w-full table-fixed text-left text-[11px]">
              <thead className="border-b border-slate-700 text-[10px] text-slate-400">
                <tr><th scope="col" className="pb-2 font-medium">{copy.sku}</th><th scope="col" className="w-10 pb-2 text-right font-medium">{copy.quantity}</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {items.map(({ sku, name, qty, nested, icon: Icon }) => (
                  <tr key={sku}>
                    <td className="py-2.5 pr-1">
                      <div className={`flex min-w-0 gap-1.5 ${nested ? 'pl-2' : ''}`}>
                        <Icon aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-violet-300/80" />
                        <div className="min-w-0"><div className="break-words text-slate-200">{name}</div><div className="mt-0.5 font-mono text-[10px] text-slate-400">{sku}</div></div>
                      </div>
                    </td>
                    <td className="text-right font-mono tabular-nums text-slate-200">{qty}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center gap-3 rounded-lg border border-slate-800 bg-[#111923] px-3 py-3 sm:col-span-2">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-emerald-400/10 text-emerald-300"><ArrowDownLeft aria-hidden="true" className="size-4" /></span>
            <div className="min-w-0 flex-1"><p className="text-[10px] text-slate-400">{copy.movement}</p><p className="text-xs text-slate-200">{copy.receipt} · BRG-6204</p></div>
            <span className="font-mono text-xs text-emerald-300">+12</span>
          </div>
        </div>
      </div>
      <span aria-hidden="true" className="pointer-events-none absolute -top-px left-12 h-px w-1/2 bg-linear-to-r from-transparent via-violet-300/70 to-transparent" />
    </figure>
  );
}
