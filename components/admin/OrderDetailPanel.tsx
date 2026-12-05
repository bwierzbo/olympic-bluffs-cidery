'use client';

import { useState } from 'react';
import { OrderStatus } from '@/lib/types';
import { useOrderDetail } from '@/lib/hooks/useOrderDetail';
import { useStatusUpdate } from '@/lib/hooks/useStatusUpdate';
import StatusBadge from './StatusBadge';
import OrderActions from './OrderActions';
import AuditTimeline from './AuditTimeline';
import TrackingInput from './TrackingInput';
import NoteInput from './NoteInput';
import StatusTransitionModal from './StatusTransitionModal';

interface OrderDetailPanelProps {
  orderId: string | null;
  onClose: () => void;
  onOrderUpdated: (orderId: string, newStatus?: OrderStatus) => void;
}

function formatCents(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

interface ShippingAddressLike {
  fullName: string;
  addressLine1: string;
  addressLine2?: string | null;
  city: string;
  state: string;
  postalCode: string;
}

function formatAddressForPirateShip(addr: ShippingAddressLike): string {
  return [
    addr.fullName,
    addr.addressLine1,
    addr.addressLine2 || '',
    `${addr.city}, ${addr.state} ${addr.postalCode}`,
  ]
    .filter(Boolean)
    .join('\n');
}

export default function OrderDetailPanel({ orderId, onClose, onOrderUpdated }: OrderDetailPanelProps) {
  const { order, auditLog, loading, error, refetch } = useOrderDetail(orderId);

  const [transitionTarget, setTransitionTarget] = useState<OrderStatus | null>(null);
  const [auditExpanded, setAuditExpanded] = useState(false);
  const [addressCopied, setAddressCopied] = useState(false);

  const { updating, updateStatus, addTracking, addNote } = useStatusUpdate({
    onSuccess: (id, newStatus) => {
      refetch();
      onOrderUpdated(id, newStatus);
    },
  });

  if (!orderId) return null;

  const handleTransition = (_orderId: string, toStatus: OrderStatus) => {
    setTransitionTarget(toStatus);
  };

  const handleConfirmTransition = async (data: { note?: string; trackingNumber?: string }) => {
    if (!order || !transitionTarget) return;

    // A tracking number entered in the shipped dialog goes with the status
    // change, so the server saves it before sending the shipped email.
    const trackingNumber = transitionTarget === 'shipped' ? data.trackingNumber : undefined;
    const result = await updateStatus(order.id, transitionTarget, data.note, trackingNumber);
    if (result.success) {
      setTransitionTarget(null);
    }
  };

  const handleAddTracking = async (trackingNumber: string) => {
    if (!order) return;
    await addTracking(order.id, trackingNumber);
  };

  const handleAddNote = async (note: string) => {
    if (!order) return;
    await addNote(order.id, note);
  };

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-40"
        style={{ backgroundColor: 'rgba(0, 0, 0, 0.3)' }}
        onClick={onClose}
      />

      {/* Panel */}
      <div className="fixed inset-y-0 right-0 z-50 w-full max-w-lg bg-white shadow-xl overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between z-10">
          <div className="flex items-center gap-3">
            <h2 className="text-lg font-semibold text-gray-900">Order Detail</h2>
            {order && <StatusBadge status={order.status} size="md" />}
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="px-6 py-4 space-y-6">
          {loading && !order && (
            <div className="space-y-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-16 bg-gray-100 rounded animate-pulse" />
              ))}
            </div>
          )}

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-md text-sm">
              {error}
            </div>
          )}

          {order && (
            <>
              {/* Order ID + Actions */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="font-mono text-sm font-medium text-gray-900">{order.id}</span>
                  <span className="text-xs text-gray-400">{formatDate(order.createdAt)}</span>
                </div>
                <OrderActions
                  orderId={order.id}
                  status={order.status}
                  fulfillmentMethod={order.fulfillmentMethod}
                  onTransition={handleTransition}
                />
              </div>

              {/* Customer Info */}
              <section>
                <h3 className="text-sm font-semibold text-gray-700 mb-2">Customer</h3>
                <div className="bg-gray-50 rounded-md p-3 text-sm space-y-1">
                  <p className="font-medium text-gray-900">
                    {order.customerInfo.firstName} {order.customerInfo.lastName}
                  </p>
                  <p className="text-gray-600">{order.customerInfo.email}</p>
                  <p className="text-gray-600">{order.customerInfo.phone}</p>
                </div>
              </section>

              {/* Fulfillment */}
              <section>
                <h3 className="text-sm font-semibold text-gray-700 mb-2">Fulfillment</h3>
                <div className="bg-gray-50 rounded-md p-3 text-sm">
                  <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
                    order.fulfillmentMethod === 'pickup'
                      ? 'bg-green-50 text-green-700'
                      : 'bg-blue-50 text-blue-700'
                  }`}>
                    {order.fulfillmentMethod === 'pickup' ? 'Pickup' : 'Shipping'}
                  </span>

                  {order.shippingAddress && (
                    <>
                      <div className="mt-2 text-gray-600 space-y-0.5">
                        <p>{order.shippingAddress.fullName}</p>
                        <p>{order.shippingAddress.addressLine1}</p>
                        {order.shippingAddress.addressLine2 && (
                          <p>{order.shippingAddress.addressLine2}</p>
                        )}
                        <p>
                          {order.shippingAddress.city}, {order.shippingAddress.state}{' '}
                          {order.shippingAddress.postalCode}
                        </p>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            await navigator.clipboard.writeText(
                              formatAddressForPirateShip(order.shippingAddress!)
                            );
                            setAddressCopied(true);
                            setTimeout(() => setAddressCopied(false), 1500);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-sage-700 bg-white border border-sage-300 rounded hover:bg-sage-50"
                        >
                          {addressCopied ? 'Copied!' : 'Copy Address'}
                        </button>
                        <a
                          href="https://ship.pirateship.com/ship/single"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-sage-600 rounded hover:bg-sage-700"
                        >
                          Open Pirate Ship
                          <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" />
                          </svg>
                        </a>
                      </div>
                    </>
                  )}
                </div>
              </section>

              {/* Tracking (for shipping orders) */}
              {order.fulfillmentMethod === 'shipping' && (
                <section>
                  <h3 className="text-sm font-semibold text-gray-700 mb-2">Tracking</h3>
                  <TrackingInput
                    currentTracking={order.trackingNumber}
                    onSubmit={handleAddTracking}
                    updating={updating}
                  />
                </section>
              )}

              {/* Items */}
              <section>
                <h3 className="text-sm font-semibold text-gray-700 mb-2">Items</h3>
                <div className="border border-gray-200 rounded-md divide-y divide-gray-100">
                  {order.items.map((item, i) => (
                    <div key={i} className="px-3 py-2 flex justify-between items-center text-sm">
                      <div>
                        <span className="text-gray-900">{item.name}</span>
                        {item.variation && (
                          <span className="text-gray-400 ml-1">({item.variation.name})</span>
                        )}
                        <span className="text-gray-400 ml-2">x{item.quantity}</span>
                      </div>
                      <span className="text-gray-700 font-medium">
                        {formatCents(item.price * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Totals */}
                <div className="mt-2 space-y-1 text-sm">
                  <div className="flex justify-between text-gray-500">
                    <span>Subtotal</span>
                    <span>{formatCents(order.subtotal)}</span>
                  </div>
                  {order.shippingCost > 0 && (
                    <div className="flex justify-between text-gray-500">
                      <span>Shipping</span>
                      <span>{formatCents(order.shippingCost)}</span>
                    </div>
                  )}
                  {order.tax > 0 && (
                    <div className="flex justify-between text-gray-500">
                      <span>Tax</span>
                      <span>{formatCents(order.tax)}</span>
                    </div>
                  )}
                  <div className="flex justify-between font-semibold text-gray-900 border-t border-gray-200 pt-1">
                    <span>Total</span>
                    <span>{formatCents(order.total)}</span>
                  </div>
                </div>
              </section>

              {/* Admin Notes */}
              <section>
                <h3 className="text-sm font-semibold text-gray-700 mb-2">Notes</h3>
                {order.adminNotes && (
                  <div className="bg-yellow-50 border border-yellow-200 rounded-md p-3 mb-2 text-sm text-gray-700">
                    {order.adminNotes}
                  </div>
                )}
                <NoteInput onSubmit={handleAddNote} updating={updating} />
              </section>

              {/* Audit Timeline */}
              <section>
                <button
                  onClick={() => setAuditExpanded(!auditExpanded)}
                  className="flex items-center gap-1 text-sm font-semibold text-gray-700 mb-2 hover:text-gray-900"
                >
                  <svg
                    className={`h-4 w-4 transition-transform ${auditExpanded ? 'rotate-90' : ''}`}
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth="2"
                    stroke="currentColor"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                  </svg>
                  Activity
                  {auditLog.length > 0 && (
                    <span className="text-xs font-normal text-gray-400 ml-1">({auditLog.length})</span>
                  )}
                </button>
                {auditExpanded && <AuditTimeline entries={auditLog} loading={loading} />}
              </section>
            </>
          )}
        </div>
      </div>

      {/* Status Transition Modal */}
      {order && transitionTarget && (
        <StatusTransitionModal
          isOpen={true}
          onClose={() => setTransitionTarget(null)}
          onConfirm={handleConfirmTransition}
          orderId={order.id}
          fromStatus={order.status}
          toStatus={transitionTarget}
          fulfillmentMethod={order.fulfillmentMethod}
          updating={updating}
        />
      )}
    </>
  );
}
