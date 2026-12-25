
"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { supabase } from "../supabase";

type Product = {
  id: number;
  name: string;
  category: string;
  price: number;
  image: string;
  tag: string;
};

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

type OrderItem = {
  name: string;
  size: string;
  price: number;
  image: string;
};

type Order = {
  id: number;
  customer: Customer;
  items: OrderItem[];
  total: number;
  status: string;
  created_at: string;
};

const products: Product[] = [
  {
    id: 1,
    name: "T-SHIRTS",
    category: "OVERSIZED COLLECTION",
    price: 600,
    image:
      "https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=900",
    tag: "BESTSELLER",
  },
  {
    id: 2,
    name: "URBAN STREET SHIRT",
    category: "STREET COLLECTION",
    price: 599,
    image:
      "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=900",
    tag: "NEW ARRIVAL",
  },
  {
    id: 3,
    name: "PANTS",
    category: "BAGGY JEANS COLLECTION",
    price: 799,
    image:
      "https://offduty.in/cdn/shop/files/BrokenBlueSuperBaggyJeans_1_1.png?format=webp&v=1773211935&width=1024",
    tag: "TRENDING",
  },
];

const inputStyle =
  "w-full border border-gray-300 bg-white px-4 py-3 text-black outline-none focus:border-black";

const emptyCustomer: Customer = {
  name: "",
  phone: "",
  address: "",
  city: "",
  state: "",
  pincode: "",
};

export default function Home() {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedSizes, setSelectedSizes] = useState<Record<number, string>>(
    {}
  );

  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [orderPlaced, setOrderPlaced] = useState(false);
  const [lastOrderTotal, setLastOrderTotal] = useState(0);
  const [lastOrderId, setLastOrderId] = useState<number | null>(null);
  const [trackingOrderId, setTrackingOrderId] = useState("");
  const [trackingPhone, setTrackingPhone] = useState("");
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [trackingError, setTrackingError] = useState("");
  const [trackingResult, setTrackingResult] = useState<{
    id: number;
    status: string;
    created_at: string;
  } | null>(null);
  const [placingOrder, setPlacingOrder] = useState(false);

  const [ownerOpen, setOwnerOpen] = useState(false);
  const [ownerLoggedIn, setOwnerLoggedIn] = useState(false);
  const [ownerEmail, setOwnerEmail] = useState("");
  const [ownerPassword, setOwnerPassword] = useState("");
  const [ownerLoading, setOwnerLoading] = useState(false);
  const [ownerError, setOwnerError] = useState("");

  const [orders, setOrders] = useState<Order[]>([]);
  const [customer, setCustomer] = useState<Customer>(emptyCustomer);

  function addToCart(productId: number) {
    const size = selectedSizes[productId];

    if (!size) {
      alert("Please select a size first!");
      return;
    }

    setCart((previous) => [...previous, { id: productId, size }]);
    setCartOpen(true);
  }

  function removeFromCart(index: number) {
    setCart((previous) => previous.filter((_, i) => i !== index));
  }

  const total = cart.reduce((sum, item) => {
    const product = products.find((p) => p.id === item.id);
    return sum + (product?.price || 0);
  }, 0);

  function updateCustomer(field: keyof Customer, value: string) {
    setCustomer((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  async function placeOrder(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (cart.length === 0) {
      alert("Your bag is empty!");
      return;
    }

    setPlacingOrder(true);

    const orderItems: OrderItem[] = cart.map((item) => {
      const product = products.find((p) => p.id === item.id);

      return {
        name: product?.name ?? "Product",
        size: item.size,
        price: product?.price ?? 0,
        image: product?.image ?? "",
      };
    });

    try {
      const response = await fetch("/api/track-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          customer,
          items: orderItems,
          total,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.order?.id) {
        throw new Error(result.error || "Could not save your order.");
      }

      setLastOrderId(Number(result.order.id));
      setLastOrderTotal(total);
      setCart([]);
      setCheckoutOpen(false);
      setOrderPlaced(true);
    } catch (error) {
      console.error("Order error:", error);
      alert(error instanceof Error ? error.message : "Sorry! Your order could not be saved. Please try again.");
    } finally {
      setPlacingOrder(false);
    }
  }

  async function trackOrder(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setTrackingLoading(true);
    setTrackingError("");
    setTrackingResult(null);

    try {
      const response = await fetch("/api/track-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "track",
          orderId: trackingOrderId,
          phone: trackingPhone,
        }),
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Could not find your order.");
      }
      setTrackingResult(result.order);
    } catch (error) {
      setTrackingError(error instanceof Error ? error.message : "Something went wrong. Please try again.");
    } finally {
      setTrackingLoading(false);
    }
  }

  async function fetchOrders() {
    const { data, error } = await supabase
      .from("orders")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Fetch orders error:", error);
      setOwnerError("Could not load orders. Please try again.");
      return;
    }

    setOrders((data || []) as Order[]);
    setOwnerError("");
  }

  async function openOwner() {
    setOwnerOpen(true);
    setOwnerError("");
    setOwnerLoading(true);

    const { data, error } = await supabase.auth.getSession();

    if (error || !data.session) {
      setOwnerLoggedIn(false);
      setOwnerLoading(false);
      return;
    }

    setOwnerLoggedIn(true);
    await fetchOrders();
    setOwnerLoading(false);
  }



async function ownerLogin(e: FormEvent<HTMLFormElement>) {
  e.preventDefault();
  setOwnerLoading(true);
  setOwnerError("");

  const { data, error } = await supabase.auth.signInWithPassword({
    email: ownerEmail.trim(),
    password: ownerPassword,
  });

  if (error) {
    console.error("SUPABASE LOGIN ERROR:", error.message);
    setOwnerError(error.message);
    setOwnerLoading(false);
    return;
  }

  console.log("LOGIN SUCCESS:", data.user.email);

  setOwnerLoggedIn(true);
  await fetchOrders();
  setOwnerLoading(false);
}


  async function ownerLogout() {
    const { error } = await supabase.auth.signOut();

    if (error) {
      setOwnerError("Could not log out. Please try again.");
      return;
    }

    setOwnerLoggedIn(false);
    setOwnerPassword("");
    setOwnerEmail("");
    setOrders([]);
    setOwnerOpen(false);
  }

  async function updateOrderStatus(id: number, status: string) {
    const { error } = await supabase
      .from("orders")
      .update({ status })
      .eq("id", id);

    if (error) {
      alert("Could not update order status.");
      console.error(error);
      return;
    }

    setOrders((previous) =>
      previous.map((order) =>
        order.id === id ? { ...order, status } : order
      )
    );
  }

  async function deleteOrder(id: number) {
    if (!confirm("Are you sure you want to delete this order?")) {
      return;
    }

    const { error } = await supabase
      .from("orders")
      .delete()
      .eq("id", id);

    if (error) {
      alert("Could not delete order.");
      console.error(error);
      return;
    }

    setOrders((previous) => previous.filter((order) => order.id !== id));
  }

  const pendingOrders = orders.filter(
    (order) => order.status === "Pending"
  ).length;

  const totalSales = orders.reduce(
    (sum, order) => sum + Number(order.total),
    0
  );

  return (
    <main className="min-h-screen bg-black text-white">
      {/* ANNOUNCEMENT */}
      <div className="bg-white py-2 text-center text-xs font-bold tracking-[3px] text-black">
        NEW STREETWEAR COLLECTION OUT NOW
      </div>

      {/* NAVBAR */}
      <nav className="sticky top-0 z-40 flex items-center justify-between border-b border-white/10 bg-black px-5 py-5 md:px-12">
        <a href="#" className="text-2xl font-black tracking-[4px]">
          THE-7MEN
        </a>

        <div className="hidden gap-8 text-sm font-medium md:flex">
          <a href="#home" className="hover:text-gray-400">HOME</a>
          <a href="#products" className="hover:text-gray-400">SHOP</a>
          <a href="#about" className="hover:text-gray-400">ABOUT</a>
        </div>

        <button
          onClick={() => setCartOpen(true)}
          className="border border-white px-4 py-2 text-sm hover:bg-white hover:text-black"
        >
          BAG ({cart.length})
        </button>
      </nav>

      {/* HERO */}
      <section
        id="home"
        className="relative flex min-h-[580px] items-center overflow-hidden md:min-h-[700px]"
      >
        <img
          src="https://images.unsplash.com/photo-1523398002811-999ca8dec234?w=1800"
          alt="Streetwear fashion"
          className="absolute inset-0 h-full w-full object-cover opacity-50"
        />

        <div className="absolute inset-0 bg-gradient-to-r from-black via-black/60 to-transparent" />

        <div className="relative z-10 max-w-3xl px-6 py-24 md:px-16">
          <p className="mb-5 text-sm font-bold tracking-[5px] text-gray-300">
            THE NEW GENERATION OF STREETWEAR
          </p>

          <h1 className="text-6xl font-black leading-none tracking-tight md:text-8xl">
            OWN
            <br />
            YOUR
            <br />
            STYLE.
          </h1>

          <p className="mt-6 max-w-md text-gray-300">
            Discover everyday streetwear made for those who create their own
            identity.
          </p>

          <a
            href="#products"
            className="mt-9 inline-block bg-white px-9 py-4 text-sm font-bold tracking-widest text-black transition hover:bg-gray-300"
          >
            SHOP NOW
          </a>
        </div>
      </section>

      {/* PRODUCTS */}
      <section id="products" className="bg-neutral-950 px-5 py-20 md:px-12">
        <div className="mb-12 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs tracking-[4px] text-gray-400">
              FRESH DROPS
            </p>
            <h2 className="mt-2 text-4xl font-black md:text-5xl">
              NEW ARRIVALS
            </h2>
          </div>

          <p className="text-sm text-gray-400">STYLE THAT SPEAKS.</p>
        </div>

        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((product) => (
            <div key={product.id} className="group">
              <div className="relative h-[420px] overflow-hidden bg-neutral-900">
                <img
                  src={product.image}
                  alt={product.name}
                  className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                />

                <span className="absolute left-4 top-4 bg-white px-3 py-2 text-xs font-bold text-black">
                  {product.tag}
                </span>
              </div>

              <div className="pt-5">
                <p className="text-xs tracking-widest text-gray-400">
                  {product.category}
                </p>
                <h3 className="mt-2 text-xl font-black">{product.name}</h3>
                <p className="mt-2 font-semibold">₹{product.price}</p>
              </div>

              <div className="mt-5 flex gap-3">
                {["M", "L", "XL"].map((size) => (
                  <button
                    key={size}
                    onClick={() =>
                      setSelectedSizes({
                        ...selectedSizes,
                        [product.id]: size,
                      })
                    }
                    className={`h-10 w-12 border text-sm font-bold ${
                      selectedSizes[product.id] === size
                        ? "border-white bg-white text-black"
                        : "border-gray-600 text-white hover:border-white"
                    }`}
                  >
                    {size}
                  </button>
                ))}
              </div>

              <button
                onClick={() => addToCart(product.id)}
                className="mt-4 w-full bg-white py-4 text-sm font-bold tracking-widest text-black transition hover:bg-gray-300"
              >
                ADD TO BAG
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* CUSTOMER ORDER TRACKING */}
      <section id="track-order" className="bg-neutral-950 px-5 py-20 md:px-12">
        <div className="mx-auto max-w-2xl border border-white/20 p-6 md:p-10">
          <p className="text-xs font-bold tracking-[4px] text-gray-400">THE-7MEN ORDER UPDATES</p>
          <h2 className="mt-3 text-3xl font-black md:text-4xl">TRACK YOUR ORDER</h2>
          <p className="mt-3 text-sm leading-6 text-gray-400">
            Enter the Order ID from your confirmation and the mobile number used at checkout.
          </p>

          <form onSubmit={trackOrder} className="mt-8 space-y-5">
            <div>
              <label className="mb-2 block text-sm font-bold">ORDER ID</label>
              <input
                required
                type="text"
                inputMode="numeric"
                value={trackingOrderId}
                onChange={(e) => setTrackingOrderId(e.target.value)}
                placeholder="Example: 12"
                className={inputStyle}
              />
            </div>
            <div>
              <label className="mb-2 block text-sm font-bold">CHECKOUT PHONE NUMBER</label>
              <input
                required
                type="tel"
                inputMode="numeric"
                pattern="[0-9]{10}"
                maxLength={10}
                value={trackingPhone}
                onChange={(e) => setTrackingPhone(e.target.value)}
                placeholder="Enter your 10 digit mobile number"
                className={inputStyle}
              />
            </div>
            {trackingError && <p className="text-sm text-red-400">{trackingError}</p>}
            <button
              type="submit"
              disabled={trackingLoading}
              className="w-full bg-white py-4 font-black tracking-widest text-black disabled:opacity-50"
            >
              {trackingLoading ? "CHECKING ORDER..." : "TRACK ORDER"}
            </button>
          </form>

          {trackingResult && (
            <div className="mt-8 border border-white/20 p-5">
              <p className="text-xs tracking-widest text-gray-400">ORDER #{trackingResult.id}</p>
              <p className="mt-2 text-sm text-gray-400">Order placed: {new Date(trackingResult.created_at).toLocaleString()}</p>
              <p className="mt-4 text-xs font-bold tracking-widest text-gray-400">CURRENT STATUS</p>
              <p className="mt-2 text-2xl font-black">{trackingResult.status}</p>
            </div>
          )}
        </div>
      </section>

      {/* ABOUT */}
      <section id="about" className="px-6 py-24 text-center md:px-20">
        <p className="text-xs tracking-[5px] text-gray-400">WHO WE ARE</p>

        <h2 className="mt-5 text-4xl font-black md:text-6xl">
          NOT JUST FASHION.
          <br />
          IT&apos;S AN IDENTITY.
        </h2>

        <p className="mx-auto mt-7 max-w-2xl leading-8 text-gray-400">
          THE-7MEN brings you modern streetwear inspired by everyday culture.
          Express yourself, stand out, and create your own style.
        </p>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-white/10 px-6 py-10 text-center">
        <h2 className="text-3xl font-black tracking-[5px]">THE-7MEN</h2>

        <p className="mt-4 text-xs tracking-widest text-gray-400">
          STREETWEAR FOR THE NEW GENERATION
        </p>

        <p className="mt-8 text-xs text-gray-500">
          © 2026 THE-7MEN. ALL RIGHTS RESERVED.
        </p>

        <button
          onClick={openOwner}
          className="mt-8 border border-white/30 px-6 py-3 text-xs font-bold tracking-widest hover:bg-white hover:text-black"
        >
          OWNER ORDERS
        </button>
      </footer>

      {/* CART DRAWER */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/70">
          <div className="h-full w-full max-w-md overflow-y-auto bg-white p-6 text-black">
            <div className="flex items-center justify-between border-b pb-5">
              <h2 className="text-2xl font-black">YOUR BAG</h2>

              <button
                onClick={() => setCartOpen(false)}
                className="text-2xl"
              >
                ×
              </button>
            </div>

            {cart.length === 0 ? (
              <p className="py-10 text-center text-gray-500">
                Your bag is empty.
              </p>
            ) : (
              <div className="mt-6 space-y-5">
                {cart.map((item, index) => {
                  const product = products.find((p) => p.id === item.id);
                  if (!product) return null;

                  return (
                    <div
                      key={`${item.id}-${index}`}
                      className="flex gap-4 border-b pb-5"
                    >
                      <img
                        src={product.image}
                        alt={product.name}
                        className="h-24 w-20 object-cover"
                      />

                      <div className="flex-1">
                        <h3 className="font-black">{product.name}</h3>
                        <p className="mt-1 text-sm">Size: {item.size}</p>
                        <p className="mt-2 font-bold">₹{product.price}</p>

                        <button
                          onClick={() => removeFromCart(index)}
                          className="mt-2 text-xs text-red-600 underline"
                        >
                          REMOVE
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="mt-8 border-t pt-5">
              <div className="flex justify-between text-lg font-black">
                <span>TOTAL</span>
                <span>₹{total}</span>
              </div>

              <p className="mt-3 text-xs text-gray-500">
                Payment method: Cash on Delivery
              </p>

              <button
                onClick={() => {
                  setCartOpen(false);
                  setCheckoutOpen(true);
                }}
                disabled={cart.length === 0}
                className="mt-6 w-full bg-black py-4 font-bold tracking-widest text-white disabled:cursor-not-allowed disabled:bg-gray-400"
              >
                PROCEED TO CHECKOUT
              </button>

              <button
                onClick={() => setCartOpen(false)}
                className="mt-3 w-full border border-black py-3 text-sm font-bold"
              >
                CONTINUE SHOPPING
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CHECKOUT */}
      {checkoutOpen && (
        <div className="fixed inset-0 z-[60] overflow-y-auto bg-neutral-950">
          <div className="mx-auto max-w-5xl px-5 py-8 md:px-10">
            <div className="flex items-center justify-between border-b border-white/20 pb-6">
              <h2 className="text-3xl font-black tracking-widest">
                CHECKOUT
              </h2>

              <button
                onClick={() => setCheckoutOpen(false)}
                className="text-3xl"
              >
                ×
              </button>
            </div>

            <form
              onSubmit={placeOrder}
              className="grid gap-12 py-10 md:grid-cols-2"
            >
              <div>
                <h3 className="mb-7 text-2xl font-black">
                  DELIVERY DETAILS
                </h3>

                <div className="space-y-5">
                  <div>
                    <label className="mb-2 block text-sm font-bold">
                      FULL NAME
                    </label>
                    <input
                      required
                      type="text"
                      placeholder="Enter your full name"
                      value={customer.name}
                      onChange={(e) => updateCustomer("name", e.target.value)}
                      className={inputStyle}
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-bold">
                      MOBILE NUMBER
                    </label>
                    <input
                      required
                      type="tel"
                      pattern="[0-9]{10}"
                      maxLength={10}
                      placeholder="10 digit mobile number"
                      value={customer.phone}
                      onChange={(e) => updateCustomer("phone", e.target.value)}
                      className={inputStyle}
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-bold">
                      FULL ADDRESS
                    </label>
                    <textarea
                      required
                      rows={3}
                      placeholder="House number, street, area"
                      value={customer.address}
                      onChange={(e) =>
                        updateCustomer("address", e.target.value)
                      }
                      className={inputStyle}
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-bold">
                      CITY
                    </label>
                    <input
                      required
                      type="text"
                      placeholder="Enter your city"
                      value={customer.city}
                      onChange={(e) => updateCustomer("city", e.target.value)}
                      className={inputStyle}
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-bold">
                      STATE
                    </label>
                    <input
                      required
                      type="text"
                      placeholder="Enter your state"
                      value={customer.state}
                      onChange={(e) => updateCustomer("state", e.target.value)}
                      className={inputStyle}
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-bold">
                      PINCODE
                    </label>
                    <input
                      required
                      type="text"
                      pattern="[0-9]{6}"
                      maxLength={6}
                      placeholder="6 digit pincode"
                      value={customer.pincode}
                      onChange={(e) =>
                        updateCustomer("pincode", e.target.value)
                      }
                      className={inputStyle}
                    />
                  </div>
                </div>
              </div>

              <div>
                <h3 className="mb-7 text-2xl font-black">YOUR ORDER</h3>

                <div className="border border-white/20 p-5">
                  {cart.map((item, index) => {
                    const product = products.find((p) => p.id === item.id);
                    if (!product) return null;

                    return (
                      <div
                        key={`${item.id}-${index}`}
                        className="flex items-center gap-4 border-b border-white/20 py-4"
                      >
                        <img
                          src={product.image}
                          alt={product.name}
                          className="h-20 w-16 object-cover"
                        />

                        <div className="flex-1">
                          <h4 className="font-bold">{product.name}</h4>
                          <p className="mt-1 text-sm text-gray-400">
                            Size: {item.size}
                          </p>
                        </div>

                        <p className="font-bold">₹{product.price}</p>
                      </div>
                    );
                  })}

                  <div className="mt-6 flex justify-between text-lg font-black">
                    <span>TOTAL</span>
                    <span>₹{total}</span>
                  </div>

                  <div className="mt-7 border border-white/30 p-4">
                    <p className="font-bold">CASH ON DELIVERY</p>
                    <p className="mt-2 text-sm text-gray-400">
                      Pay for your order when it arrives at your doorstep.
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={placingOrder}
                    className="mt-7 w-full bg-white py-4 font-black tracking-widest text-black transition hover:bg-gray-300 disabled:opacity-50"
                  >
                    {placingOrder ? "PLACING ORDER..." : "PLACE ORDER"}
                  </button>

                  <p className="mt-4 text-center text-xs text-gray-500">
                    Demo checkout. No real payment is collected.
                  </p>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ORDER CONFIRMATION */}
      {orderPlaced && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/90 px-5">
          <div className="w-full max-w-md bg-white p-8 text-center text-black">
            <div className="text-6xl">✓</div>

            <h2 className="mt-5 text-3xl font-black">ORDER RECEIVED!</h2>

            <p className="mt-4 text-gray-600">
              Thank you, {customer.name}!
            </p>

            <p className="mt-3 text-gray-600">
              Your order total is ₹{lastOrderTotal}.
            </p>

            {lastOrderId !== null && (
              <p className="mt-3 text-lg font-black">YOUR ORDER ID: #{lastOrderId}</p>
            )}
            <p className="mt-2 text-xs text-gray-500">Save this Order ID to track your delivery.</p>

            <p className="mt-2 text-sm font-bold">
              PAYMENT: CASH ON DELIVERY
            </p>

            <p className="mt-5 text-xs text-gray-500">
              Your order has been saved successfully.
            </p>

            <button
              onClick={() => {
                setOrderPlaced(false);
                setCustomer(emptyCustomer);
              }}
              className="mt-8 w-full bg-black py-4 font-bold tracking-widest text-white"
            >
              CONTINUE SHOPPING
            </button>
          </div>
        </div>
      )}

      {/* OWNER LOGIN AND ORDERS */}
      {ownerOpen && (
        <div className="fixed inset-0 z-[80] overflow-y-auto bg-neutral-950 px-4 py-8 text-white md:px-10">
          <div className="mx-auto max-w-6xl">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/20 pb-6">
              <div>
                <p className="text-xs tracking-[4px] text-gray-400">
                  THE-7MEN MANAGEMENT
                </p>
                <h2 className="mt-2 text-3xl font-black md:text-5xl">
                  OWNER ORDERS
                </h2>
              </div>

              <button
                onClick={() => setOwnerOpen(false)}
                className="border border-white px-5 py-3 font-bold hover:bg-white hover:text-black"
              >
                CLOSE ×
              </button>
            </div>

            {ownerLoading ? (
              <p className="py-16 text-center text-gray-300">
                PLEASE WAIT...
              </p>
            ) : !ownerLoggedIn ? (
              <div className="mx-auto mt-12 max-w-md border border-white/20 p-7">
                <h3 className="mb-6 text-2xl font-black">
                  OWNER LOGIN
                </h3>

                <form onSubmit={ownerLogin} className="space-y-5">
                  <div>
                    <label className="mb-2 block text-sm font-bold">
                      EMAIL ADDRESS
                    </label>
                    <input
                      required
                      type="email"
                      value={ownerEmail}
                      onChange={(e) => setOwnerEmail(e.target.value)}
                      placeholder="Enter owner email"
                      className={inputStyle}
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-bold">
                      PASSWORD
                    </label>
                    <input
                      required
                      type="password"
                      value={ownerPassword}
                      onChange={(e) => setOwnerPassword(e.target.value)}
                      placeholder="Enter password"
                      className={inputStyle}
                    />
                  </div>

                  {ownerError && (
                    <p className="text-sm text-red-400">{ownerError}</p>
                  )}

                  <button
                    type="submit"
                    disabled={ownerLoading}
                    className="w-full bg-white py-4 font-black tracking-widest text-black disabled:opacity-50"
                  >
                    LOGIN
                  </button>
                </form>
              </div>
            ) : (
              <>
                <div className="mt-6 flex justify-end">
                  <button
                    onClick={ownerLogout}
                    className="border border-red-400 px-5 py-3 text-sm font-bold text-red-400 hover:bg-red-400 hover:text-black"
                  >
                    LOG OUT
                  </button>
                </div>

                {ownerError && (
                  <p className="mt-5 text-sm text-red-400">{ownerError}</p>
                )}

                <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="border border-white/20 p-6">
                    <p className="text-sm text-gray-400">TOTAL ORDERS</p>
                    <p className="mt-3 text-4xl font-black">
                      {orders.length}
                    </p>
                  </div>

                  <div className="border border-white/20 p-6">
                    <p className="text-sm text-gray-400">PENDING ORDERS</p>
                    <p className="mt-3 text-4xl font-black">
                      {pendingOrders}
                    </p>
                  </div>

                  <div className="border border-white/20 p-6">
                    <p className="text-sm text-gray-400">
                      TOTAL ORDER VALUE
                    </p>
                    <p className="mt-3 text-4xl font-black">
                      ₹{totalSales}
                    </p>
                  </div>
                </div>

                <div className="mt-10">
                  <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                    <h3 className="text-2xl font-black">
                      CUSTOMER ORDERS
                    </h3>

                    <button
                      onClick={fetchOrders}
                      className="border border-white px-5 py-3 text-sm font-bold hover:bg-white hover:text-black"
                    >
                      REFRESH ORDERS
                    </button>
                  </div>

                  {orders.length === 0 ? (
                    <div className="border border-white/20 p-10 text-center">
                      <p className="text-xl font-bold">NO ORDERS YET</p>
                      <p className="mt-3 text-sm text-gray-400">
                        Customer orders will appear here when they are placed.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-6">
                      {orders.map((order) => (
                        <div
                          key={order.id}
                          className="border border-white/20 p-5 md:p-7"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/20 pb-5">
                            <div>
                              <p className="text-xs text-gray-400">
                                ORDER ID
                              </p>
                              <p className="mt-1 font-bold">#{order.id}</p>
                              <p className="mt-2 text-xs text-gray-400">
                                {new Date(order.created_at).toLocaleString()}
                              </p>
                            </div>

                            <div>
                              <label className="mb-2 block text-xs text-gray-400">
                                ORDER STATUS
                              </label>
                              <select
                                value={order.status}
                                onChange={(e) =>
                                  updateOrderStatus(order.id, e.target.value)
                                }
                                className="bg-white px-4 py-3 font-bold text-black"
                              >
                                <option value="Pending">Pending</option>
                                <option value="Confirmed">Confirmed</option>
                                <option value="Shipped">Shipped</option>
                                <option value="Delivered">Delivered</option>
                                <option value="Cancelled">Cancelled</option>
                              </select>
                            </div>
                          </div>

                          <div className="grid gap-6 py-6 md:grid-cols-2">
                            <div>
                              <h4 className="mb-4 font-black tracking-widest">
                                CUSTOMER DETAILS
                              </h4>
                              <p className="font-bold">{order.customer.name}</p>
                              <p className="mt-2 text-sm text-gray-300">
                                Phone: {order.customer.phone}
                              </p>
                              <p className="mt-2 text-sm text-gray-300">
                                Address: {order.customer.address}
                              </p>
                              <p className="mt-1 text-sm text-gray-300">
                                {order.customer.city}, {order.customer.state}
                              </p>
                              <p className="mt-1 text-sm text-gray-300">
                                Pincode: {order.customer.pincode}
                              </p>
                            </div>

                            <div>
                              <h4 className="mb-4 font-black tracking-widest">
                                PRODUCTS ORDERED
                              </h4>

                              {(order.items || []).map((item, index) => (
                                <div
                                  key={`${order.id}-${index}`}
                                  className="mb-4 flex items-center gap-4"
                                >
                                  <img
                                    src={item.image}
                                    alt={item.name}
                                    className="h-16 w-14 object-cover"
                                  />
                                  <div>
                                    <p className="font-bold">{item.name}</p>
                                    <p className="text-sm text-gray-400">
                                      Size: {item.size}
                                    </p>
                                    <p className="text-sm">₹{item.price}</p>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/20 pt-5">
                            <div>
                              <p className="text-xs text-gray-400">
                                PAYMENT METHOD
                              </p>
                              <p className="mt-1 font-bold">
                                CASH ON DELIVERY
                              </p>
                            </div>

                            <p className="text-2xl font-black">
                              ₹{order.total}
                            </p>
                          </div>

                          <button
                            onClick={() => deleteOrder(order.id)}
                            className="mt-5 text-sm font-bold text-red-400 underline"
                          >
                            DELETE ORDER
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </main>
  );
}