import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth';
import { getOrder, setTrackingNumber, updateOrderStatus } from '@/lib/orders';
import { validateTransition } from '@/lib/status-transitions';
import { prisma } from '@/lib/prisma';
import { OrderStatus } from '@/lib/types';
import { sendStatusEmail } from '@/lib/email';

/**
 * POST /api/admin/orders/[orderId]/status
 * Update order status with transition validation, audit log, and email notifications.
 *
 * Body: { status: OrderStatus, note?: string, trackingNumber?: string }
 *
 * A trackingNumber is accepted only with status 'shipped'. It is saved (with
 * its own tracking_added audit entry) before the status changes, so the
 * shipped email includes it. Without one, the shipped email uses a tracking
 * number saved earlier, if any.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ orderId: string }> },
) {
  const authError = requireAdmin(request);
  if (authError) return authError;

  const { orderId } = await params;

  let body: { status?: string; note?: string; trackingNumber?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'INVALID_JSON', detail: 'Request body must be valid JSON' },
      { status: 400 },
    );
  }

  const { status: newStatus, note } = body;

  if (!newStatus) {
    return NextResponse.json(
      { error: 'MISSING_FIELD', detail: "'status' is required" },
      { status: 400 },
    );
  }

  let trackingNumber: string | undefined;
  if (body.trackingNumber !== undefined && body.trackingNumber !== null && body.trackingNumber !== '') {
    if (typeof body.trackingNumber !== 'string' || !body.trackingNumber.trim()) {
      return NextResponse.json(
        { error: 'INVALID_FIELD', detail: "'trackingNumber' must be a non-empty string" },
        { status: 400 },
      );
    }
    if (newStatus !== 'shipped') {
      return NextResponse.json(
        { error: 'INVALID_FIELD', detail: "'trackingNumber' is only accepted with status 'shipped'" },
        { status: 400 },
      );
    }
    trackingNumber = body.trackingNumber;
  }

  // Fetch current order
  const order = await getOrder(orderId);
  if (!order) {
    return NextResponse.json(
      { error: 'NOT_FOUND', detail: `Order '${orderId}' not found` },
      { status: 404 },
    );
  }

  // Validate transition
  const validation = validateTransition(
    { status: order.status, fulfillmentMethod: order.fulfillmentMethod },
    newStatus as OrderStatus,
    note,
  );

  if (!validation.valid) {
    return NextResponse.json(
      {
        error: validation.errorCode,
        detail: validation.detail,
        allowedTransitions: validation.allowedTransitions,
      },
      { status: 422 },
    );
  }

  const fromStatus = order.status;

  // Save the tracking number first, so the order read back by
  // updateOrderStatus (and the shipped email built from it) carries it.
  if (trackingNumber) {
    const current = await prisma.order.findUnique({
      where: { id: orderId },
      select: { trackingNumber: true },
    });
    await setTrackingNumber(orderId, trackingNumber, current?.trackingNumber ?? null);
  }

  // Update order status (appends to statusHistory JSON for backward compat)
  const updatedOrder = await updateOrderStatus(orderId, newStatus as OrderStatus, note);

  if (!updatedOrder) {
    return NextResponse.json(
      { error: 'UPDATE_FAILED', detail: 'Failed to update order status' },
      { status: 500 },
    );
  }

  // Create audit log entry
  await prisma.orderAuditLog.create({
    data: {
      orderId,
      action: 'status_change',
      actor: 'admin',
      fromStatus,
      toStatus: newStatus,
      note: note || null,
    },
  });

  // Fire-and-forget email notification for the new status (failures are logged, never fail the update)
  sendStatusEmail(updatedOrder, newStatus as OrderStatus).catch(err =>
    console.error(`Failed to send ${newStatus} email:`, err),
  );

  return NextResponse.json({
    order: updatedOrder,
    transition: { from: fromStatus, to: newStatus },
  });
}
