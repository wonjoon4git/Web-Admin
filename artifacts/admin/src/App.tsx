import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import Layout from "@/components/Layout";
import Dashboard from "@/pages/Dashboard";
import ShopList from "@/pages/ShopList";
import ShopForm from "@/pages/ShopForm";
import ExpertList from "@/pages/ExpertList";
import ExpertDetail from "@/pages/ExpertDetail";
import MembershipList from "@/pages/MembershipList";
import ServiceTemplateList from "@/pages/ServiceTemplateList";
import ReservationList from "@/pages/ReservationList";
import InquiryList from "@/pages/InquiryList";
import NotFound from "@/pages/not-found";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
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
        <Route path="/shops/:id/edit" component={ShopForm} />
        <Route path="/experts" component={ExpertList} />
        <Route path="/experts/:id" component={ExpertDetail} />
        <Route path="/memberships" component={MembershipList} />
        <Route path="/service-templates" component={ServiceTemplateList} />
        <Route path="/reservations" component={ReservationList} />
        <Route path="/inquiries" component={InquiryList} />
        <Route component={NotFound} />
      </Switch>
    </Layout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
