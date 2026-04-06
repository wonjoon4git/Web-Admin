import { Switch, Route, Router as WouterRouter, useLocation } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TooltipProvider } from "@/components/ui/tooltip";
import { HelmetProvider } from "react-helmet-async";
import { useEffect } from "react";
import LandingPage from "@/pages/LandingPage";
import TermsPage from "@/pages/TermsPage";
import PrivacyPage from "@/pages/PrivacyPage";
import AdPolicyPage from "@/pages/AdPolicyPage";
import FinancePage from "@/pages/FinancePage";
import DataPolicyPage from "@/pages/DataPolicyPage";
import LocationTermsPage from "@/pages/LocationTermsPage";
import NotFound from "@/pages/not-found";

const queryClient = new QueryClient();

function PageViewTracker() {
  const [location] = useLocation();

  useEffect(() => {
    if (typeof window.gtag !== "function") return;
    window.gtag("event", "page_view", {
      page_path: location,
      page_location: window.location.href,
    });
  }, [location]);

  return null;
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={LandingPage} />
      <Route path="/terms" component={TermsPage} />
      <Route path="/privacy" component={PrivacyPage} />
      <Route path="/ad-policy" component={AdPolicyPage} />
      <Route path="/finance-terms" component={FinancePage} />
      <Route path="/data-policy" component={DataPolicyPage} />
      <Route path="/location-terms" component={LocationTermsPage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <HelmetProvider>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <PageViewTracker />
            <Router />
          </WouterRouter>
        </TooltipProvider>
      </QueryClientProvider>
    </HelmetProvider>
  );
}

export default App;
