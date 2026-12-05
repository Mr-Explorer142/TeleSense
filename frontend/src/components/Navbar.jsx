import { NavLink } from "react-router-dom";

import ThemeToggle from "./ThemeToggle";
import { BrandIcon, ChatIcon, DashboardIcon, TableIcon } from "./icons";

const links = [
  { to: "/", label: "Dashboard", icon: DashboardIcon, end: true },
  { to: "/analyze", label: "Analyze", icon: ChatIcon },
  { to: "/feedback", label: "Feedback", icon: TableIcon },
];

function linkClasses({ isActive }) {
  return [
    "inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
    isActive
      ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white",
  ].join(" ");
}

export default function Navbar() {
  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/85 backdrop-blur dark:border-slate-800 dark:bg-slate-950/85">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <NavLink to="/" className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm dark:bg-indigo-500">
            <BrandIcon className="h-6 w-6" />
          </span>
          <span className="leading-tight">
            <span className="block text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-100">
              TeleSense
            </span>
            <span className="block text-xs font-medium text-slate-500 dark:text-slate-400">
              Telecom feedback analytics
            </span>
          </span>
        </NavLink>

        <div className="flex w-full items-center justify-between gap-2 sm:w-auto">
          <nav className="flex items-center gap-1 overflow-x-auto">
            {links.map((link) => {
              const Icon = link.icon;
              return (
                <NavLink
                  key={link.to}
                  to={link.to}
                  end={link.end}
                  className={linkClasses}
                >
                  <Icon className="h-4 w-4" />
                  {link.label}
                </NavLink>
              );
            })}
          </nav>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
