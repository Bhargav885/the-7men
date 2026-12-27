
import { NextResponse } from "next/server";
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
    const body = await request.json();

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceKey) {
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

    // CREATE A COD ORDER
    if (body.action === "create") {
      const { customer, items } = body as {
        customer: Customer;
        items: CartItem[];
      };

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

      if (!Array.isArray(items) || items.length === 0 || items.length > 20) {
        return NextResponse.json(
          { error: "Invalid order items." },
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
      let total = 0;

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
            {
              error: `${product.name} is not available in size ${item.size}.`,
            },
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

        total += price;
      }

      const { data: order, error: orderError } = await supabase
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
          total,
          status: "Pending",
          payment_method: "COD",
          payment_status: "Pending",
        })
        .select("id")
        .single();

      if (orderError || !order) {
        console.error("COD order creation error:", orderError?.message);

        return NextResponse.json(
          { error: "Could not place your order. Please try again." },
          { status: 500 }
        );
      }

      return NextResponse.json({
        success: true,
        orderId: order.id,
      });
    }

    // TRACK AN EXISTING ORDER
    const { orderId, phone } = body;

    if (
      !orderId ||
      !/^\d+$/.test(String(orderId)) ||
      typeof phone !== "string" ||
      !/^\d{10}$/.test(phone)
    ) {
      return NextResponse.json(
        { error: "Please enter a valid order ID and phone number." },
        { status: 400 }
      );
    }

    const { data: order, error } = await supabase
      .from("orders")
      .select(
        "id, status, created_at, current_location, expected_delivery_date, delivered_at"
      )
      .eq("id", orderId)
      .eq("customer->>phone", phone)
      .maybeSingle();

    if (error) {
      console.error("Order tracking error:", error.message);

      return NextResponse.json(
        { error: "Unable to track your order. Please try again." },
        { status: 500 }
      );
    }

    if (!order) {
      return NextResponse.json(
        { error: "No order found. Please check your order ID and phone number." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      id: order.id,
      status: order.status,
      created_at: order.created_at,
      current_location: order.current_location,
      expected_delivery_date: order.expected_delivery_date,
      delivered_at: order.delivered_at,
    });
  } catch (error) {
    console.error("Order API error:", error);

    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 }
    );
  }
}
