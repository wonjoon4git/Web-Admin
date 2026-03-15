import { Switch, Route, Router as WouterRouter, Redirect } from "wouter";
import { AuthProvider, useAuth } from "@/lib/auth";
import { CartProvider } from "@/lib/cart";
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
import ChatListPage from "@/pages/ChatList";
import MyPage from "@/pages/MyPage";
import MyReviewsPage from "@/pages/MyReviews";
import SplashPage from "@/pages/Splash";
import ProfileEditPage from "@/pages/ProfileEdit";
import AddressManagementPage from "@/pages/AddressManagement";
import RecentExpertsPage from "@/pages/RecentExperts";
import NoticesPage from "@/pages/Notices";
import CartPage from "@/pages/Cart";
import SearchPage from "@/pages/Search";

function AppRoutes() {
  return (
    <MobileLayout>
      <Switch>
        <Route path="/splash" component={SplashPage} />
        <Route path="/login" component={Login} />
        <Route path="/register" component={Register} />
        <Route path="/" component={Home} />
        <Route path="/category/:categoryId" component={CategoryShops} />
        <Route path="/shop/:shopId" component={ShopDetailPage} />
        <Route path="/expert/:expertId" component={ExpertDetailPage} />
        <Route path="/booking" component={BookingPage} />
        <Route path="/cart" component={CartPage} />
        <Route path="/search" component={SearchPage} />
        <Route path="/map" component={MapPage} />
        <Route path="/favorites" component={FavoritesPage} />
        <Route path="/reservations" component={ReservationsPage} />
        <Route path="/reservation/:reservationId" component={ReservationDetailPage} />
        <Route path="/review" component={ReviewWritePage} />
        <Route path="/chat/list" component={ChatListPage} />
        <Route path="/chat/:chatId" component={ChatStubPage} />
        <Route path="/my" component={MyPage} />
        <Route path="/my/profile" component={ProfileEditPage} />
        <Route path="/my/addresses" component={AddressManagementPage} />
        <Route path="/my/recent-experts" component={RecentExpertsPage} />
        <Route path="/my/notices" component={NoticesPage} />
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
      <CartProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <AppRoutes />
        </WouterRouter>
      </CartProvider>
    </AuthProvider>
  );
}

export default App;
