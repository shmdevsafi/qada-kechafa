import "./global.css";

import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import ContactWidget from "./components/ContactWidget";
import OfflineSyncProvider from "./components/OfflineSyncProvider";
import AiAssistantWidget from "./components/AiAssistantWidget";
import AdnaneChatWidget from "./components/AdnaneChatWidget";
import Adnane from "./pages/Adnane";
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
import Members from "./pages/Members";
import MemberDetail from "./pages/MemberDetail";
import Reports from "./pages/Reports";
import ReportView from "./pages/ReportView";
import Sessions from "./pages/Sessions";
import Ideas from "./pages/Ideas";
import Account from "./pages/Account";
import About from "./pages/About";
import Contact from "./pages/Contact";
import AttendanceScan from "./pages/AttendanceScan";
import MembershipList from "./pages/MembershipList";
import MembershipManage from "./pages/MembershipManage";
import SyncCache from "./pages/SyncCache";
import PendingRegistrations from "./pages/PendingRegistrations";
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
      <AiAssistantWidget />
      <BrowserRouter>
        <AdnaneChatWidget />
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/login" element={<Login />} />
          <Route path="/offline-access" element={<OfflineAccess />} />
          <Route path="/signup" element={<SignUp />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/dashboard" element={<RequireAuth><Dashboard /></RequireAuth>} />
          <Route path="/account" element={<RequireAuth><Account /></RequireAuth>} />
          <Route path="/members" element={<RequireAuth allowOfflineAccess><Members /></RequireAuth>} />
          <Route path="/members/:memberId" element={<RequireAuth><MemberDetail /></RequireAuth>} />
          <Route path="/reports" element={<RequireAuth><Reports /></RequireAuth>} />
          <Route path="/reports/:reportId" element={<RequireAuth><ReportView /></RequireAuth>} />
          <Route path="/nouveau-document" element={<RequireAuth><NouveauDocument /></RequireAuth>} />
          <Route path="/mes-documents" element={<RequireAuth><MesDocuments /></RequireAuth>} />
          <Route path="/sessions" element={<RequireAuth allowOfflineAccess><Sessions /></RequireAuth>} />
          <Route path="/attendance-scan" element={<RequireAuth allowOfflineAccess><AttendanceScan /></RequireAuth>} />
          <Route path="/sync-cache" element={<RequireAuth allowOfflineAccess><SyncCache /></RequireAuth>} />
          <Route path="/membership" element={<RequireAuth><MembershipList /></RequireAuth>} />
          <Route path="/membership/manage" element={<RequireAuth><MembershipManage /></RequireAuth>} />
          <Route path="/pending-registrations" element={<RequireAuth><PendingRegistrations /></RequireAuth>} />
          <Route path="/ideas" element={<RequireAuth><Ideas /></RequireAuth>} />
          <Route path="/about" element={<About />} />
          <Route path="/adnane" element={<RequireAuth><Adnane /></RequireAuth>} />
          <Route path="/contact" element={<Contact />} />
          {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
