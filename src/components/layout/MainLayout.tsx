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
      <main className="flex-1 w-full md:ml-20 lg:ml-64 p-4 sm:p-6 lg:p-8 transition-all duration-300 mt-20 md:mt-0">
        {children}
      </main>
    </div>
  );
}
