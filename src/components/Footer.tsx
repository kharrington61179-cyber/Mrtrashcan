import { Link } from "@tanstack/react-router";

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-slate-50">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {/* Brand */}
          <div>
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white font-bold text-sm shadow-sm">
                M
              </div>
              <span className="text-base font-bold text-slate-900">
                Mr.<span className="text-emerald-600">Trashcan</span>
              </span>
            </div>
            <p className="mt-3 text-sm text-slate-500">
              Trash day, handled. We take the hassle out of trash day so you never miss a pickup.
            </p>
            <div className="mt-3 space-y-1">
              <a href="tel:+12014860347" className="block text-sm text-slate-600 hover:text-emerald-600">📞 (201) 486-0347</a>
              <a href="mailto:hello@mrtrashcann.com" className="block text-sm text-slate-600 hover:text-emerald-600">✉️ hello@mrtrashcann.com</a>
              <p className="text-sm text-slate-500">📍 Morris County, Sussex County, Warren County, NJ</p>
            </div>
          </div>

          {/* Services */}
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Services</h3>
            <ul className="mt-3 space-y-2">
              <li><span className="text-sm text-slate-500 hover:text-emerald-600 cursor-default">Trash Can Retrieval</span></li>
              <li><span className="text-sm text-slate-500 hover:text-emerald-600 cursor-default">Back & Forth Service</span></li>
              <li><span className="text-sm text-slate-500 hover:text-emerald-600 cursor-default">Apartment Valet Trash</span></li>
              <li><span className="text-sm text-slate-500 hover:text-emerald-600 cursor-default">Multi-Property Management</span></li>
            </ul>
          </div>

          {/* Company */}
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Company</h3>
            <ul className="mt-3 space-y-2">
              <li><a href="#about" className="text-sm text-slate-500 hover:text-emerald-600">About</a></li>
              <li><a href="#careers" className="text-sm text-slate-500 hover:text-emerald-600">Careers</a></li>
              <li><a href="#contact" className="text-sm text-slate-500 hover:text-emerald-600">Contact</a></li>
              <li><span className="text-sm text-slate-500 hover:text-emerald-600 cursor-default">Blog</span></li>
            </ul>
          </div>

          {/* Support + App */}
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Support</h3>
            <ul className="mt-3 space-y-2">
              <li><a href="#faq" className="text-sm text-slate-500 hover:text-emerald-600">FAQ</a></li>
              <li><span className="text-sm text-slate-500 hover:text-emerald-600 cursor-default">Privacy Policy</span></li>
              <li><span className="text-sm text-slate-500 hover:text-emerald-600 cursor-default">Terms of Service</span></li>
              <li><Link to="/signup" className="text-sm font-medium text-emerald-600 hover:text-emerald-700">Get Started →</Link></li>
            </ul>
            <h3 className="mt-5 text-sm font-semibold text-slate-900">Get the App</h3>
            <div className="mt-2 flex flex-col gap-1.5">
              <button onClick={() => {
                const w = window as any;
                if (w.__PWA_INSTALL__) { w.__PWA_INSTALL__(); return; }
                const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
                const isAndroid = /Android/.test(navigator.userAgent);
                if (isIOS) { alert('📲 iPhone: Tap the Share button (📤) in Safari, then "Add to Home Screen"'); }
                else if (isAndroid) { alert('📲 Android: Tap the menu (⋮) in Chrome, then "Add to Home Screen" or "Install app"'); }
                else { alert('📲 Open this site on your phone and tap "Add to Home Screen" in your browser menu.'); }
              }} className="flex items-center gap-1.5 rounded-lg bg-black px-3 py-1.5 text-white hover:bg-slate-800 transition-all">
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor"><path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.8-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z"/></svg>
                <span className="text-xs font-medium">App Store</span>
              </button>
              <button onClick={() => {
                const w = window as any;
                if (w.__PWA_INSTALL__) { w.__PWA_INSTALL__(); return; }
                const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
                const isAndroid = /Android/.test(navigator.userAgent);
                if (isIOS) { alert('📲 iPhone: Tap the Share button (📤) in Safari, then "Add to Home Screen"'); }
                else if (isAndroid) { alert('📲 Android: Tap the menu (⋮) in Chrome, then "Add to Home Screen" or "Install app"'); }
                else { alert('📲 Open this site on your phone and tap "Add to Home Screen" in your browser menu.'); }
              }} className="flex items-center gap-1.5 rounded-lg bg-black px-3 py-1.5 text-white hover:bg-slate-800 transition-all">
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor"><path d="M3.609 1.814L13.792 12 3.61 22.186a.996.996 0 01-.61-.92V2.734a1 1 0 01.609-.92zm10.89 10.893l2.302 2.302-10.937 6.333 8.635-8.635zm3.199-3.199l2.807 1.626a1 1 0 010 1.732l-2.807 1.626L15.206 12l2.492-2.492zM5.864 2.658L16.8 8.978l-2.302 2.302-8.634-8.622z"/></svg>
                <span className="text-xs font-medium">Google Play</span>
              </button>
            </div>
          </div>
        </div>

        <div className="mt-10 border-t border-slate-200 pt-6">
          <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
            <p className="text-xs text-slate-400">
              &copy; {new Date().getFullYear()} Mr. Trashcan. All rights reserved.
            </p>
            <div className="flex items-center gap-4">
              <span className="text-xs text-slate-400">Made with ♻️</span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
