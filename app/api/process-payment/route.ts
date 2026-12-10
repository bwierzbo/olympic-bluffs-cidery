import { NextRequest, NextResponse } from 'next/server';
import { getSquareClient, getSquarePublicConfig } from '@/lib/square';
import { createOrder } from '@/lib/orders';
import { Order, OrderItem } from '@/lib/types';
import { randomBytes, randomUUID } from 'crypto';
import { sendOrderConfirmation, sendFarmNotification } from '@/lib/email';
import { chargeCard, describeDecline, SquareApiError } from '@/lib/payments';
import { isFreeShippingActive, lavenderShippingCents, LAVENDER_SHIPPING_CENTS } from '@/lib/promo';

// Shape of an item from the checkout request body
interface CheckoutItem {
  productId: string;
  name: string;
  quantity: number;
  price: number;
  variation?: { id: string; name: string };
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { sourceId, amount, customerInfo, fulfillmentMethod, shippingAddress, items } = body;

    // Validate required fields
    if (!sourceId || !amount) {
      return NextResponse.json(
        { success: false, error: 'Missing required fields' },
        { status: 400 }
      );
    }

    const client = getSquareClient();
    const { locationId } = getSquarePublicConfig();

    // Calculate amounts
    // Shipping is the flat rate, or free while the lavender promotion runs
    // (lib/promo.ts). A checkout page opened on one side of the promotion's
    // first or last midnight can be paid on the other; the customer is then
    // charged what the page showed them, for up to an hour.
    let shippingCost = fulfillmentMethod === 'shipping' ? lavenderShippingCents() : 0;
    if (fulfillmentMethod === 'shipping' && Array.isArray(items)) {
      const itemsTotal = items.reduce((sum: number, item: CheckoutItem) => sum + item.price * item.quantity, 0);
      const shown = amount - itemsTotal;
      const hour = 60 * 60 * 1000;
      if (shown === 0 && shippingCost > 0 && isFreeShippingActive(new Date(Date.now() - hour))) {
        shippingCost = 0;
      } else if (shown === LAVENDER_SHIPPING_CENTS && shippingCost === 0 && !isFreeShippingActive(new Date(Date.now() - hour))) {
        shippingCost = LAVENDER_SHIPPING_CENTS;
      }
    }
    const subtotal = amount - shippingCost;

    // Our order id, also sent to Square as the order's reference. The random
    // part keeps it unguessable: the public order page (/orders/[orderId]) is
    // reached by id alone and shows the customer's contact details.
    // `OB-<ms timestamp>-<16 hex>` is 33 characters (Square allows 40).
    const orderId = `OB-${Date.now()}-${randomBytes(8).toString('hex')}`;

    // 1. Create a Square Order first so it shows as "Online" in dashboard
    const squareOrderResult = await client.orders.create({
      order: {
        locationId,
        referenceId: orderId,
        source: { name: 'Olympic Bluffs Website' },
        lineItems: items.map((item: CheckoutItem) => ({
          name: item.name,
          quantity: String(item.quantity),
          basePriceMoney: {
            amount: BigInt(item.price),
            currency: 'USD',
          },
          ...(item.variation ? { note: item.variation.name } : {}),
        })),
        ...(shippingCost > 0
          ? {
              serviceCharges: [
                {
                  name: 'Shipping',
                  amountMoney: { amount: BigInt(shippingCost), currency: 'USD' },
                  calculationPhase: 'TOTAL_PHASE' as const,
                },
              ],
            }
          : {}),
      },
      idempotencyKey: randomUUID(),
    });

    const squareOrderId = squareOrderResult.order?.id;

    // 2. Charge the card, attached to the Square Order (shared helper, also
    //    used by event registrations).
    const payment = await chargeCard({
      sourceId,
      amountCents: amount,
      squareOrderId,
      buyerEmail: customerInfo?.email,
    });

    {
      const paymentId = payment.paymentId;

      // Transform cart items to order items
      const orderItems: OrderItem[] = items.map((item: CheckoutItem) => ({
        productId: item.productId,
        name: item.name,
        quantity: item.quantity,
        price: item.price,
        variation: item.variation,
      }));

      // Save order to our database. The card is already charged, so a
      // failure here must not lose the order: fall back to the in-memory copy
      // and tell the farm it is missing from the dashboard.
      const orderData = {
        id: orderId,
        items: orderItems,
        customerInfo,
        fulfillmentMethod,
        shippingAddress,
        subtotal,
        shippingCost,
        tax: 0,
        total: amount,
        paymentId,
      };
      let order: Order;
      let notSaved = false;
      try {
        order = await createOrder(orderData);
        console.log('Order created successfully:', orderId);
      } catch (orderError) {
        notSaved = true;
        console.error(`PAID ORDER NOT SAVED: ${orderId} (payment ${paymentId})`, orderError);
        const now = new Date().toISOString();
        order = {
          ...orderData,
          status: 'confirmed',
          createdAt: now,
          updatedAt: now,
          statusHistory: [{ status: 'confirmed', timestamp: now, note: 'Order confirmed and payment received' }],
        };
      }

      // Send email notifications
      try {
        await Promise.all([
          sendOrderConfirmation(order),
          sendFarmNotification(order, { notSaved }),
        ]);
        console.log('Email notifications sent successfully');
      } catch (emailError) {
        console.error('Failed to send email notifications:', emailError);
      }

      return NextResponse.json({
        success: true,
        orderId,
        payment: {
          id: payment.paymentId,
          status: payment.status,
          receiptUrl: payment.receiptUrl,
        },
      });
    }
  } catch (error: unknown) {
    const err = error as SquareApiError;
    console.error('Payment processing error:', error);

    // Declined card: return a user-friendly message
    const decline = describeDecline(error);
    if (decline) {
      return NextResponse.json({ success: false, error: decline }, { status: 400 });
    }

    // Extract error message from Square API error
    let errorMessage = 'Payment failed. Please try again.';
    if (err.errors && err.errors.length > 0) {
      errorMessage = err.errors[0].detail || errorMessage;
    }

    return NextResponse.json(
      {
        success: false,
        error: errorMessage,
      },
      { status: 500 }
    );
  }
}
