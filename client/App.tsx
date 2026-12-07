import "./global.css";

import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import ContactWidget from "./components/ContactWidget";
import OfflineSyncProvider from "./components/OfflineSyncProvider";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import RequireAuth from "./components/RequireAuth";
import Index from "./pages/Index";
import NotFound from "./pages/NotFound";
import Login from "./pages/Login";
import OfflineAccess from "./pages/OfflineAccess";
import SignUp from "./pages/SignUp";
import ForgotPassword from "./pages/ForgotPassword";
import Dashboard from "./pages/Dashboard";
import Reports from "./pages/Reports";
import ReportView from "./pages/ReportView";
import Account from "./pages/Account";
import About from "./pages/About";
import Contact from "./pages/Contact";
import SyncCache from "./pages/SyncCache";
import NouveauDocument from "./pages/NouveauDocument";
import MesDocuments from "./pages/MesDocuments";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <ContactWidget />
      <OfflineSyncProvider />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/login" element={<Login />} />
          <Route path="/offline-access" element={<OfflineAccess />} />
          <Route path="/signup" element={<SignUp />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/dashboard" element={<RequireAuth><Dashboard /></RequireAuth>} />
          <Route path="/account" element={<RequireAuth><Account /></RequireAuth>} />
          <Route path="/reports" element={<RequireAuth allowOfflineAccess><Reports /></RequireAuth>} />
          <Route path="/reports/:reportId" element={<RequireAuth><ReportView /></RequireAuth>} />
          <Route path="/nouveau-document" element={<RequireAuth><NouveauDocument /></RequireAuth>} />
          <Route path="/mes-documents" element={<RequireAuth><MesDocuments /></RequireAuth>} />
          <Route path="/sync-cache" element={<RequireAuth allowOfflineAccess><SyncCache /></RequireAuth>} />
          <Route path="/about" element={<About />} />
          <Route path="/contact" element={<Contact />} />
          {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
