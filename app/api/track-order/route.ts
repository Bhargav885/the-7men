
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceKey) {
      return NextResponse.json(
        { error: "Supabase configuration is missing." },
        { status: 500 }
      );
    }

    // Server-side Supabase connection
    const supabase = createClient(supabaseUrl, serviceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    // CREATE NEW ORDER
    if (body.action === "create") {
      const { customer, items, total } = body;

      if (
        !customer ||
        !customer.phone ||
        !Array.isArray(items) ||
        items.length === 0 ||
        typeof total !== "number" ||
        !Number.isFinite(total) ||
        total <= 0
      ) {
        return NextResponse.json(
          { error: "Invalid order details." },
          { status: 400 }
        );
      }

      const { data, error } = await supabase
        .from("orders")
        .insert({
          customer,
          items,
          total,
          status: "Pending",
        })
        .select("id")
        .single();

      if (error) {
        console.error("Order save error:", error.message);

        return NextResponse.json(
          { error: "Could not save your order: " + error.message },
          { status: 500 }
        );
      }

      return NextResponse.json(
        { order: data },
        { status: 201 }
      );
    }

    // TRACK EXISTING ORDER
    const orderId = String(body.orderId ?? "").trim();
    const phone = String(body.phone ?? "").replace(/\D/g, "");

    if (!orderId || !phone) {
      return NextResponse.json(
        { error: "Enter your Order ID and phone number." },
        { status: 400 }
      );
    }

    if (!/^\d+$/.test(orderId) || !/^\d{10}$/.test(phone)) {
      return NextResponse.json(
        { error: "Invalid Order ID or phone number." },
        { status: 400 }
      );
    }

    const numericOrderId = Number(orderId);

    if (!Number.isSafeInteger(numericOrderId) || numericOrderId <= 0) {
      return NextResponse.json(
        { error: "Invalid Order ID." },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from("orders")
      .select("id, status, created_at")
      .eq("id", numericOrderId)
      .filter("customer->>phone", "eq", phone)
      .maybeSingle();

    if (error) {
      console.error("Tracking error:", error.message);

      return NextResponse.json(
        { error: "Unable to track your order." },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json(
        { error: "Order not found. Check your details." },
        { status: 404 }
      );
    }

    return NextResponse.json({ order: data });

  } catch (error) {
    console.error("API error:", error);

    return NextResponse.json(
      { error: "Something went wrong." },
      { status: 500 }
    );
  }
}
