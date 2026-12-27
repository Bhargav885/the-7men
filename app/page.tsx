"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { supabase } from "../supabase";

type Product = {
  id: number;
  name: string;
  category: string;
  price: number;
  images: string[];
  available_sizes: string[];
  stock: Record<string, number>;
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
  id?: number;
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
  payment_method?: string;
  payment_status?: string;
  current_location?: string | null;
  expected_delivery_date?: string | null;
  delivered_at?: string | null;
};

type RazorpayResponse = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};

type RazorpayOptions = {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill: {
    name: string;
    contact: string;
  };
  theme: {
    color: string;
  };
  handler: (response: RazorpayResponse) => void;
  modal?: {
    ondismiss?: () => void;
  };
};

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => {
      open: () => void;
    };
  }
}

const inputStyle =
  "w-full border border-neutral-700 bg-neutral-900 px-4 py-3 text-white outline-none transition placeholder:text-neutral-500 focus:border-teal-500";

const emptyCustomer: Customer = {
  name: "",
  phone: "",
  address: "",
  city: "",
  state: "",
  pincode: "",
};

const sizeOptions = [
  "XS", "S", "M", "L", "XL", "XXL",
  "28", "30", "32", "34", "36", "38", "40",
];

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }

    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function Home() {
  const [products, setProducts] = useState<Product[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedSizes, setSelectedSizes] = useState<Record<number, string>>({});
  const [previewProduct, setPreviewProduct] = useState<Product | null>(null);

  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [orderPlaced, setOrderPlaced] = useState(false);
  const [lastOrderTotal, setLastOrderTotal] = useState(0);
  const [lastOrderId, setLastOrderId] = useState<number | null>(null);
  const [lastPaymentMethod, setLastPaymentMethod] = useState("COD");

  const [paymentMethod, setPaymentMethod] =
    useState<"COD" | "Razorpay">("COD");

  const [trackingOrderId, setTrackingOrderId] = useState("");
  const [trackingPhone, setTrackingPhone] = useState("");
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [trackingError, setTrackingError] = useState("");

  // UPDATED: Customer tracking includes shipment details.
  const [trackingResult, setTrackingResult] = useState<{
    id: number;
    status: string;
    created_at: string;
    current_location?: string | null;
    expected_delivery_date?: string | null;
    delivered_at?: string | null;
  } | null>(null);

  const [placingOrder, setPlacingOrder] = useState(false);
  const [customer, setCustomer] = useState<Customer>(emptyCustomer);

  // OWNER DASHBOARD
  const [ownerOpen, setOwnerOpen] = useState(false);
  const [ownerLoggedIn, setOwnerLoggedIn] = useState(false);
  const [ownerEmail, setOwnerEmail] = useState("");
  const [ownerPassword, setOwnerPassword] = useState("");
  const [ownerLoading, setOwnerLoading] = useState(false);
  const [ownerError, setOwnerError] = useState("");

  const [orders, setOrders] = useState<Order[]>([]);
  const [adminTab, setAdminTab] = useState<"orders" | "products">("products");

  // PRODUCT FORM
  const [editingProductId, setEditingProductId] = useState<number | null>(null);
  const [productName, setProductName] = useState("");
  const [productCategory, setProductCategory] = useState("");
  const [productPrice, setProductPrice] = useState("");
  const [productTag, setProductTag] = useState("NEW ARRIVAL");
  const [productSizes, setProductSizes] = useState<string[]>([]);
  const [productStock, setProductStock] = useState<Record<string, string>>({});
  const [productFiles, setProductFiles] = useState<File[]>([]);
  const [existingImages, setExistingImages] = useState<string[]>([]);
  const [productSaving, setProductSaving] = useState(false);
  const [productMessage, setProductMessage] = useState("");

  async function fetchProducts() {
    setProductsLoading(true);

    const { data, error } = await supabase
      .from("products")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Products loading error:", error);
      setProducts([]);
    } else {
      const formatted: Product[] = (data || []).map((item) => ({
        id: Number(item.id),
        name: item.name,
        category: item.category,
        price: Number(item.price),
        images: Array.isArray(item.images) ? item.images : [],
        available_sizes: Array.isArray(item.available_sizes)
          ? item.available_sizes
          : [],
        stock: item.stock || {},
        tag: item.tag || "NEW ARRIVAL",
      }));

      setProducts(formatted);
    }

    setProductsLoading(false);
  }

  useEffect(() => {
    fetchProducts();
  }, []);

  function addToCart(productId: number) {
    const product = products.find((p) => p.id === productId);
    const size = selectedSizes[productId];

    if (!product || !size) {
      alert("Please select a size first!");
      return;
    }

    const available = Number(product.stock[size] || 0);
    const alreadyInCart = cart.filter(
      (item) => item.id === productId && item.size === size
    ).length;

    if (available <= alreadyInCart) {
      alert("Sorry! This size is out of stock or has insufficient stock.");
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

    try {
      if (paymentMethod === "COD") {
        const response = await fetch("/api/track-order", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "create",
            customer,
            items: cart,
          }),
        });

        const result = await response.json();

        if (!response.ok || !result.orderId) {
          throw new Error(result.error || "Could not save your order.");
        }

        setLastOrderId(Number(result.orderId));
        setLastOrderTotal(total);
        setLastPaymentMethod("COD");
        setCart([]);
        setCheckoutOpen(false);
        setOrderPlaced(true);
        setPlacingOrder(false);
        return;
      }

      const scriptLoaded = await loadRazorpayScript();

      if (!scriptLoaded || !window.Razorpay) {
        throw new Error(
          "Could not load Razorpay Checkout. Please check your internet connection."
        );
      }

      const createResponse = await fetch("/api/create-razorpay-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: cart,
          customer,
        }),
      });

      const orderResult = await createResponse.json();

      if (
        !createResponse.ok ||
        !orderResult.orderId ||
        !orderResult.localOrderId ||
        !orderResult.keyId
      ) {
        throw new Error(
          orderResult.error || "Could not create the payment order."
        );
      }

      const options: RazorpayOptions = {
        key: orderResult.keyId,
        amount: orderResult.amount,
        currency: orderResult.currency,
        name: "THE 7MEN",
        description: "Streetwear order",
        order_id: orderResult.orderId,
        prefill: {
          name: customer.name,
          contact: customer.phone,
        },
        theme: {
          color: "#0D9488",
        },
        handler: async (paymentResponse) => {
          try {
            const verifyResponse = await fetch(
              "/api/verify-razorpay-payment",
              {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  razorpay_order_id: paymentResponse.razorpay_order_id,
                  razorpay_payment_id: paymentResponse.razorpay_payment_id,
                  razorpay_signature: paymentResponse.razorpay_signature,
                }),
              }
            );

            const verifyResult = await verifyResponse.json();

            if (!verifyResponse.ok || !verifyResult.success) {
              throw new Error(
                verifyResult.error || "Payment verification failed."
              );
            }

            const confirmedId =
              verifyResult.order?.id ??
              verifyResult.orderId ??
              orderResult.localOrderId;

            setLastOrderId(Number(confirmedId));
            setLastOrderTotal(total);
            setLastPaymentMethod("Razorpay");
            setCart([]);
            setCheckoutOpen(false);
            setOrderPlaced(true);
          } catch (error) {
            console.error("Payment verification error:", error);
            alert(
              error instanceof Error
                ? error.message
                : "Payment verification failed. Please contact us before trying again."
            );
          } finally {
            setPlacingOrder(false);
          }
        },
        modal: {
          ondismiss: () => setPlacingOrder(false),
        },
      };

      const razorpay = new window.Razorpay(options);
      razorpay.open();
    } catch (error) {
      console.error("Order error:", error);
      alert(
        error instanceof Error
          ? error.message
          : "Sorry! Your order could not be placed."
      );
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

      setTrackingResult(result);
    } catch (error) {
      setTrackingError(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setTrackingLoading(false);
    }
  }

  async function checkAdminAccess() {
    const { data: sessionData, error: sessionError } =
      await supabase.auth.getSession();

    if (sessionError || !sessionData.session?.user) {
      setOwnerLoggedIn(false);
      return false;
    }

    const userId = sessionData.session.user.id;

    const { data: admin, error } = await supabase
      .from("product_admins")
      .select("user_id")
      .eq("user_id", userId)
      .maybeSingle();

    if (error || !admin) {
      await supabase.auth.signOut();
      setOwnerLoggedIn(false);
      setOwnerError("You are not authorised to access the owner dashboard.");
      return false;
    }

    setOwnerLoggedIn(true);
    return true;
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

    const allowed = await checkAdminAccess();

    if (allowed) {
      await Promise.all([fetchOrders(), fetchProducts()]);
    }

    setOwnerLoading(false);
  }

  async function ownerLogin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setOwnerLoading(true);
    setOwnerError("");

    const { error } = await supabase.auth.signInWithPassword({
      email: ownerEmail.trim(),
      password: ownerPassword,
    });

    if (error) {
      setOwnerError(error.message);
      setOwnerLoading(false);
      return;
    }

    const allowed = await checkAdminAccess();

    if (allowed) {
      await Promise.all([fetchOrders(), fetchProducts()]);
    }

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
    resetProductForm();
  }

  // UPDATED: Automatically records delivered date when status becomes Delivered.
  async function updateOrderStatus(id: number, status: string) {
    const existingOrder = orders.find((order) => order.id === id);

    const updates: {
      status: string;
      delivered_at?: string | null;
    } = { status };

    if (status === "Delivered" && !existingOrder?.delivered_at) {
      updates.delivered_at = new Date().toISOString();
    }

    const { error } = await supabase
      .from("orders")
      .update(updates)
      .eq("id", id);

    if (error) {
      alert("Could not update order status.");
      console.error(error);
      return;
    }

    setOrders((previous) =>
      previous.map((order) =>
        order.id === id ? { ...order, ...updates } : order
      )
    );
  }

  // NEW: Update shipment location and delivery dates.
  async function updateOrderTracking(
    id: number,
    field: "current_location" | "expected_delivery_date" | "delivered_at",
    value: string
  ) {
    let updateValue: string | null = value || null;

    if (field === "delivered_at" && value) {
      updateValue = new Date(`${value}T12:00:00`).toISOString();
    }

    const { error } = await supabase
      .from("orders")
      .update({ [field]: updateValue })
      .eq("id", id);

    if (error) {
      alert("Could not update shipment details.");
      console.error(error);
      return;
    }

    setOrders((previous) =>
      previous.map((order) =>
        order.id === id
          ? { ...order, [field]: updateValue }
          : order
      )
    );

    alert("Shipment details updated successfully!");
  }

  async function deleteOrder(id: number) {
    if (!confirm("Are you sure you want to delete this order?")) return;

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

  // PRODUCT DASHBOARD FUNCTIONS

  function resetProductForm() {
    setEditingProductId(null);
    setProductName("");
    setProductCategory("");
    setProductPrice("");
    setProductTag("NEW ARRIVAL");
    setProductSizes([]);
    setProductStock({});
    setProductFiles([]);
    setExistingImages([]);
    setProductMessage("");
  }

  function editProduct(product: Product) {
    setEditingProductId(product.id);
    setProductName(product.name);
    setProductCategory(product.category);
    setProductPrice(String(product.price));
    setProductTag(product.tag);
    setProductSizes(product.available_sizes);
    setProductStock(
      Object.fromEntries(
        product.available_sizes.map((size) => [
          size,
          String(product.stock[size] ?? 0),
        ])
      )
    );
    setExistingImages(product.images);
    setProductFiles([]);
    setProductMessage("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function toggleProductSize(size: string) {
    setProductSizes((previous) => {
      if (previous.includes(size)) {
        return previous.filter((item) => item !== size);
      }

      return [...previous, size];
    });

    setProductStock((previous) => ({
      ...previous,
      [size]: previous[size] || "0",
    }));
  }

  async function uploadProductImages(): Promise<string[]> {
    const uploadedUrls: string[] = [];

    for (const file of productFiles) {
      const safeName = file.name.replace(/[^a-zA-Z0-9.-]/g, "-");
      const filePath = `${Date.now()}-${Math.random()
        .toString(36)
        .slice(2)}-${safeName}`;

      const { error } = await supabase.storage
        .from("product-images")
        .upload(filePath, file);

      if (error) {
        throw new Error(`Photo upload failed: ${error.message}`);
      }

      const { data } = supabase.storage
        .from("product-images")
        .getPublicUrl(filePath);

      uploadedUrls.push(data.publicUrl);
    }

    return uploadedUrls;
  }

  async function saveProduct(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setProductSaving(true);
    setProductMessage("");

    try {
      const price = Number(productPrice);

      if (!productName.trim() || !productCategory.trim()) {
        throw new Error("Please enter the product name and category.");
      }

      if (!Number.isFinite(price) || price <= 0) {
        throw new Error("Please enter a valid product price.");
      }

      if (productSizes.length === 0) {
        throw new Error("Please select at least one available size.");
      }

      const stock: Record<string, number> = {};

      for (const size of productSizes) {
        const quantity = Number(productStock[size]);

        if (!Number.isSafeInteger(quantity) || quantity < 0) {
          throw new Error(`Enter a valid stock quantity for size ${size}.`);
        }

        stock[size] = quantity;
      }

      const newImages = await uploadProductImages();
      const images = [...existingImages, ...newImages];

      if (images.length === 0) {
        throw new Error("Please upload at least one product photo.");
      }

      const productData = {
        name: productName.trim(),
        category: productCategory.trim(),
        price,
        images,
        available_sizes: productSizes,
        stock,
        tag: productTag.trim() || "NEW ARRIVAL",
      };

      const isEditing = editingProductId !== null;

      if (isEditing) {
        const { error } = await supabase
          .from("products")
          .update(productData)
          .eq("id", editingProductId);

        if (error) throw new Error(error.message);
      } else {
        const { error } = await supabase
          .from("products")
          .insert(productData);

        if (error) throw new Error(error.message);
      }

      resetProductForm();
      setProductMessage(
        isEditing
          ? "Product updated successfully!"
          : "Product added successfully!"
      );

      await fetchProducts();
    } catch (error) {
      console.error("Product save error:", error);
      setProductMessage(
        error instanceof Error ? error.message : "Could not save product."
      );
    } finally {
      setProductSaving(false);
    }
  }

  async function deleteProduct(product: Product) {
    if (
      !confirm(
        `Delete ${product.name}? This will remove it from your website.`
      )
    ) {
      return;
    }

    const { error } = await supabase
      .from("products")
      .delete()
      .eq("id", product.id);

    if (error) {
      alert(`Could not delete product: ${error.message}`);
      return;
    }

    setProducts((previous) =>
      previous.filter((item) => item.id !== product.id)
    );

    if (editingProductId === product.id) {
      resetProductForm();
    }
  }

  function removeExistingImage(index: number) {
    setExistingImages((previous) =>
      previous.filter((_, i) => i !== index)
    );
  }

  const pendingOrders = orders.filter(
    (order) => order.status === "Pending"
  ).length;

  const totalSales = orders.reduce(
    (sum, order) => sum + Number(order.total),
    0
  );

  return (
    <main className="min-h-screen overflow-x-hidden bg-[#090909] text-white selection:bg-teal-500 selection:text-black">
      {/* ANNOUNCEMENT BAR */}
      <div className="bg-gradient-to-r from-teal-700 via-teal-600 to-teal-500 px-3 py-2 text-center text-[10px] font-black tracking-[3px] sm:text-xs">
        THE NEW DROP IS HERE — SHOP THE COLLECTION
      </div>

      {/* NAVBAR */}
      <nav className="sticky top-0 z-40 border-b border-white/10 bg-[#090909]/95 px-5 py-5 backdrop-blur-md md:px-12">
        <div className="mx-auto flex max-w-[1500px] items-center justify-between">
          <a href="#home" className="flex items-center">
            <img
              src="/logo.jpeg"
              alt="THE 7MEN Logo"
              className="h-16 w-auto max-w-[240px] object-contain"
            />
          </a>

          <div className="hidden items-center gap-9 text-[11px] font-bold tracking-[2px] md:flex">
            <a href="#home" className="hover:text-teal-400">HOME</a>
            <a href="#products" className="hover:text-teal-400">SHOP</a>
            <a href="#about" className="hover:text-teal-400">OUR STORY</a>
            <a href="#track-order" className="hover:text-teal-400">TRACK ORDER</a>
          </div>

          <button
            onClick={() => setCartOpen(true)}
            className="border border-white/40 px-4 py-2.5 text-[10px] font-black tracking-[2px] transition hover:border-teal-500 hover:bg-teal-600"
          >
            BAG ({cart.length})
          </button>
        </div>
      </nav>

      {/* HERO */}
      <section
        id="home"
        className="relative flex min-h-[650px] items-center overflow-hidden bg-[#111] md:min-h-[790px]"
      >
        <img
          src="https://images.tenorshare.com/topics/change-location/young-man-leaning-casually.jpg?h=519&w=520"
          alt="Streetwear model"
          className="absolute inset-0 h-full w-full object-cover object-center opacity-60"
        />

        <div className="absolute inset-0 bg-gradient-to-r from-black via-black/75 to-black/20" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/20" />

        <div className="pointer-events-none absolute right-[-20px] top-1/2 hidden -translate-y-1/2 select-none text-[250px] font-black leading-none tracking-[-25px] text-teal-400/[0.08] lg:block">
          7
        </div>

        <div className="relative z-10 mx-auto w-full max-w-[1500px] px-6 py-24 md:px-16">
          <div className="max-w-3xl">
            <div className="mb-7 flex items-center gap-3">
              <span className="h-[2px] w-10 bg-teal-500" />
              <p className="text-[10px] font-black tracking-[5px] text-neutral-300 md:text-xs">
                INDEPENDENT STREET CULTURE
              </p>
            </div>

            <p className="mb-5 text-sm font-bold tracking-[4px] text-neutral-300">
              THE 7MEN PRESENTS
            </p>

            <h1 className="text-6xl font-black leading-[0.88] tracking-[-4px] sm:text-7xl md:text-8xl lg:text-[110px]">
              NOT MADE
              <br />
              TO <span className="text-teal-400">FIT IN.</span>
            </h1>

            <p className="mt-8 max-w-lg text-sm leading-7 text-neutral-300 md:text-base">
              Streetwear for those who create their own rules. Built around
              confidence, individuality and the streets.
            </p>

            <a
              href="#products"
              className="mt-10 inline-block bg-gradient-to-r from-teal-700 to-teal-500 px-9 py-4 text-[11px] font-black tracking-[3px] transition hover:from-teal-500 hover:to-teal-400"
            >
              EXPLORE THE DROP →
            </a>
          </div>
        </div>
      </section>

      {/* BRAND STRIP */}
      <section className="border-y border-white/10 bg-gradient-to-r from-teal-950 via-[#111] to-[#0b2927] px-5 py-5">
        <div className="mx-auto flex max-w-[1300px] flex-wrap items-center justify-center gap-x-12 gap-y-4 text-center text-[10px] font-black tracking-[3px] text-neutral-300 md:justify-between">
          <span>BUILT DIFFERENT.</span>
          <span className="text-teal-400">✳</span>
          <span>STAY ORIGINAL.</span>
          <span className="text-teal-400">✳</span>
          <span>OWN YOUR STYLE.</span>
          <span className="text-teal-400">✳</span>
          <span>MOVE YOUR WAY.</span>
        </div>
      </section>

      {/* PRODUCTS */}
      <section
        id="products"
        className="bg-[#0b0b0b] px-3 py-14 sm:px-5 sm:py-20 md:px-12 md:py-28"
      >
        <div className="mx-auto max-w-[1500px]">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4 sm:mb-12 md:mb-16">
            <div>
              <div className="mb-4 flex items-center gap-3">
                <span className="h-[2px] w-8 bg-teal-500" />
                <p className="text-[8px] font-black tracking-[3px] text-teal-400 sm:text-[10px] sm:tracking-[4px]">
                  THE LATEST RELEASE
                </p>
              </div>

              <h2 className="text-4xl font-black tracking-[-2px] sm:text-5xl md:text-7xl">
                THE <span className="text-teal-400">DROP.</span>
              </h2>

              <p className="mt-3 max-w-md text-xs leading-5 text-neutral-400 sm:mt-4 sm:text-sm sm:leading-6">
                Everyday essentials. Street-ready attitude. Find your next
                favourite piece.
              </p>
            </div>

            <p className="text-[8px] font-bold tracking-[2px] text-neutral-500 sm:text-xs sm:tracking-[3px]">
              THE 7MEN COLLECTION
            </p>
          </div>

          {productsLoading ? (
            <p className="py-20 text-center text-neutral-400">
              LOADING COLLECTION...
            </p>
          ) : products.length === 0 ? (
            <div className="border border-white/10 bg-[#111] px-6 py-16 text-center">
              <p className="text-2xl font-black">NEW COLLECTION COMING SOON</p>
              <p className="mt-3 text-sm text-neutral-400">
                Our next drop is being prepared.
              </p>
            </div>
          ) : (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                width: "100%",
                gap: "8px",
              }}
            >
              {products.map((product, index) => (
                <div key={product.id} className="group min-w-0">
                  <div className="relative aspect-[3/4] overflow-hidden bg-[#171717]">
                    {product.images[0] ? (
                      <img
                        src={product.images[0]}
                        alt={product.name}
                        loading={index < 6 ? "eager" : "lazy"}
                        className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-center text-[10px] text-neutral-500">
                        NO IMAGE
                      </div>
                    )}

                    <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent" />

                    <span className="absolute left-1 top-1 max-w-[90%] truncate bg-gradient-to-r from-teal-700 to-teal-500 px-1.5 py-1 text-[6px] font-black tracking-[1px] sm:left-3 sm:top-3 sm:px-3 sm:py-2 sm:text-[9px] sm:tracking-[2px]">
                      {product.tag}
                    </span>

                    <span className="absolute bottom-1 right-2 text-xl font-black text-white/70 sm:bottom-3 sm:right-3 sm:text-4xl">
                      {String(index + 1).padStart(2, "0")}
                    </span>

                    <button
                      type="button"
                      onClick={() => setPreviewProduct(product)}
                      className="absolute inset-0 flex items-end justify-center bg-black/20 pb-2 text-[7px] font-black tracking-[1px] text-white transition hover:bg-black/40 sm:pb-5 sm:text-[10px] sm:tracking-[2px] sm:opacity-0 sm:group-hover:opacity-100"
                    >
                      VIEW PHOTOS
                    </button>
                  </div>

                  <div className="border-b border-white/10 pb-3 pt-3 sm:pb-5 sm:pt-6">
                    <p className="truncate text-[7px] font-bold tracking-[1px] text-teal-400 sm:text-[9px] sm:tracking-[3px]">
                      {product.category}
                    </p>

                    <h3 className="mt-1 min-h-[30px] break-words text-[10px] font-black leading-tight tracking-wide sm:mt-2 sm:min-h-0 sm:text-xl">
                      {product.name}
                    </h3>

                    <p className="mt-1 text-xs font-black sm:mt-2 sm:text-lg">
                      ₹{product.price}
                    </p>

                    <div className="mt-3 sm:mt-6">
                      <p className="mb-2 text-[7px] font-bold tracking-[1px] text-neutral-400 sm:mb-3 sm:text-[10px] sm:tracking-[2px]">
                        SELECT SIZE
                      </p>

                      <div className="flex flex-wrap gap-1 sm:gap-2">
                        {product.available_sizes.map((size) => {
                          const available = Number(product.stock[size] || 0);
                          const selected = selectedSizes[product.id] === size;

                          return (
                            <button
                              key={size}
                              disabled={available <= 0}
                              onClick={() =>
                                setSelectedSizes((previous) => ({
                                  ...previous,
                                  [product.id]: size,
                                }))
                              }
                              className={`min-w-0 border px-1.5 py-1 text-[8px] font-black transition sm:min-w-11 sm:px-3 sm:py-2.5 sm:text-xs ${
                                available <= 0
                                  ? "cursor-not-allowed border-neutral-800 text-neutral-700 line-through"
                                  : selected
                                    ? "border-teal-500 bg-teal-600 text-white"
                                    : "border-neutral-700 text-neutral-300 hover:border-teal-400"
                              }`}
                            >
                              {size}
                            </button>
                          );
                        })}
                      </div>

                      {product.available_sizes.length === 0 && (
                        <p className="text-[8px] text-red-400 sm:text-xs">
                          Currently unavailable
                        </p>
                      )}
                    </div>

                    <button
                      onClick={() => addToCart(product.id)}
                      className="mt-3 w-full bg-white px-1 py-2.5 text-[7px] font-black tracking-[1px] text-black transition hover:bg-teal-500 sm:mt-5 sm:py-4 sm:text-[10px] sm:tracking-[3px]"
                    >
                      <span className="sm:hidden">ADD +</span>
                      <span className="hidden sm:inline">ADD TO BAG +</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* STREETWEAR STATEMENT */}
      <section className="relative overflow-hidden border-y border-white/10 bg-[#151515] px-6 py-20 md:py-28">
        <div className="pointer-events-none absolute -right-10 top-0 select-none text-[180px] font-black leading-none text-teal-400/[0.06] md:text-[300px]">
          7MEN
        </div>

        <div className="relative mx-auto max-w-5xl text-center">
          <p className="text-[10px] font-black tracking-[5px] text-teal-400">
            MORE THAN JUST STREETWEAR
          </p>

          <h2 className="mt-6 text-4xl font-black leading-tight tracking-[-2px] md:text-6xl">
            BREAK THE
            <br />
            ORDINARY.
            <br />
            <span className="text-teal-400">MAKE YOUR MARK.</span>
          </h2>

          <p className="mx-auto mt-7 max-w-xl text-sm leading-7 text-neutral-400">
            Don't follow the crowd. Create your own identity with streetwear
            that speaks before you do.
          </p>

          <a
            href="#products"
            className="mt-9 inline-block bg-teal-500 px-8 py-4 text-[10px] font-black tracking-[3px] text-black transition hover:bg-white"
          >
            EXPLORE YOUR STYLE →
          </a>
        </div>
      </section>

      {/* ORDER TRACKING */}
      <section id="track-order" className="bg-[#0b0b0b] px-5 py-20 md:px-12 md:py-28">
        <div className="mx-auto max-w-2xl border border-white/15 bg-[#111] p-6 md:p-10">
          <div className="mb-5 flex items-center gap-3">
            <span className="h-[2px] w-8 bg-teal-500" />
            <p className="text-[10px] font-black tracking-[4px] text-teal-400">
              ORDER UPDATES
            </p>
          </div>

          <h2 className="text-3xl font-black tracking-[-1px] md:text-4xl">
            TRACK YOUR ORDER
          </h2>

          <p className="mt-4 text-sm leading-6 text-neutral-400">
            Enter your Order ID and the mobile number used at checkout.
          </p>

          <form onSubmit={trackOrder} className="mt-8 space-y-5">
            <div>
              <label className="mb-2 block text-[10px] font-black tracking-[2px] text-neutral-300">
                ORDER ID
              </label>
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
              <label className="mb-2 block text-[10px] font-black tracking-[2px] text-neutral-300">
                MOBILE NUMBER
              </label>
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

            {trackingError && (
              <p className="text-sm text-red-400">{trackingError}</p>
            )}

            <button
              type="submit"
              disabled={trackingLoading}
              className="w-full bg-teal-600 py-4 text-[10px] font-black tracking-[3px] transition hover:bg-teal-500 disabled:opacity-50"
            >
              {trackingLoading ? "CHECKING ORDER..." : "TRACK MY ORDER →"}
            </button>
          </form>

          {trackingResult && (
            <div className="mt-8 border border-white/15 bg-black p-5">
              <p className="text-[10px] font-bold tracking-[3px] text-neutral-500">
                ORDER #{trackingResult.id}
              </p>

              <p className="mt-3 text-sm text-neutral-400">
                Order placed:{" "}
                {new Date(trackingResult.created_at).toLocaleString()}
              </p>

              <p className="mt-5 text-[10px] font-black tracking-[3px] text-teal-400">
                CURRENT STATUS
              </p>

              <p className="mt-2 text-2xl font-black">
                {trackingResult.status}
              </p>

              {/* NEW: CURRENT SHIPMENT LOCATION */}
              {trackingResult.current_location && (
                <div className="mt-6 border-t border-white/10 pt-5">
                  <p className="text-[10px] font-black tracking-[2px] text-neutral-500">
                    CURRENT LOCATION
                  </p>
                  <p className="mt-2 text-lg font-bold text-white">
                    {trackingResult.current_location}
                  </p>
                </div>
              )}

              {/* NEW: EXPECTED DELIVERY DATE */}
              {trackingResult.expected_delivery_date && (
                <div className="mt-5">
                  <p className="text-[10px] font-black tracking-[2px] text-neutral-500">
                    EXPECTED DELIVERY
                  </p>
                  <p className="mt-2 font-bold text-teal-400">
                    {new Date(
                      `${trackingResult.expected_delivery_date}T12:00:00`
                    ).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })}
                  </p>
                </div>
              )}

              {/* NEW: ACTUAL DELIVERED DATE */}
              {trackingResult.delivered_at && (
                <div className="mt-5">
                  <p className="text-[10px] font-black tracking-[2px] text-neutral-500">
                    DELIVERED ON
                  </p>
                  <p className="mt-2 font-bold text-teal-400">
                    {new Date(
                      trackingResult.delivered_at
                    ).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* ABOUT */}
      <section id="about" className="border-t border-white/10 bg-[#111] px-6 py-24 text-center md:px-20 md:py-32">
        <p className="text-[10px] font-black tracking-[5px] text-teal-400">
          WHO WE ARE
        </p>

        <h2 className="mt-6 text-4xl font-black leading-tight tracking-[-2px] md:text-6xl">
          NOT JUST FASHION.
          <br />
          <span className="text-teal-400">IT&apos;S AN IDENTITY.</span>
        </h2>

        <p className="mx-auto mt-7 max-w-2xl text-sm leading-8 text-neutral-400 md:text-base">
          THE 7MEN brings you modern streetwear inspired by everyday culture.
          Express yourself, stand out, and create your own style.
        </p>

        <a
          href="#products"
          className="mt-10 inline-block border border-white/40 px-8 py-4 text-[10px] font-black tracking-[3px] transition hover:border-teal-500 hover:bg-teal-600"
        >
          SHOP THE COLLECTION
        </a>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-white/10 bg-black px-6 py-12 text-center">
        <img
          src="/logo.jpeg"
          alt="THE 7MEN Logo"
          className="mx-auto h-16 w-auto max-w-[220px] object-contain"
        />

        <p className="mt-4 text-[9px] font-bold tracking-[4px] text-neutral-500">
          STREETWEAR FOR THE NEW GENERATION
        </p>

        <div className="my-8 flex justify-center gap-7 text-[9px] font-bold tracking-[2px] text-neutral-400">
          <a href="#home" className="hover:text-teal-400">HOME</a>
          <a href="#products" className="hover:text-teal-400">SHOP</a>
          <a href="#about" className="hover:text-teal-400">ABOUT</a>
          <a href="#track-order" className="hover:text-teal-400">TRACK</a>
        </div>

        <p className="text-[9px] tracking-[2px] text-neutral-600">
          © 2026 THE 7MEN. ALL RIGHTS RESERVED.
        </p>

        <button
          onClick={openOwner}
          className="mt-8 border border-neutral-700 px-6 py-3 text-[9px] font-black tracking-[3px] text-neutral-400 transition hover:border-teal-500 hover:bg-teal-600 hover:text-white"
        >
          OWNER DASHBOARD
        </button>
      </footer>

      {/* CART DRAWER */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/80 backdrop-blur-sm">
          <div className="h-full w-full max-w-md overflow-y-auto border-l border-neutral-200 bg-white p-6 text-black">
            <div className="flex items-center justify-between border-b border-neutral-200 pb-5">
              <div>
                <p className="text-[9px] font-black tracking-[3px] text-teal-600">
                  THE 7MEN
                </p>
                <h2 className="mt-1 text-2xl font-black">YOUR BAG</h2>
              </div>

              <button
                onClick={() => setCartOpen(false)}
                className="text-3xl hover:text-teal-600"
              >
                ×
              </button>
            </div>

            {cart.length === 0 ? (
              <div className="py-16 text-center">
                <p className="text-lg font-black">YOUR BAG IS EMPTY.</p>
                <p className="mt-2 text-sm text-neutral-500">
                  Find something that feels like you.
                </p>
              </div>
            ) : (
              <div className="mt-6 space-y-5">
                {cart.map((item, index) => {
                  const product = products.find((p) => p.id === item.id);
                  if (!product) return null;

                  return (
                    <div
                      key={`${item.id}-${index}`}
                      className="flex gap-4 border-b border-neutral-200 pb-5"
                    >
                      <img
                        src={product.images[0]}
                        alt={product.name}
                        className="h-24 w-20 bg-neutral-100 object-cover"
                      />

                      <div className="flex-1">
                        <h3 className="font-black">{product.name}</h3>
                        <p className="mt-1 text-sm text-neutral-500">
                          Size: {item.size}
                        </p>
                        <p className="mt-2 font-black">₹{product.price}</p>

                        <button
                          onClick={() => removeFromCart(index)}
                          className="mt-2 text-[10px] font-bold tracking-[2px] text-neutral-600 underline"
                        >
                          REMOVE
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="mt-8 border-t border-neutral-200 pt-5">
              <div className="flex justify-between text-lg font-black">
                <span>TOTAL</span>
                <span>₹{total}</span>
              </div>

              <p className="mt-3 text-xs text-neutral-500">
                Choose your payment method at checkout.
              </p>

              <button
                onClick={() => {
                  setCartOpen(false);
                  setCheckoutOpen(true);
                }}
                disabled={cart.length === 0}
                className="mt-6 w-full bg-black py-4 text-[10px] font-black tracking-[3px] text-white transition hover:bg-teal-600 disabled:cursor-not-allowed disabled:bg-neutral-300"
              >
                PROCEED TO CHECKOUT →
              </button>

              <button
                onClick={() => setCartOpen(false)}
                className="mt-3 w-full border border-black py-3 text-[10px] font-black tracking-[2px] hover:bg-neutral-100"
              >
                CONTINUE SHOPPING
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CHECKOUT */}
      {checkoutOpen && (
        <div className="fixed inset-0 z-[60] overflow-y-auto bg-[#090909]">
          <div className="mx-auto max-w-5xl px-5 py-8 md:px-10">
            <div className="flex items-center justify-between border-b border-white/15 pb-6">
              <div>
                <p className="text-[9px] font-black tracking-[4px] text-teal-400">
                  THE 7MEN
                </p>
                <h2 className="mt-2 text-3xl font-black tracking-widest">
                  CHECKOUT
                </h2>
              </div>

              <button
                onClick={() => setCheckoutOpen(false)}
                className="text-3xl hover:text-teal-500"
              >
                ×
              </button>
            </div>

            <form onSubmit={placeOrder} className="grid gap-12 py-10 md:grid-cols-2">
              <div>
                <h3 className="mb-7 text-xl font-black tracking-[2px]">
                  DELIVERY DETAILS
                </h3>

                <div className="space-y-5">
                  {([
                    ["name", "FULL NAME", "Enter your full name", "text"],
                    ["phone", "MOBILE NUMBER", "10 digit mobile number", "tel"],
                    ["address", "FULL ADDRESS", "House number, street, area", "textarea"],
                    ["city", "CITY", "Enter your city", "text"],
                    ["state", "STATE", "Enter your state", "text"],
                    ["pincode", "PINCODE", "6 digit pincode", "text"],
                  ] as const).map(([field, label, placeholder, type]) => (
                    <div key={field}>
                      <label className="mb-2 block text-[10px] font-black tracking-[2px] text-neutral-300">
                        {label}
                      </label>

                      {type === "textarea" ? (
                        <textarea
                          required
                          rows={3}
                          placeholder={placeholder}
                          value={customer[field]}
                          onChange={(e) => updateCustomer(field, e.target.value)}
                          className={inputStyle}
                        />
                      ) : (
                        <input
                          required
                          type={type}
                          inputMode={field === "phone" || field === "pincode" ? "numeric" : undefined}
                          pattern={field === "phone" ? "[0-9]{10}" : field === "pincode" ? "[0-9]{6}" : undefined}
                          maxLength={field === "phone" ? 10 : field === "pincode" ? 6 : undefined}
                          placeholder={placeholder}
                          value={customer[field]}
                          onChange={(e) => updateCustomer(field, e.target.value)}
                          className={inputStyle}
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="mb-7 text-xl font-black tracking-[2px]">
                  YOUR ORDER
                </h3>

                <div className="border border-white/15 bg-[#111] p-5">
                  {cart.map((item, index) => {
                    const product = products.find((p) => p.id === item.id);
                    if (!product) return null;

                    return (
                      <div
                        key={`${item.id}-${index}`}
                        className="flex items-center gap-4 border-b border-white/10 py-4"
                      >
                        <img
                          src={product.images[0]}
                          alt={product.name}
                          className="h-20 w-16 bg-neutral-800 object-cover"
                        />

                        <div className="flex-1">
                          <h4 className="font-bold">{product.name}</h4>
                          <p className="mt-1 text-sm text-neutral-400">
                            Size: {item.size}
                          </p>
                        </div>

                        <p className="font-black">₹{product.price}</p>
                      </div>
                    );
                  })}

                  <div className="mt-6 flex justify-between text-lg font-black">
                    <span>TOTAL</span>
                    <span>₹{total}</span>
                  </div>

                  <div className="mt-7">
                    <p className="mb-4 text-[10px] font-black tracking-[2px]">
                      SELECT PAYMENT METHOD
                    </p>

                    <label className="mb-3 flex cursor-pointer items-center gap-3 border border-white/20 p-4 transition hover:border-teal-500">
                      <input
                        type="radio"
                        name="paymentMethod"
                        checked={paymentMethod === "COD"}
                        onChange={() => setPaymentMethod("COD")}
                        className="accent-teal-600"
                      />
                      <div>
                        <p className="text-sm font-black">CASH ON DELIVERY</p>
                        <p className="mt-1 text-xs text-neutral-400">
                          Pay when your order arrives.
                        </p>
                      </div>
                    </label>

                    <label className="flex cursor-pointer items-center gap-3 border border-white/20 p-4 transition hover:border-teal-500">
                      <input
                        type="radio"
                        name="paymentMethod"
                        checked={paymentMethod === "Razorpay"}
                        onChange={() => setPaymentMethod("Razorpay")}
                        className="accent-teal-600"
                      />
                      <div>
                        <p className="text-sm font-black">PAY ONLINE</p>
                        <p className="mt-1 text-xs text-neutral-400">
                          UPI, cards and net banking through Razorpay.
                        </p>
                      </div>
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={placingOrder}
                    className="mt-7 w-full bg-teal-600 py-4 text-[10px] font-black tracking-[3px] text-white transition hover:bg-teal-500 disabled:opacity-50"
                  >
                    {placingOrder
                      ? "PLEASE WAIT..."
                      : paymentMethod === "Razorpay"
                        ? `PAY ₹${total}`
                        : "PLACE COD ORDER"}
                  </button>

                  <p className="mt-4 text-center text-[10px] leading-5 text-neutral-500">
                    Online payments are securely processed through Razorpay.
                    Never share your OTP or card details with anyone.
                  </p>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ORDER CONFIRMATION */}
      {orderPlaced && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/90 px-5 backdrop-blur-sm">
          <div className="w-full max-w-md border border-neutral-200 bg-white p-8 text-center text-black">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-teal-600 text-4xl font-black text-white">
              ✓
            </div>

            <p className="mt-6 text-[10px] font-black tracking-[4px] text-teal-600">
              THE 7MEN
            </p>

            <h2 className="mt-3 text-3xl font-black">ORDER RECEIVED!</h2>

            <p className="mt-4 text-sm text-neutral-600">
              Thank you, {customer.name}!
            </p>

            <p className="mt-3 text-sm text-neutral-600">
              Your order total is ₹{lastOrderTotal}.
            </p>

            {lastOrderId !== null && (
              <p className="mt-4 text-lg font-black">
                YOUR ORDER ID: #{lastOrderId}
              </p>
            )}

            <p className="mt-2 text-xs text-neutral-500">
              Save this Order ID to track your delivery.
            </p>

            <p className="mt-3 text-xs font-black tracking-wider">
              PAYMENT: {lastPaymentMethod === "Razorpay" ? "RAZORPAY - PAID" : "CASH ON DELIVERY"}
            </p>

            <button
              onClick={() => {
                setOrderPlaced(false);
                setCustomer(emptyCustomer);
                setPaymentMethod("COD");
              }}
              className="mt-8 w-full bg-black py-4 text-[10px] font-black tracking-[3px] text-white transition hover:bg-teal-600"
            >
              CONTINUE SHOPPING
            </button>
          </div>
        </div>
      )}

      {/* OWNER DASHBOARD */}
      {ownerOpen && (
        <div className="fixed inset-0 z-[80] overflow-y-auto bg-[#090909] px-4 py-8 text-white md:px-10">
          <div className="mx-auto max-w-6xl">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/15 pb-6">
              <div>
                <p className="text-[10px] font-black tracking-[4px] text-teal-400">
                  THE 7MEN MANAGEMENT
                </p>
                <h2 className="mt-2 text-3xl font-black md:text-5xl">
                  OWNER DASHBOARD
                </h2>
              </div>

              <button
                onClick={() => setOwnerOpen(false)}
                className="border border-white/40 px-5 py-3 text-xs font-black tracking-[2px] hover:border-teal-500 hover:bg-teal-600"
              >
                CLOSE ×
              </button>
            </div>

            {ownerLoading ? (
              <p className="py-16 text-center text-neutral-300">
                PLEASE WAIT...
              </p>
            ) : !ownerLoggedIn ? (
              <div className="mx-auto mt-12 max-w-md border border-white/15 bg-[#111] p-7">
                <h3 className="mb-6 text-2xl font-black">OWNER LOGIN</h3>

                <form onSubmit={ownerLogin} className="space-y-5">
                  <div>
                    <label className="mb-2 block text-[10px] font-black tracking-[2px]">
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
                    <label className="mb-2 block text-[10px] font-black tracking-[2px]">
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
                    className="w-full bg-teal-600 py-4 text-xs font-black tracking-[3px] hover:bg-teal-500 disabled:opacity-50"
                  >
                    LOGIN →
                  </button>
                </form>
              </div>
            ) : (
              <>
                <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex gap-3">
                    <button
                      onClick={() => setAdminTab("products")}
                      className={`px-5 py-3 text-xs font-black tracking-[2px] ${
                        adminTab === "products"
                          ? "bg-teal-600 text-white"
                          : "border border-white/30 text-neutral-300"
                      }`}
                    >
                      PRODUCTS
                    </button>

                    <button
                      onClick={() => setAdminTab("orders")}
                      className={`px-5 py-3 text-xs font-black tracking-[2px] ${
                        adminTab === "orders"
                          ? "bg-teal-600 text-white"
                          : "border border-white/30 text-neutral-300"
                      }`}
                    >
                      ORDERS
                    </button>
                  </div>

                  <button
                    onClick={ownerLogout}
                    className="border border-neutral-500 px-5 py-3 text-xs font-black tracking-[2px] text-neutral-300 hover:border-teal-500 hover:bg-teal-600 hover:text-white"
                  >
                    LOG OUT
                  </button>
                </div>

                {ownerError && (
                  <p className="mt-5 text-sm text-red-400">{ownerError}</p>
                )}

                {adminTab === "products" ? (
                  <div className="mt-8">
                    <div className="mb-7">
                      <p className="text-[10px] font-black tracking-[3px] text-teal-400">
                        INVENTORY MANAGEMENT
                      </p>
                      <h3 className="mt-2 text-3xl font-black">
                        {editingProductId ? "EDIT PRODUCT" : "ADD NEW PRODUCT"}
                      </h3>
                      <p className="mt-2 text-sm text-neutral-400">
                        Add product details, photos, available sizes and stock.
                      </p>
                    </div>

                    <form
                      onSubmit={saveProduct}
                      className="border border-white/15 bg-[#111] p-5 md:p-8"
                    >
                      <div className="grid gap-5 md:grid-cols-2">
                        <div>
                          <label className="mb-2 block text-[10px] font-black tracking-[2px]">
                            PRODUCT NAME
                          </label>
                          <input
                            required
                            value={productName}
                            onChange={(e) => setProductName(e.target.value)}
                            placeholder="Example: OVERSIZED T-SHIRT"
                            className={inputStyle}
                          />
                        </div>

                        <div>
                          <label className="mb-2 block text-[10px] font-black tracking-[2px]">
                            CATEGORY
                          </label>
                          <input
                            required
                            value={productCategory}
                            onChange={(e) => setProductCategory(e.target.value)}
                            placeholder="Example: STREET COLLECTION"
                            className={inputStyle}
                          />
                        </div>

                        <div>
                          <label className="mb-2 block text-[10px] font-black tracking-[2px]">
                            PRICE (₹)
                          </label>
                          <input
                            required
                            type="number"
                            min="1"
                            step="0.01"
                            value={productPrice}
                            onChange={(e) => setProductPrice(e.target.value)}
                            placeholder="599"
                            className={inputStyle}
                          />
                        </div>

                        <div>
                          <label className="mb-2 block text-[10px] font-black tracking-[2px]">
                            PRODUCT TAG
                          </label>
                          <input
                            value={productTag}
                            onChange={(e) => setProductTag(e.target.value)}
                            placeholder="NEW ARRIVAL"
                            className={inputStyle}
                          />
                        </div>
                      </div>

                      <div className="mt-7">
                        <p className="mb-3 text-[10px] font-black tracking-[2px]">
                          AVAILABLE SIZES
                        </p>

                        <div className="flex flex-wrap gap-2">
                          {sizeOptions.map((size) => (
                            <button
                              key={size}
                              type="button"
                              onClick={() => toggleProductSize(size)}
                              className={`border px-4 py-3 text-xs font-black ${
                                productSizes.includes(size)
                                  ? "border-teal-500 bg-teal-600"
                                  : "border-neutral-700 text-neutral-300"
                              }`}
                            >
                              {size}
                            </button>
                          ))}
                        </div>

                        <p className="mt-2 text-xs text-neutral-500">
                          Select only the sizes you actually have in stock.
                        </p>
                      </div>

                      {productSizes.length > 0 && (
                        <div className="mt-7">
                          <p className="mb-3 text-[10px] font-black tracking-[2px]">
                            STOCK QUANTITY FOR EACH SIZE
                          </p>

                          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                            {productSizes.map((size) => (
                              <div key={size}>
                                <label className="mb-2 block text-xs font-bold text-teal-400">
                                  SIZE {size}
                                </label>
                                <input
                                  required
                                  type="number"
                                  min="0"
                                  step="1"
                                  value={productStock[size] ?? "0"}
                                  onChange={(e) =>
                                    setProductStock((previous) => ({
                                      ...previous,
                                      [size]: e.target.value,
                                    }))
                                  }
                                  className={inputStyle}
                                />
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="mt-7">
                        <p className="mb-3 text-[10px] font-black tracking-[2px]">
                          PRODUCT PHOTOS
                        </p>

                        {existingImages.length > 0 && (
                          <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                            {existingImages.map((image, index) => (
                              <div key={`${image}-${index}`} className="relative">
                                <img
                                  src={image}
                                  alt={`Product photo ${index + 1}`}
                                  className="h-36 w-full object-cover"
                                />
                                <button
                                  type="button"
                                  onClick={() => removeExistingImage(index)}
                                  className="absolute right-1 top-1 bg-red-600 px-2 py-1 text-xs font-bold"
                                >
                                  REMOVE
                                </button>
                              </div>
                            ))}
                          </div>
                        )}

                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          onChange={(e) =>
                            setProductFiles(Array.from(e.target.files || []))
                          }
                          className="w-full border border-neutral-700 bg-neutral-900 p-3 text-sm text-white file:mr-4 file:border-0 file:bg-teal-600 file:px-4 file:py-2 file:text-xs file:font-black file:text-white"
                        />

                        <p className="mt-2 text-xs text-neutral-500">
                          You can select multiple photos at once. The first
                          photo is used as the main product photo.
                        </p>

                        {productFiles.length > 0 && (
                          <p className="mt-2 text-xs text-teal-400">
                            {productFiles.length} new photo(s) selected.
                          </p>
                        )}
                      </div>

                      {productMessage && (
                        <p className="mt-5 text-sm text-teal-400">
                          {productMessage}
                        </p>
                      )}

                      <div className="mt-7 flex flex-wrap gap-3">
                        <button
                          type="submit"
                          disabled={productSaving}
                          className="bg-teal-600 px-8 py-4 text-xs font-black tracking-[2px] hover:bg-teal-500 disabled:opacity-50"
                        >
                          {productSaving
                            ? "SAVING PRODUCT..."
                            : editingProductId
                              ? "UPDATE PRODUCT"
                              : "ADD PRODUCT"}
                        </button>

                        {editingProductId !== null && (
                          <button
                            type="button"
                            onClick={resetProductForm}
                            className="border border-white/30 px-8 py-4 text-xs font-black tracking-[2px]"
                          >
                            CANCEL EDIT
                          </button>
                        )}
                      </div>
                    </form>

                    <div className="mt-12">
                      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                        <h3 className="text-2xl font-black">
                          YOUR PRODUCTS ({products.length})
                        </h3>

                        <button
                          onClick={fetchProducts}
                          className="border border-white/40 px-5 py-3 text-[10px] font-black tracking-[2px] hover:border-teal-500 hover:bg-teal-600"
                        >
                          REFRESH PRODUCTS ↻
                        </button>
                      </div>

                      {products.length === 0 ? (
                        <div className="border border-white/15 bg-[#111] p-10 text-center">
                          <p className="text-xl font-black">NO PRODUCTS YET</p>
                          <p className="mt-3 text-sm text-neutral-400">
                            Add your first product using the form above.
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-4">
                          {products.map((product) => (
                            <div
                              key={product.id}
                              className="flex flex-wrap gap-5 border border-white/15 bg-[#111] p-5"
                            >
                              <img
                                src={product.images[0]}
                                alt={product.name}
                                className="h-32 w-28 bg-neutral-800 object-cover"
                              />

                              <div className="min-w-0 flex-1">
                                <p className="text-lg font-black">
                                  {product.name}
                                </p>
                                <p className="mt-1 text-xs text-teal-400">
                                  {product.category}
                                </p>
                                <p className="mt-2 font-bold">
                                  ₹{product.price}
                                </p>
                                <p className="mt-2 text-xs text-neutral-400">
                                  Sizes: {product.available_sizes.join(", ") || "None"}
                                </p>
                                <p className="mt-1 text-xs text-neutral-400">
                                  Stock: {product.available_sizes
                                    .map((size) => `${size}: ${product.stock[size] ?? 0}`)
                                    .join(" | ")}
                                </p>
                                <p className="mt-1 text-xs text-neutral-500">
                                  {product.images.length} photo(s)
                                </p>

                                <div className="mt-4 flex flex-wrap gap-3">
                                  <button
                                    onClick={() => editProduct(product)}
                                    className="bg-teal-600 px-5 py-2.5 text-[10px] font-black tracking-[2px] hover:bg-teal-500"
                                  >
                                    EDIT PRODUCT
                                  </button>

                                  <button
                                    onClick={() => deleteProduct(product)}
                                    className="border border-red-500/60 px-5 py-2.5 text-[10px] font-black tracking-[2px] text-red-400 hover:bg-red-600 hover:text-white"
                                  >
                                    DELETE PRODUCT
                                  </button>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
                      <div className="border border-white/15 bg-[#111] p-6">
                        <p className="text-[10px] font-bold tracking-[2px] text-neutral-400">
                          TOTAL ORDERS
                        </p>
                        <p className="mt-3 text-4xl font-black">
                          {orders.length}
                        </p>
                      </div>

                      <div className="border border-white/15 bg-[#111] p-6">
                        <p className="text-[10px] font-bold tracking-[2px] text-neutral-400">
                          PENDING ORDERS
                        </p>
                        <p className="mt-3 text-4xl font-black text-teal-400">
                          {pendingOrders}
                        </p>
                      </div>

                      <div className="border border-white/15 bg-[#111] p-6">
                        <p className="text-[10px] font-bold tracking-[2px] text-neutral-400">
                          TOTAL ORDER VALUE
                        </p>
                        <p className="mt-3 text-4xl font-black">
                          ₹{totalSales}
                        </p>
                      </div>
                    </div>

                    <div className="mt-10">
                      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                        <h3 className="text-2xl font-black">CUSTOMER ORDERS</h3>

                        <button
                          onClick={fetchOrders}
                          className="border border-white/40 px-5 py-3 text-[10px] font-black tracking-[2px] hover:border-teal-500 hover:bg-teal-600"
                        >
                          REFRESH ORDERS ↻
                        </button>
                      </div>

                      {orders.length === 0 ? (
                        <div className="border border-white/15 bg-[#111] p-10 text-center">
                          <p className="text-xl font-black">NO ORDERS YET</p>
                          <p className="mt-3 text-sm text-neutral-400">
                            Customer orders will appear here when they are placed.
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-6">
                          {orders.map((order) => (
                            <div
                              key={order.id}
                              className="border border-white/15 bg-[#111] p-5 md:p-7"
                            >
                              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/15 pb-5">
                                <div>
                                  <p className="text-[10px] font-bold tracking-[2px] text-neutral-400">
                                    ORDER ID
                                  </p>
                                  <p className="mt-1 text-lg font-black">
                                    #{order.id}
                                  </p>
                                  <p className="mt-2 text-xs text-neutral-400">
                                    {new Date(order.created_at).toLocaleString()}
                                  </p>
                                </div>

                                <div>
                                  <label className="mb-2 block text-[10px] font-bold tracking-[2px] text-neutral-400">
                                    ORDER STATUS
                                  </label>
                                  <select
                                    value={order.status}
                                    onChange={(e) =>
                                      updateOrderStatus(order.id, e.target.value)
                                    }
                                    className="bg-white px-4 py-3 text-sm font-bold text-black outline-none"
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
                                  <h4 className="mb-4 text-xs font-black tracking-[2px] text-teal-400">
                                    CUSTOMER DETAILS
                                  </h4>

                                  <p className="font-bold">{order.customer?.name}</p>
                                  <p className="mt-2 text-sm text-neutral-300">
                                    Phone: {order.customer?.phone}
                                  </p>
                                  <p className="mt-2 text-sm text-neutral-300">
                                    Address: {order.customer?.address}
                                  </p>
                                  <p className="mt-1 text-sm text-neutral-300">
                                    {order.customer?.city}, {order.customer?.state}
                                  </p>
                                  <p className="mt-1 text-sm text-neutral-300">
                                    Pincode: {order.customer?.pincode}
                                  </p>
                                </div>

                                <div>
                                  <h4 className="mb-4 text-xs font-black tracking-[2px] text-teal-400">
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
                                        className="h-16 w-14 bg-neutral-800 object-cover"
                                      />

                                      <div>
                                        <p className="font-bold">{item.name}</p>
                                        <p className="text-sm text-neutral-400">
                                          Size: {item.size}
                                        </p>
                                        <p className="text-sm">₹{item.price}</p>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>

                              {/* NEW: SHIPMENT TRACKING MANAGEMENT */}
                              <div className="border-t border-white/15 py-6">
                                <h4 className="mb-5 text-sm font-black tracking-[2px] text-teal-400">
                                  SHIPMENT TRACKING
                                </h4>

                                <div className="grid gap-5 md:grid-cols-3">
                                  {/* CURRENT LOCATION */}
                                  <div>
                                    <label className="mb-2 block text-[10px] font-bold tracking-[2px] text-neutral-400">
                                      CURRENT LOCATION
                                    </label>

                                    <input
                                      type="text"
                                      value={order.current_location || ""}
                                      onChange={(e) =>
                                        setOrders((previous) =>
                                          previous.map((item) =>
                                            item.id === order.id
                                              ? {
                                                  ...item,
                                                  current_location: e.target.value,
                                                }
                                              : item
                                          )
                                        )
                                      }
                                      placeholder="Example: Vijayawada"
                                      className={inputStyle}
                                    />

                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateOrderTracking(
                                          order.id,
                                          "current_location",
                                          order.current_location || ""
                                        )
                                      }
                                      className="mt-3 w-full bg-teal-600 px-4 py-3 text-[10px] font-black tracking-[2px] hover:bg-teal-500"
                                    >
                                      SAVE LOCATION
                                    </button>
                                  </div>

                                  {/* EXPECTED DELIVERY DATE */}
                                  <div>
                                    <label className="mb-2 block text-[10px] font-bold tracking-[2px] text-neutral-400">
                                      EXPECTED DELIVERY DATE
                                    </label>

                                    <input
                                      type="date"
                                      value={order.expected_delivery_date || ""}
                                      onChange={(e) =>
                                        setOrders((previous) =>
                                          previous.map((item) =>
                                            item.id === order.id
                                              ? {
                                                  ...item,
                                                  expected_delivery_date: e.target.value,
                                                }
                                              : item
                                          )
                                        )
                                      }
                                      className="w-full border border-neutral-700 bg-neutral-900 px-4 py-3 text-white outline-none"
                                    />

                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateOrderTracking(
                                          order.id,
                                          "expected_delivery_date",
                                          order.expected_delivery_date || ""
                                        )
                                      }
                                      className="mt-3 w-full bg-teal-600 px-4 py-3 text-[10px] font-black tracking-[2px] hover:bg-teal-500"
                                    >
                                      SAVE DELIVERY DATE
                                    </button>
                                  </div>

                                  {/* ACTUAL DELIVERED DATE */}
                                  <div>
                                    <label className="mb-2 block text-[10px] font-bold tracking-[2px] text-neutral-400">
                                      DELIVERED DATE
                                    </label>

                                    <input
                                      type="date"
                                      value={
                                        order.delivered_at
                                          ? order.delivered_at.slice(0, 10)
                                          : ""
                                      }
                                      onChange={(e) =>
                                        setOrders((previous) =>
                                          previous.map((item) =>
                                            item.id === order.id
                                              ? {
                                                  ...item,
                                                  delivered_at: e.target.value
                                                    ? new Date(
                                                        `${e.target.value}T12:00:00`
                                                      ).toISOString()
                                                    : null,
                                                }
                                              : item
                                          )
                                        )
                                      }
                                      className="w-full border border-neutral-700 bg-neutral-900 px-4 py-3 text-white outline-none"
                                    />

                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateOrderTracking(
                                          order.id,
                                          "delivered_at",
                                          order.delivered_at
                                            ? order.delivered_at.slice(0, 10)
                                            : ""
                                        )
                                      }
                                      className="mt-3 w-full bg-teal-600 px-4 py-3 text-[10px] font-black tracking-[2px] hover:bg-teal-500"
                                    >
                                      SAVE DELIVERED DATE
                                    </button>
                                  </div>
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/15 pt-5">
                                <div>
                                  <p className="text-[10px] font-bold tracking-[2px] text-neutral-400">
                                    PAYMENT METHOD
                                  </p>
                                  <p className="mt-1 font-bold">
                                    {order.payment_method === "Razorpay"
                                      ? "RAZORPAY"
                                      : "CASH ON DELIVERY"}
                                  </p>
                                  <p className="mt-2 text-xs text-neutral-400">
                                    PAYMENT STATUS: {order.payment_status || "Pending"}
                                  </p>
                                </div>

                                <p className="text-2xl font-black">
                                  ₹{order.total}
                                </p>
                              </div>

                              <button
                                onClick={() => deleteOrder(order.id)}
                                className="mt-5 text-xs font-black tracking-[2px] text-neutral-300 underline hover:text-teal-400"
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
              </>
            )}
          </div>
        </div>
      )}

      {/* PRODUCT PHOTO PREVIEW */}
      {previewProduct && (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto bg-black/90 px-4 py-8 backdrop-blur-sm"
          onClick={() => setPreviewProduct(null)}
        >
          <div
            className="my-auto w-full max-w-4xl border border-white/15 bg-[#111] p-5 sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-6 flex items-center justify-between">
              <div>
                <p className="text-[10px] font-black tracking-[3px] text-teal-400">
                  THE 7MEN COLLECTION
                </p>
                <h2 className="mt-2 text-2xl font-black">
                  {previewProduct.name}
                </h2>
                <p className="mt-1 text-sm text-neutral-400">
                  ₹{previewProduct.price}
                </p>
              </div>

              <button
                onClick={() => setPreviewProduct(null)}
                className="text-3xl text-white hover:text-teal-400"
              >
                ×
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {previewProduct.images.map((image, index) => (
                <div key={`${image}-${index}`}>
                  <img
                    src={image}
                    alt={`${previewProduct.name} photo ${index + 1}`}
                    className="aspect-[3/4] w-full bg-neutral-900 object-cover"
                  />
                  <p className="mt-3 text-center text-xs font-black tracking-[2px] text-teal-400">
                    PHOTO {index + 1}
                  </p>
                </div>
              ))}
            </div>

            <button
              onClick={() => setPreviewProduct(null)}
              className="mt-7 w-full bg-teal-600 py-4 text-xs font-black tracking-[3px] hover:bg-teal-500"
            >
              CLOSE
            </button>
          </div>
        </div>
      )}
    </main>
  );
}