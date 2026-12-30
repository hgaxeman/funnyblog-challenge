"use client";

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signOut, useSession } from "@/lib/auth-client";

interface MenuPost {
  slug: string;
  title: string;
  excerpt: string;
}

/** Adds the template's `body.single` class while a post page is mounted. */
export function SingleBodyClass() {
  useEffect(() => {
    document.body.classList.add("single");
    return () => document.body.classList.remove("single");
  }, []);
  return null;
}

export function PublicShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { data: session } = useSession();
  const user = session?.user;
  const isAdmin = user && "role" in user && user.role === "admin";

  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const [menuPosts, setMenuPosts] = useState<MenuPost[]>([]);
  const headerSearchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    document.body.classList.add("is-preload");
    const timer = window.setTimeout(
      () => document.body.classList.remove("is-preload"),
      100,
    );
    return () => {
      window.clearTimeout(timer);
      document.body.classList.remove("is-preload", "is-menu-visible", "single");
    };
  }, []);

  useEffect(() => {
    document.body.classList.toggle("is-menu-visible", menuOpen);
    return () => document.body.classList.remove("is-menu-visible");
  }, [menuOpen]);

  useEffect(() => {
    if (searchOpen) headerSearchRef.current?.focus();
  }, [searchOpen]);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/posts?perPage=4", { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json?.data) setMenuPosts(json.data);
      })
      .catch(() => {
        // Menu simply stays empty if the API is unreachable.
      });
    return () => controller.abort();
  }, []);

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = new FormData(event.currentTarget)
      .get("query")
      ?.toString()
      .trim();
    setSearchOpen(false);
    setMenuOpen(false);
    router.push(value ? `/?q=${encodeURIComponent(value)}` : "/");
  }

  async function handleSignOut() {
    await signOut();
    setMenuOpen(false);
    router.push("/");
    router.refresh();
  }

  const menu = (
    <section id="menu" aria-hidden={!menuOpen}>
      <section>
        <form className="search" onSubmit={submitSearch}>
          <input
            type="text"
            name="query"
            placeholder="Search"
            aria-label="Search posts"
          />
        </form>
      </section>

      <section>
        <ul className="links">
          {menuPosts.length > 0 ? (
            menuPosts.map((item) => (
              <li key={item.slug}>
                <Link
                  href={`/posts/${item.slug}`}
                  onClick={() => setMenuOpen(false)}
                >
                  <h3>{item.title}</h3>
                  <p>{item.excerpt}</p>
                </Link>
              </li>
            ))
          ) : (
            <li>
              <Link href="/">
                <h3>Latest posts</h3>
                <p>Fresh stories from the home feed</p>
              </Link>
            </li>
          )}
        </ul>
      </section>

      <section>
        {user ? (
          <ul className="actions stacked">
            <li>
              <span>
                Signed in as <strong>{user.name}</strong>
              </span>
            </li>
            <li>
              <Link
                href="/dashboard"
                className="button large fit"
                onClick={() => setMenuOpen(false)}
              >
                Dashboard
              </Link>
            </li>
            {isAdmin ? (
              <li>
                <Link
                  href="/admin"
                  className="button large fit"
                  onClick={() => setMenuOpen(false)}
                >
                  Admin
                </Link>
              </li>
            ) : null}
            <li>
              <button
                type="button"
                className="button large fit"
                onClick={handleSignOut}
              >
                Log Out
              </button>
            </li>
          </ul>
        ) : (
          <ul className="actions stacked">
            <li>
              <Link
                href="/login"
                className="button large fit"
                onClick={() => setMenuOpen(false)}
              >
                Log In
              </Link>
            </li>
            <li>
              <Link
                href="/register"
                className="button large fit"
                onClick={() => setMenuOpen(false)}
              >
                Register
              </Link>
            </li>
          </ul>
        )}
      </section>
    </section>
  );

  return (
    <div id="wrapper">
      <header id="header">
        <h1>
          <Link href="/">FunnyBlog</Link>
        </h1>
        <nav className="links">
          <ul>
            <li>
              <Link href="/">Home</Link>
            </li>
            {user ? (
              <li>
                <Link href="/dashboard">Dashboard</Link>
              </li>
            ) : (
              <li>
                <Link href="/register">Register</Link>
              </li>
            )}
            {isAdmin ? (
              <li>
                <Link href="/admin">Admin</Link>
              </li>
            ) : null}
          </ul>
        </nav>
        <nav className="main">
          <ul>
            <li className="search">
              <a
                className="fa-search"
                href="#search"
                onClick={(event) => {
                  event.preventDefault();
                  if (searchOpen) {
                    setSearchOpen(false);
                  } else {
                    setSearchOpen(true);
                  }
                }}
              >
                Search
              </a>
              <form
                id="search"
                className={searchOpen ? "visible" : undefined}
                onSubmit={submitSearch}
              >
                <input
                  ref={headerSearchRef}
                  type="text"
                  name="query"
                  placeholder="Search"
                  aria-label="Search posts"
                  onBlur={() =>
                    window.setTimeout(() => setSearchOpen(false), 100)
                  }
                />
              </form>
            </li>
            <li className="menu">
              <a
                className="fa-bars"
                href="#menu"
                onClick={(event) => {
                  event.preventDefault();
                  setMenuOpen((open) => !open);
                }}
              >
                Menu
              </a>
            </li>
          </ul>
        </nav>
      </header>

      {mounted ? createPortal(menu, document.body) : null}

      {children}
    </div>
  );
}
