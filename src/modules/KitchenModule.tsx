import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChefHat,
  Clock,
  Flame,
  LayoutGrid,
  ShoppingCart,
  Users,
  Utensils,
} from 'lucide-react';
import { useBusiness } from '../store/BusinessContext';
import { KitchenStatus, KitchenTicket, ModuleId, TableStatus } from '../types';
import { formatDateTime } from '../utils/format';

interface KitchenModuleProps {
  onNavigate: (mod: ModuleId) => void;
}

export function KitchenModule({ onNavigate }: KitchenModuleProps) {
  const { state, activeBranch, advanceKitchenTicket, toggleKitchenPriority, updateTableStatus } =
    useBusiness();
  const [viewMode, setViewMode] = useState<'kds' | 'tables'>('kds');
  const [zoneFilter, setZoneFilter] = useState<'Semua' | 'Indoor' | 'Outdoor' | 'Bar'>('Semua');

  const branchTickets = useMemo(
    () => state.kitchenTickets.filter((t) => t.branchId === activeBranch.id),
    [state.kitchenTickets, activeBranch.id]
  );

  const columns: {
    status: KitchenStatus;
    title: string;
    nextStatus: KitchenStatus;
    actionLabel: string;
    accentText: string;
    btnClass: string;
  }[] = [
    {
      status: 'baru',
      title: 'Pesanan Masuk',
      nextStatus: 'dimasak',
      actionLabel: 'Mulai Masak',
      accentText: 'text-amber-700',
      btnClass: 'bg-slate-900 text-white hover:bg-blue-600',
    },
    {
      status: 'dimasak',
      title: 'Sedang Dimasak',
      nextStatus: 'siap',
      actionLabel: 'Tandai Siap Saji',
      accentText: 'text-blue-700',
      btnClass: 'bg-blue-600 text-white hover:bg-blue-700',
    },
    {
      status: 'siap',
      title: 'Siap Saji / Pickup',
      nextStatus: 'selesai',
      actionLabel: 'Selesai Diantar',
      accentText: 'text-emerald-700',
      btnClass: 'bg-emerald-600 text-white hover:bg-emerald-700',
    },
  ];

  const completedCount = branchTickets.filter((t) => t.status === 'selesai').length;
  const activeCount = branchTickets.filter((t) => t.status !== 'selesai').length;

  const filteredTables = state.tables.filter(
    (t) => zoneFilter === 'Semua' || t.zone === zoneFilter
  );

  const renderTicketCard = (
    ticket: KitchenTicket,
    col: (typeof columns)[number]
  ) => (
    <div
      key={ticket.id}
      className={`rounded-2xl border bg-white p-4 space-y-3 transition-all ${
        ticket.priority === 'rush' ? 'border-rose-300 ring-1 ring-rose-500/15' : 'border-slate-200'
      }`}
    >
      <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-slate-900">{ticket.tableLabel}</span>
            <span className="text-[11px] font-medium text-slate-500">· {ticket.channel}</span>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            {ticket.customerName} · <span className="font-mono">{ticket.invoiceNo}</span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => toggleKitchenPriority(ticket.id)}
          className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors ${
            ticket.priority === 'rush'
              ? 'bg-rose-50 text-rose-700 border border-rose-200'
              : 'border border-slate-200 text-slate-500 hover:bg-slate-50'
          }`}
          title="Ubah prioritas pesanan"
        >
          <Flame className="h-3 w-3" />
          {ticket.priority === 'rush' ? 'Prioritas' : 'Normal'}
        </button>
      </div>

      {/* Item List with Kitchen Notes */}
      <div className="space-y-2">
        {ticket.items.map((item, idx) => (
          <div key={idx} className="text-xs">
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-sm font-bold text-blue-700 tabular-nums">
                {item.qty}×
              </span>
              <span className="font-semibold text-slate-900">{item.name}</span>
            </div>
            {item.note && (
              <p className="ml-6 mt-0.5 rounded-md bg-amber-50 px-2 py-1 text-[11px] font-medium text-amber-900">
                Catatan: {item.note}
              </p>
            )}
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between pt-2 border-t border-slate-100">
        <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
          <Clock className="h-3 w-3" />
          {formatDateTime(ticket.createdAt)}
        </span>
        <button
          type="button"
          onClick={() => advanceKitchenTicket(ticket.id, col.nextStatus)}
          className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${col.btnClass}`}
        >
          {col.actionLabel}
        </button>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Layar Dapur (KDS) & Peta Meja
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Alur pesanan langsung dari kasir ke dapur secara real-time · {activeCount} antrean aktif ·{' '}
            {completedCount} selesai hari ini
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setViewMode('kds')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                viewMode === 'kds'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ChefHat className="h-3.5 w-3.5" />
              Layar Dapur ({activeCount})
            </button>
            <button
              type="button"
              onClick={() => setViewMode('tables')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                viewMode === 'tables'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Peta Meja ({state.tables.filter((t) => t.status !== 'kosong').length}/{state.tables.length})
            </button>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('pos')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap"
          >
            <ShoppingCart className="h-3.5 w-3.5" />
            Order Baru
          </button>
        </div>
      </div>

      {/* MODE 1: KDS KANBAN BOARD */}
      {viewMode === 'kds' ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {columns.map((col) => {
            const list = branchTickets.filter((t) => t.status === col.status);
            return (
              <div
                key={col.status}
                className="flex flex-col rounded-2xl border border-slate-200 bg-slate-100/70 p-4 space-y-3"
              >
                <div className="flex items-center justify-between px-1">
                  <h2 className={`text-sm font-bold ${col.accentText}`}>{col.title}</h2>
                  <span className="font-mono text-xs font-bold text-slate-600 tabular-nums">
                    {list.length} tiket
                  </span>
                </div>

                {list.length === 0 ? (
                  <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white/70 px-4 py-12 text-center">
                    <CheckCircle2 className="h-6 w-6 text-slate-300" />
                    <p className="mt-2 text-xs font-medium text-slate-500">
                      Tidak ada pesanan di tahap ini
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {list.map((ticket) => renderTicketCard(ticket, col))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        /* MODE 2: DINE-IN TABLE FLOOR BOARD */
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {(['Semua', 'Indoor', 'Outdoor', 'Bar'] as const).map((z) => (
                <button
                  key={z}
                  type="button"
                  onClick={() => setZoneFilter(z)}
                  className={`rounded-lg px-3.5 py-2 font-medium transition-colors ${
                    zoneFilter === z
                      ? 'bg-blue-600 text-white'
                      : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  Area {z}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-500">
              <span>Tersedia: {state.tables.filter((t) => t.status === 'kosong').length}</span>
              <span>·</span>
              <span className="font-medium text-blue-700">
                Terisi: {state.tables.filter((t) => t.status === 'terisi').length}
              </span>
              <span>·</span>
              <span className="font-medium text-amber-600">
                Menunggu Bayar: {state.tables.filter((t) => t.status === 'menunggu_bayar').length}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {filteredTables.map((table) => {
              const statusMeta: Record<TableStatus, { label: string; border: string; text: string }> = {
                kosong: {
                  label: 'Kosong · Siap Pakai',
                  border: 'border-slate-200 bg-white',
                  text: 'text-emerald-700',
                },
                terisi: {
                  label: 'Sedang Terisi',
                  border: 'border-blue-300 bg-blue-50/40',
                  text: 'text-blue-700',
                },
                menunggu_bayar: {
                  label: 'Menunggu Pembayaran',
                  border: 'border-amber-300 bg-amber-50/50',
                  text: 'text-amber-700',
                },
              };
              const meta = statusMeta[table.status];

              return (
                <div
                  key={table.id}
                  className={`flex flex-col justify-between rounded-2xl border p-5 space-y-4 ${meta.border}`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-base font-bold text-slate-900">{table.number}</span>
                      <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                        <Users className="h-3.5 w-3.5" />
                        {table.capacity} kursi
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">Area {table.zone}</p>
                    <p className={`mt-2 text-xs font-semibold ${meta.text}`}>{meta.label}</p>

                    {table.guestName && (
                      <div className="mt-3 rounded-xl border border-slate-200/80 bg-white p-2.5 text-xs">
                        <p className="font-semibold text-slate-900">{table.guestName}</p>
                        <p className="text-[11px] text-slate-500">
                          Sejak {table.occupiedSince}
                          {table.activeInvoice ? ` · ${table.activeInvoice}` : ''}
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-200/60 text-xs">
                    {table.status === 'kosong' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => updateTableStatus(table.id, 'terisi', 'Tamu Dine-in')}
                          className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 font-medium text-slate-700 hover:bg-slate-50"
                        >
                          Tandai Terisi
                        </button>
                        <button
                          type="button"
                          onClick={() => onNavigate('pos')}
                          className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-blue-600 px-3 py-2 font-semibold text-white hover:bg-blue-700"
                        >
                          <Utensils className="h-3 w-3" />
                          Order
                        </button>
                      </>
                    ) : (
                      <>
                        {table.status === 'terisi' && (
                          <button
                            type="button"
                            onClick={() => updateTableStatus(table.id, 'menunggu_bayar')}
                            className="flex-1 rounded-lg border border-amber-300 bg-white px-2.5 py-2 font-medium text-amber-700 hover:bg-amber-50"
                          >
                            Minta Bill
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => updateTableStatus(table.id, 'kosong')}
                          className="flex-1 rounded-lg bg-slate-900 px-2.5 py-2 font-semibold text-white hover:bg-slate-800"
                        >
                          Kosongkan
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
