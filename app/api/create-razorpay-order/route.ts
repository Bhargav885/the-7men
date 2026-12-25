
import { NextResponse } from "next/server";
import Razorpay from "razorpay";
import { createClient } from "@supabase/supabase-js";

type CartItem = {
  id: number;
  size: string;
};

type Customer = {
  name: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
};

export async function POST(request: Request) {
  try {
    const { items, customer } = await request.json() as {
      items: CartItem[];
      customer: Customer;
    };

    if (!Array.isArray(items) || items.length === 0 || items.length > 20) {
      return NextResponse.json(
        { error: "Invalid order items." },
        { status: 400 }
      );
    }

    if (
      !customer ||
      typeof customer.name !== "string" ||
      !customer.name.trim() ||
      typeof customer.phone !== "string" ||
      !/^\d{10}$/.test(customer.phone) ||
      typeof customer.address !== "string" ||
      !customer.address.trim() ||
      typeof customer.city !== "string" ||
      !customer.city.trim() ||
      typeof customer.state !== "string" ||
      !customer.state.trim() ||
      typeof customer.pincode !== "string" ||
      !/^\d{6}$/.test(customer.pincode)
    ) {
      return NextResponse.json(
        { error: "Please enter valid delivery details." },
        { status: 400 }
      );
    }

    for (const item of items) {
      if (
        !item ||
        !Number.isSafeInteger(item.id) ||
        item.id <= 0 ||
        typeof item.size !== "string" ||
        !item.size.trim()
      ) {
        return NextResponse.json(
          { error: "Invalid product or size." },
          { status: 400 }
        );
      }
    }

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

    const supabase = createClient(supabaseUrl, serviceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    const productIds = [...new Set(items.map((item) => item.id))];

    const { data: products, error: productError } = await supabase
      .from("products")
      .select("id, name, price, images, available_sizes, stock")
      .in("id", productIds);

    if (productError) {
      console.error("Product lookup error:", productError.message);

      return NextResponse.json(
        { error: "Could not verify products. Please try again." },
        { status: 500 }
      );
    }

    if (!products || products.length !== productIds.length) {
      return NextResponse.json(
        { error: "One or more products are no longer available." },
        { status: 400 }
      );
    }

    const productMap = new Map(
      products.map((product) => [Number(product.id), product])
    );

    const requestedStock: Record<string, number> = {};
    const orderItems = [];
    let totalRupees = 0;

    for (const item of items) {
      const product = productMap.get(item.id);

      if (!product) {
        return NextResponse.json(
          { error: "Product not found." },
          { status: 400 }
        );
      }

      const availableSizes = Array.isArray(product.available_sizes)
        ? product.available_sizes
        : [];

      if (!availableSizes.includes(item.size)) {
        return NextResponse.json(
          { error: `${product.name} is not available in size ${item.size}.` },
          { status: 400 }
        );
      }

      const stock = product.stock || {};
      const stockKey = `${item.id}:${item.size}`;

      requestedStock[stockKey] = (requestedStock[stockKey] || 0) + 1;

      const availableStock = Number(stock[item.size] ?? 0);

      if (
        !Number.isFinite(availableStock) ||
        availableStock < requestedStock[stockKey]
      ) {
        return NextResponse.json(
          {
            error: `${product.name} in size ${item.size} is out of stock or has insufficient stock.`,
          },
          { status: 400 }
        );
      }

      const price = Number(product.price);

      if (!Number.isFinite(price) || price <= 0) {
        return NextResponse.json(
          { error: "Invalid product price." },
          { status: 400 }
        );
      }

      const images = Array.isArray(product.images)
        ? product.images
        : [];

      orderItems.push({
        id: Number(product.id),
        name: product.name,
        size: item.size,
        price,
        image: images[0] || "",
      });

      totalRupees += price;
    }

    const razorpay = new Razorpay({
      key_id: keyId,
      key_secret: keySecret,
    });

    const razorpayOrder = await razorpay.orders.create({
      amount: Math.round(totalRupees * 100),
      currency: "INR",
      receipt: `order_${Date.now()}`,
    });

    const { data: savedOrder, error: saveError } = await supabase
      .from("orders")
      .insert({
        customer: {
          name: customer.name.trim(),
          phone: customer.phone,
          address: customer.address.trim(),
          city: customer.city.trim(),
          state: customer.state.trim(),
          pincode: customer.pincode,
        },
        items: orderItems,
        total: totalRupees,
        status: "Pending",
        payment_method: "Razorpay",
        payment_status: "Pending",
        razorpay_order_id: razorpayOrder.id,
      })
      .select("id")
      .single();

    if (saveError || !savedOrder) {
      console.error("Pending order save error:", saveError?.message);

      return NextResponse.json(
        { error: "Could not save your order. Please try again." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      orderId: razorpayOrder.id,
      localOrderId: savedOrder.id,
      amount: razorpayOrder.amount,
      currency: razorpayOrder.currency,
      keyId,
    });
  } catch (error) {
    console.error("Razorpay order creation failed:", error);

    return NextResponse.json(
      { error: "Unable to create payment order." },
      { status: 500 }
    );
  }
}
