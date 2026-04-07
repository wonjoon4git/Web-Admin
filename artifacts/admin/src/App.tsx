import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import Layout from "@/components/Layout";
import LoginPage from "@/pages/LoginPage";
import Dashboard from "@/pages/Dashboard";
import ShopList from "@/pages/ShopList";
import ShopDetail from "@/pages/ShopDetail";
import ShopForm from "@/pages/ShopForm";

import ExpertList from "@/pages/ExpertList";
import ExpertDetail from "@/pages/ExpertDetail";
import UserList from "@/pages/UserList";
import UserDetail from "@/pages/UserDetail";
import ReservationList from "@/pages/ReservationList";
import InquiryList from "@/pages/InquiryList";
import ReviewDisputeList from "@/pages/ReviewDisputeList";
import NoticeList from "@/pages/NoticeList";
import SettlementList from "@/pages/SettlementList";
import ShopApplicationList from "@/pages/ShopApplicationList";
import NotifySignupList from "@/pages/NotifySignupList";
import CareerVerificationList from "@/pages/CareerVerificationList";
import NotFound from "@/pages/not-found";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 0,
      retry: 1,
    },
  },
});

function Router() {
  return (
    <Layout>
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/shops" component={ShopList} />
        <Route path="/shops/new" component={ShopForm} />
        <Route path="/shops/:id/edit" component={ShopDetail} />
        <Route path="/shops/:id" component={ShopDetail} />
        <Route path="/experts" component={ExpertList} />
        <Route path="/experts/:id" component={ExpertDetail} />
        <Route path="/users" component={UserList} />
        <Route path="/users/:id" component={UserDetail} />
        <Route path="/reservations" component={ReservationList} />
        <Route path="/inquiries" component={InquiryList} />
        <Route path="/review-disputes" component={ReviewDisputeList} />
        <Route path="/notices" component={NoticeList} />
        <Route path="/settlements" component={SettlementList} />
        <Route path="/shop-applications" component={ShopApplicationList} />
        <Route path="/notify-signups" component={NotifySignupList} />
        <Route path="/career-verifications" component={CareerVerificationList} />
        <Route component={NotFound} />
      </Switch>
    </Layout>
  );
}

function AuthGate() {
  const { authenticated, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm text-muted-foreground">로딩중...</p>
        </div>
      </div>
    );
  }

  if (!authenticated) {
    return <LoginPage />;
  }

  return (
    <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
      <Router />
    </WouterRouter>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <AuthProvider>
          <AuthGate />
          <Toaster />
        </AuthProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
