import { createBrowserRouter } from "react-router";
import { AppShell } from "./AppShell";
import { SignupPage } from "./pages/SignupPage";
import { LoginPage } from "./pages/LoginPage";
import { VerifyOTPPage } from "./pages/VerifyOTPPage";
import { ForgotPasswordPage } from "./pages/ForgotPasswordPage";
import { ResetPasswordPage } from "./pages/ResetPasswordPage";
import { HomePage } from "./pages/HomePage";
import { DailyCapturesPage } from "./pages/DailyCapturesPage";
import { PhotoQualityCheckPage } from "./pages/PhotoQualityCheckPage";
import { AnalysisPage } from "./pages/AnalysisPage";
import { SurveyPage } from "./pages/SurveyPage";
import { ChatPage } from "./pages/ChatPage";
import { SettingsPage } from "./pages/SettingsPage";
import { ProfileSettingsPage } from "./pages/settings/ProfileSettingsPage";
import { PasswordSettingsPage } from "./pages/settings/PasswordSettingsPage";
import { PrivacySettingsPage } from "./pages/settings/PrivacySettingsPage";
import { NotificationSettingsPage } from "./pages/settings/NotificationSettingsPage";
import { EmailPreferencesPage } from "./pages/settings/EmailPreferencesPage";
import { DeleteAccountPage } from "./pages/settings/DeleteAccountPage";
import { TosPage } from "./pages/settings/TosPage";
import { PrivacyPolicyPage } from "./pages/settings/PrivacyPolicyPage";
import { SubscriptionPage } from "./pages/SubscriptionPage";
import { WelcomePage } from "./pages/WelcomePage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { RoutinePage } from "./pages/RoutinePage";
import { ProductAnalysisPage } from "./pages/products/ProductAnalysisPage";
import { ProductLibraryPage } from "./pages/products/ProductLibraryPage";
import { ProductScanPage } from "./pages/products/ProductScanPage";
import { ProductDetailPage } from "./pages/products/ProductDetailPage";
import { IngredientDetailPage } from "./pages/products/IngredientDetailPage";
import { ConflictsPage } from "./pages/products/ConflictsPage";
import { FeatureComingSoonPage } from "./pages/FeatureComingSoonPage";
import { HistoryPage } from "./pages/HistoryPage";

export const router = createBrowserRouter([
  {
    path: "/",
    Component: AppShell,
    children: [
      { index: true, Component: WelcomePage },
      { path: "login", Component: LoginPage },
      { path: "signup", Component: SignupPage },
      { path: "verify-otp", Component: VerifyOTPPage },
      { path: "forgot-password", Component: ForgotPasswordPage },
      { path: "reset-password", Component: ResetPasswordPage },
      { path: "home", Component: HomePage },
      { path: "routine", Component: RoutinePage },
      { path: "capture", Component: DailyCapturesPage },
      { path: "photo-quality-check", Component: PhotoQualityCheckPage },
      { path: "history", Component: HistoryPage },
      { path: "analysis", Component: FeatureComingSoonPage },
      { path: "comparison", Component: FeatureComingSoonPage },
      { path: "comparison/advanced", Component: FeatureComingSoonPage },
      { path: "survey", Component: SurveyPage },
      { path: "chat", Component: ChatPage },
      { path: "settings", Component: SettingsPage },
      { path: "settings/profile", Component: ProfileSettingsPage },
      { path: "settings/password", Component: PasswordSettingsPage },
      { path: "settings/privacy", Component: PrivacySettingsPage },
      { path: "settings/notifications", Component: NotificationSettingsPage },
      { path: "settings/email", Component: EmailPreferencesPage },
      { path: "settings/delete-account", Component: DeleteAccountPage },
      { path: "settings/tos", Component: TosPage },
      { path: "settings/privacy-policy", Component: PrivacyPolicyPage },
      { path: "subscription", Component: SubscriptionPage },
      { path: "experts", Component: NotFoundPage },
      // Products feature — entry hub
      { path: "product-analysis", Component: ProductAnalysisPage },
      // Products sub-routes (specific before wildcard :id)
      { path: "products/scan", Component: ProductScanPage },
      { path: "products/conflicts", Component: ConflictsPage },
      { path: "products/library", Component: ProductLibraryPage },
      { path: "products/ingredients/:id", Component: IngredientDetailPage },
      { path: "products/:id/ingredients", Component: ProductDetailPage },
      { path: "products/:id", Component: ProductDetailPage },
      { path: "*", Component: NotFoundPage },
    ],
  },
]);
