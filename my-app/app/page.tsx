
"use client";

import { useState } from "react";

const products = [
  {
    id: 1,
    name: "OVERSIZED BLACK TEE",
    category: "ESSENTIALS",
    price: 999,
    image: "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=800",
    tag: "BESTSELLER",
  },
  {
    id: 2,
    name: "URBAN STREET SHIRT",
    category: "NEW SEASON",
    price: 1299,
    image: "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=800",
    tag: "NEW",
  },
  {
    id: 3,
    name: "RELAXED FIT PANTS",
    category: "BOTTOMWEAR",
    price: 1499,
    image: "https://images.unsplash.com/photo-1517438476312-10d79c077509?w=800",
    tag: "POPULAR",
  },
  {
    id: 4,
    name: "MINIMAL STREETWEAR",
    category: "ESSENTIALS",
    price: 1199,
    image: "https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?w=800",
    tag: "LIMITED",
  },
];

const collections = [
  { number: "01", name: "SHIRTS", description: "Everyday statements" },
  { number: "02", name: "PANTS", description: "Redefine your fit" },
  { number: "03", name: "SLEEVES", description: "Made to stand out" },
];

export default function Home() {
  const [cart, setCart] = useState<number[]>([]);
  const [cartOpen, setCartOpen] = useState(false);

  const total = products
    .filter((product) => cart.includes(product.id))
    .reduce(
      (sum, product) =>
        sum + product.price * cart.filter((id) => id === product.id).length,
      0
    );

  function addToCart(id: number) {
    setCart((old) => [...old, id]);
    setCartOpen(true);
  }

  function removeFromCart(index: number) {
    setCart((old) => old.filter((_, i) => i !== index));
  }

  return (
    <main className="min-h-screen bg-[#080808] text-white">

      <div className="border-b border-white/10 py-3 text-center text-[10px] tracking-[0.3em] text-gray-400">
        DISCOVER THE NEW STANDARD OF STREETWEAR
      </div>

      {/* NAVIGATION */}
      <header className="sticky top-0 z-50 flex items-center justify-between border-b border-white/10 bg-[#080808]/95 px-6 py-5 backdrop-blur md:px-12">
        <a href="#home" className="text-2xl font-black tracking-tighter">
          THE-7MEN<span className="text-gray-500">.</span>
        </a>

        <nav className="hidden gap-8 text-[11px] tracking-[0.2em] text-gray-400 md:flex">
          <a href="#home" className="hover:text-white">HOME</a>
          <a href="#collections" className="hover:text-white">COLLECTIONS</a>
          <a href="#products" className="hover:text-white">SHOP</a>
          <a href="#about" className="hover:text-white">ABOUT</a>
        </nav>

        <button
          onClick={() => setCartOpen(true)}
          className="border border-white/30 px-5 py-3 text-xs tracking-widest hover:bg-white hover:text-black"
        >
          BAG ({cart.length})
        </button>
      </header>

      {/* HERO */}
      <section
        id="home"
        className="relative flex min-h-[680px] items-center overflow-hidden bg-cover bg-center px-6 md:px-16"
        style={{
          backgroundImage:
            "linear-gradient(90deg,rgba(0,0,0,.92),rgba(0,0,0,.35)),url('https://images.unsplash.com/photo-1523398002811-999ca8dec234?w=1800')",
        }}
      >
        <div className="absolute right-8 top-20 hidden text-[200px] font-black leading-none text-white/[0.035] md:block">
          7
        </div>

        <div className="relative z-10 max-w-3xl py-24">
          <p className="mb-6 text-xs tracking-[0.5em] text-gray-400">
            INDEPENDENT STREETWEAR LABEL
          </p>

          <h1 className="text-6xl font-black leading-[0.9] tracking-tighter md:text-8xl">
            NOT MADE
            <br />
            TO <span className="text-gray-500">BLEND.</span>
          </h1>

          <p className="mt-8 max-w-md text-sm leading-7 text-gray-300">
            A new perspective on everyday streetwear.
            Designed for those who create their own identity.
          </p>

          <a
            href="#products"
            className="mt-10 inline-block bg-white px-9 py-4 text-xs font-bold tracking-widest text-black transition hover:bg-gray-300"
          >
            EXPLORE COLLECTION ↗
          </a>
        </div>

        <div className="absolute bottom-8 right-8 text-[10px] tracking-widest text-gray-400">
          EST. 2026 — THE-7MEN
        </div>
      </section>

      {/* COLLECTIONS */}
      <section id="collections" className="border-t border-white/10 px-6 py-24 md:px-12">
        <div className="mb-12 flex items-end justify-between">
          <div>
            <p className="mb-3 text-[10px] tracking-[0.4em] text-gray-500">
              CURATED FOR YOU
            </p>
            <h2 className="text-4xl font-black tracking-tight md:text-6xl">
              THE COLLECTION
            </h2>
          </div>
          <span className="text-xs text-gray-500">01 — 03</span>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {collections.map((item) => (
            <a
              href="#products"
              key={item.number}
              className="group flex min-h-[260px] flex-col justify-between border border-white/10 bg-[#111] p-7 transition duration-300 hover:border-white hover:bg-[#191919]"
            >
              <div className="flex justify-between text-xs text-gray-500">
                <span>{item.number}</span>
                <span>THE-7MEN</span>
              </div>

              <div>
                <p className="mb-3 text-xs tracking-widest text-gray-500">
                  {item.description}
                </p>
                <h3 className="text-4xl font-black tracking-tight transition group-hover:translate-x-2 md:text-5xl">
                  {item.name} ↗
                </h3>
              </div>
            </a>
          ))}
        </div>
      </section>

      {/* PRODUCTS */}
      <section id="products" className="border-t border-white/10 px-6 py-24 md:px-12">
        <div className="mb-12 flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="mb-3 text-[10px] tracking-[0.4em] text-gray-500">
              LATEST DROPS
            </p>
            <h2 className="text-4xl font-black tracking-tight md:text-6xl">
              NEW ARRIVALS
            </h2>
          </div>
          <p className="text-xs tracking-widest text-gray-500">
            THE LATEST COLLECTION
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4 md:grid-cols-4 md:gap-6">
          {products.map((product) => (
            <article key={product.id} className="group">
              <div className="relative overflow-hidden bg-[#171717]">
                <img
                  src={product.image}
                  alt={product.name}
                  className="aspect-[3/4] w-full object-cover transition duration-700 group-hover:scale-105"
                />

                <span className="absolute left-3 top-3 bg-white px-3 py-2 text-[9px] font-bold tracking-widest text-black">
                  {product.tag}
                </span>

                <button
                  onClick={() => addToCart(product.id)}
                  className="absolute bottom-0 w-full bg-white py-4 text-[10px] font-bold tracking-widest text-black transition hover:bg-gray-300 md:translate-y-full md:group-hover:translate-y-0"
                >
                  ADD TO BAG +
                </button>
              </div>

              <div className="pt-4">
                <p className="mb-2 text-[9px] tracking-widest text-gray-500">
                  {product.category}
                </p>
                <h3 className="text-xs font-bold tracking-wide md:text-sm">
                  {product.name}
                </h3>
                <p className="mt-2 text-sm text-gray-400">
                  ₹{product.price.toLocaleString("en-IN")}
                </p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* ABOUT */}
      <section
        id="about"
        className="border-t border-white/10 px-6 py-28 text-center md:px-12"
      >
        <p className="text-xs tracking-[0.5em] text-gray-500">
          MORE THAN CLOTHING
        </p>

        <h2 className="mt-6 text-5xl font-black tracking-tighter md:text-7xl">
          WEAR YOUR IDENTITY.
        </h2>

        <p className="mx-auto mt-8 max-w-xl text-sm leading-7 text-gray-400">
          THE-7MEN brings together modern design and street culture.
          This is your space. Make it yours.
        </p>
      </section>

      {/* FOOTER */}
      <footer className="flex flex-col justify-between gap-5 border-t border-white/10 px-6 py-10 md:flex-row md:items-center md:px-12">
        <div>
          <h2 className="text-2xl font-black tracking-tight">THE-7MEN.</h2>
          <p className="mt-2 text-[10px] tracking-widest text-gray-500">
            © 2026 THE-7MEN. ALL RIGHTS RESERVED.
          </p>
        </div>
        <a href="#home" className="text-xs tracking-widest text-gray-400 hover:text-white">
          BACK TO TOP ↑
        </a>
      </footer>

      {/* CART PANEL */}
      {cartOpen && (
        <div className="fixed inset-0 z-[100] flex justify-end bg-black/70">
          <div className="h-full w-full max-w-sm overflow-y-auto bg-[#111] p-7 shadow-2xl">
            <div className="flex justify-between border-b border-white/10 pb-6">
              <h2 className="text-xl font-black">
                YOUR BAG ({cart.length})
              </h2>
              <button onClick={() => setCartOpen(false)}>✕</button>
            </div>

            {cart.length === 0 ? (
              <p className="mt-10 text-sm text-gray-400">
                Your bag is currently empty.
              </p>
            ) : (
              <>
                <div className="mt-6 space-y-5">
                  {cart.map((id, index) => {
                    const item = products.find((p) => p.id === id);

                    if (!item) return null;

                    return (
                      <div
                        key={`${id}-${index}`}
                        className="flex items-center justify-between gap-3 text-sm"
                      >
                        <span>{item.name}</span>
                        <span>₹{item.price.toLocaleString("en-IN")}</span>
                        <button
                          onClick={() => removeFromCart(index)}
                          className="text-gray-500 hover:text-white"
                        >
                          ✕
                        </button>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-10 flex justify-between border-t border-white/10 pt-5 font-bold">
                  <span>TOTAL</span>
                  <span>₹{total.toLocaleString("en-IN")}</span>
                </div>

                <p className="mt-5 text-xs leading-6 text-gray-500">
                  Demo shopping cart. Checkout and payment are not connected yet.
                </p>
              </>
            )}

            <button
              onClick={() => setCartOpen(false)}
              className="mt-10 w-full bg-white py-4 text-xs font-bold tracking-widest text-black"
            >
              CONTINUE SHOPPING
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
