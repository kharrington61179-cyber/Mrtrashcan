import { Link } from "@tanstack/react-router";
import { useState } from "react";

export function Header() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="glass fixed top-0 left-0 right-0 z-50">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2.5">
          <img src="/logo.svg" alt="Mr. Trashcan" className="h-10 w-10" />
          <span className="text-lg font-bold text-slate-900">
            Mr.<span className="text-emerald-600">Trashcan</span>
          </span>
        </Link>

        {/* Desktop nav */}
        <nav className="hidden items-center gap-6 md:flex">
          <Link to="/" className="text-sm font-medium text-slate-600 transition-colors hover:text-emerald-600" activeProps={{ className: "text-emerald-600" }}>
            Home
          </Link>
          <a href="#features" className="text-sm font-medium text-slate-600 transition-colors hover:text-emerald-600">
            Features
          </a>
          <a href="#pricing" className="text-sm font-medium text-slate-600 transition-colors hover:text-emerald-600">
            Pricing
          </a>
          <a href="#how-it-works" className="text-sm font-medium text-slate-600 transition-colors hover:text-emerald-600">
            How It Works
          </a>
          <Link to="/runner" className="text-sm font-medium text-slate-600 transition-colors hover:text-emerald-600 border-l border-slate-200 pl-4">
            Runner Portal
          </Link>
          <Link to="/dispatcher" className="text-sm font-medium text-slate-600 transition-colors hover:text-indigo-600">
            Dispatch
          </Link>
          <Link to="/admin" className="text-sm font-medium text-slate-600 transition-colors hover:text-amber-600">
            Admin
          </Link>
          <Link to="/dashboard" className="text-sm font-medium text-slate-600 transition-colors hover:text-emerald-600">
            Dashboard
          </Link>
          <Link to="/photos" className="text-sm font-medium text-slate-600 transition-colors hover:text-emerald-600">
            Photos
          </Link>
          <Link to="/signup" className="btn-primary text-sm px-5 py-2.5">
            Start Free Trial
          </Link>
          <Link to="/signin" className="text-sm font-medium text-slate-500 transition-colors hover:text-emerald-600 border-l border-slate-200 pl-4">
            Sign In
          </Link>
        </nav>

        {/* Mobile hamburger */}
        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden"
          aria-label="Toggle menu"
        >
          {mobileOpen ? (
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          ) : (
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
            </svg>
          )}
        </button>
      </div>

      {/* Mobile nav */}
      {mobileOpen && (
        <nav className="border-t border-slate-200 bg-white px-4 pb-4 pt-2 md:hidden">
          <div className="flex flex-col gap-2">
            <Link to="/" className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100" onClick={() => setMobileOpen(false)}>
              Home
            </Link>
            <a href="#features" className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100" onClick={() => setMobileOpen(false)}>
              Features
            </a>
            <a href="#pricing" className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100" onClick={() => setMobileOpen(false)}>
              Pricing
            </a>
            <a href="#how-it-works" className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100" onClick={() => setMobileOpen(false)}>
              How It Works
            </a>
            <Link to="/runner" className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100" onClick={() => setMobileOpen(false)}>
              Runner Portal
            </Link>
            <Link to="/dispatcher" className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100" onClick={() => setMobileOpen(false)}>
              Dispatch
            </Link>
            <Link to="/admin" className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100" onClick={() => setMobileOpen(false)}>
              Admin
            </Link>
            <Link to="/dashboard" className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100" onClick={() => setMobileOpen(false)}>
              Dashboard
            </Link>
            <Link to="/photos" className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100" onClick={() => setMobileOpen(false)}>
              Photos
            </Link>
            <Link to="/signup" className="btn-primary mt-2 text-center" onClick={() => setMobileOpen(false)}>
              Start Free Trial
            </Link>
            <Link to="/signin" className="rounded-lg px-3 py-2 text-sm font-medium text-slate-500 hover:bg-slate-100" onClick={() => setMobileOpen(false)}>
              Sign In
            </Link>
          </div>
        </nav>
      )}
    </header>
  );
}
