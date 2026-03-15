import { Switch, Route, Router as WouterRouter, Redirect } from "wouter";
import { AuthProvider, useAuth } from "@/lib/auth";
import MobileLayout from "@/components/MobileLayout";
import Login from "@/pages/Login";
import Register from "@/pages/Register";
import Home from "@/pages/Home";
import CategoryShops from "@/pages/CategoryShops";
import ShopDetailPage from "@/pages/ShopDetail";
import ExpertDetailPage from "@/pages/ExpertDetail";
import BookingPage from "@/pages/Booking";
import MapPage from "@/pages/MapPage";
import FavoritesPage from "@/pages/Favorites";
import ReservationsPage from "@/pages/Reservations";
import ReservationDetailPage from "@/pages/ReservationDetail";
import ReviewWritePage from "@/pages/ReviewWrite";
import ChatStubPage from "@/pages/ChatStub";
import MyPage from "@/pages/MyPage";
import MyReviewsPage from "@/pages/MyReviews";

function AppRoutes() {
  return (
    <MobileLayout>
      <Switch>
        <Route path="/login" component={Login} />
        <Route path="/register" component={Register} />
        <Route path="/" component={Home} />
        <Route path="/category/:categoryId" component={CategoryShops} />
        <Route path="/shop/:shopId" component={ShopDetailPage} />
        <Route path="/expert/:expertId" component={ExpertDetailPage} />
        <Route path="/booking" component={BookingPage} />
        <Route path="/map" component={MapPage} />
        <Route path="/favorites" component={FavoritesPage} />
        <Route path="/reservations" component={ReservationsPage} />
        <Route path="/reservation/:reservationId" component={ReservationDetailPage} />
        <Route path="/review" component={ReviewWritePage} />
        <Route path="/chat/:chatId" component={ChatStubPage} />
        <Route path="/my" component={MyPage} />
        <Route path="/my-reviews" component={MyReviewsPage} />
        <Route>
          <Redirect to="/" />
        </Route>
      </Switch>
    </MobileLayout>
  );
}

function App() {
  return (
    <AuthProvider>
      <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
        <AppRoutes />
      </WouterRouter>
    </AuthProvider>
  );
}

export default App;
