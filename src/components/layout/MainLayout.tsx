import { ReactNode } from "react";
import { Sidebar } from "./Sidebar";
import { MobileNav } from "./MobileNav";
import { AnimatedBackground } from "../AnimatedBackground";

interface MainLayoutProps {
  children: ReactNode;
}

export function MainLayout({ children }: MainLayoutProps) {
  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      <AnimatedBackground />
      <MobileNav />
      <Sidebar />
      <main className="flex-1 w-full md:ml-20 lg:ml-64 p-4 sm:p-6 lg:p-8 transition-all duration-300 md:mt-0" style={{ marginTop: 'calc(4rem + max(2.5rem, env(safe-area-inset-top)))' }}>
        {children}
      </main>
    </div>
  );
}
