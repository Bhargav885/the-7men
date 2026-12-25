
import { NextResponse } from "next/server";
import Razorpay from "razorpay";
import crypto from "crypto";
import { createClient } from "@supabase/supabase-js";

export async function POST(request: Request) {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    } = await request.json();

    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!keyId || !keySecret || !supabaseUrl || !serviceKey) {
      return NextResponse.json(
        { error: "Server configuration is missing." },
        { status: 500 }
      );
    }

    if (
      typeof razorpay_order_id !== "string" ||
      typeof razorpay_payment_id !== "string" ||
      typeof razorpay_signature !== "string" ||
      !/^[a-f0-9]{64}$/i.test(razorpay_signature)
    ) {
      return NextResponse.json(
        { error: "Invalid payment details." },
        { status: 400 }
      );
    }

    const expectedSignature = crypto
      .createHmac("sha256", keySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    const signatureBuffer = Buffer.from(razorpay_signature, "hex");
    const expectedBuffer = Buffer.from(expectedSignature, "hex");

    if (
      signatureBuffer.length !== expectedBuffer.length ||
      !crypto.timingSafeEqual(signatureBuffer, expectedBuffer)
    ) {
      return NextResponse.json(
        { error: "Payment verification failed." },
        { status: 400 }
      );
    }

    const razorpay = new Razorpay({
      key_id: keyId,
      key_secret: keySecret,
    });

    const [razorpayOrder, payment] = await Promise.all([
      razorpay.orders.fetch(razorpay_order_id),
      razorpay.payments.fetch(razorpay_payment_id),
    ]);

    if (
      payment.order_id !== razorpay_order_id ||
      payment.amount !== razorpayOrder.amount ||
      payment.currency !== "INR" ||
      razorpayOrder.currency !== "INR" ||
      payment.status !== "captured"
    ) {
      return NextResponse.json(
        { error: "Payment is not successfully captured." },
        { status: 400 }
      );
    }

    const supabase = createClient(supabaseUrl, serviceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    const { data: existingPayment, error: lookupError } = await supabase
      .from("orders")
      .select("id, razorpay_order_id, payment_status")
      .eq("razorpay_payment_id", razorpay_payment_id)
      .maybeSingle();

    if (lookupError) {
      console.error("Payment lookup error:", lookupError.message);
      return NextResponse.json(
        { error: "Could not check payment record." },
        { status: 500 }
      );
    }

    if (existingPayment) {
      return NextResponse.json({
        success: true,
        order: { id: existingPayment.id },
        message: "Payment already recorded.",
      });
    }

    const { data: pendingOrder, error: orderError } = await supabase
      .from("orders")
      .select("id, total, payment_status")
      .eq("razorpay_order_id", razorpay_order_id)
      .maybeSingle();

    if (orderError || !pendingOrder) {
      return NextResponse.json(
        { error: "Original order was not found." },
        { status: 404 }
      );
    }

    if (pendingOrder.payment_status === "Paid") {
      return NextResponse.json(
        { error: "This order is already marked as paid." },
        { status: 409 }
      );
    }

    if (
      Number(pendingOrder.total) * 100 !== razorpayOrder.amount
    ) {
      return NextResponse.json(
        { error: "Order amount does not match payment." },
        { status: 400 }
      );
    }

    const { data: updatedOrder, error: updateError } = await supabase
      .from("orders")
      .update({
        payment_status: "Paid",
        payment_method: "Razorpay",
        razorpay_payment_id,
      })
      .eq("id", pendingOrder.id)
      .eq("payment_status", "Pending")
      .select("id")
      .maybeSingle();

    if (updateError) {
      console.error("Order update error:", updateError.message);
      return NextResponse.json(
        { error: "Could not update payment record." },
        { status: 500 }
      );
    }

    if (!updatedOrder) {
      return NextResponse.json(
        { error: "Order payment was already processed. Please refresh." },
        { status: 409 }
      );
    }

    return NextResponse.json({
      success: true,
      order: updatedOrder,
      message: "Payment verified successfully.",
    });
  } catch (error) {
    console.error("Payment verification error:", error);

    return NextResponse.json(
      { error: "Unable to verify payment." },
      { status: 500 }
    );
  }
}
