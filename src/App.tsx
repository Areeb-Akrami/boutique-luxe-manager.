import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/hooks/useAuth";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import Bills from "./pages/Bills";
import MultiBill from "./pages/MultiBill";
import Dupattas from "./pages/Dupattas";
import Salaries from "./pages/Salaries";
import Workers from "./pages/Workers";
import Expenses from "./pages/Expenses";
import Insights from "./pages/Insights";
import Settings from "./pages/Settings";
import Masters from "./pages/Masters";
import MasterDetail from "./pages/MasterDetail";
import NotFound from "./pages/NotFound";
import CustomerRecords from "./pages/CustomerRecords";
import PublicBill from "./pages/PublicBill";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/auth" element={<Auth />} />
            <Route path="/bills" element={<Bills />} />
            <Route path="/multi-bill" element={<MultiBill />} />
            <Route path="/dupattas" element={<Dupattas />} />
            <Route path="/salaries" element={<Salaries />} />
            <Route path="/workers" element={<Workers />} />
            <Route path="/expenses" element={<Expenses />} />
            <Route path="/insights" element={<Insights />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/masters" element={<Masters />} />
            <Route path="/masters/:id" element={<MasterDetail />} />
            <Route path="/bills/public/:token" element={<PublicBill />} />
            <Route path="/customer-records" element={<CustomerRecords />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
