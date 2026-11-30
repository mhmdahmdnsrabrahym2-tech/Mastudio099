/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { AuthProvider } from './contexts/AuthContext';
import { CartProvider } from './contexts/CartContext';
import { LanguageProvider } from './contexts/LanguageContext';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AssistantDashboardPage } from './pages/AssistantDashboardPage';
import { CartPage } from './pages/CartPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { CustomerDashboardPage } from './pages/CustomerDashboardPage';
import { DownloadCenterPage } from './pages/DownloadCenterPage';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { ProductDetailsPage } from './pages/ProductDetailsPage';
import { PurchasesPage } from './pages/PurchasesPage';
import { RegisterPage } from './pages/RegisterPage';
import { ShopPage } from './pages/ShopPage';
import {
  AboutPage,
  ContactPage,
  PrivacyPolicyPage,
  TermsPage,
} from './pages/StaticInfoPages';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
    const titles: Record<string, string> = {
      '/': 'MA BUILDING — Premium Egyptian Architectural 3D Assets',
      '/shop': 'Marketplace | MA BUILDING',
      '/cart': 'Shopping Cart | MA BUILDING',
      '/checkout': 'Checkout | MA BUILDING',
      '/login': 'Unified Secure Login | MA BUILDING',
      '/register': 'Customer Registration | MA BUILDING',
      '/account': 'My Account | MA BUILDING',
      '/dashboard': 'My Account | MA BUILDING',
      '/purchases': 'My Purchases | MA BUILDING',
      '/downloads': 'Download Center | MA BUILDING',
      '/about': 'About MA STUDIO | MA BUILDING',
      '/contact': 'Contact Us | MA BUILDING',
      '/privacy': 'Privacy Policy | MA BUILDING',
      '/terms': 'Terms & Conditions | MA BUILDING',
      '/admin/dashboard': 'Super Admin Dashboard | MA BUILDING',
      '/assistant/dashboard': 'Assistant Admin Dashboard | MA BUILDING',
    };
    document.title =
      titles[pathname] ||
      (pathname.startsWith('/category/')
        ? `${pathname.replace('/category/', '').toUpperCase()} | MA BUILDING`
        : 'MA BUILDING — MA STUDIO');
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <ErrorBoundary>
      <LanguageProvider>
        <AuthProvider>
          <CartProvider>
            <BrowserRouter>
              <ScrollToTop />
              <div className="min-h-screen flex flex-col bg-[#080808] text-[#F5F2EB]">
                <Navbar />
                <main className="flex-1">
                  <Routes>
                    <Route path="/" element={<HomePage />} />
                    <Route path="/shop" element={<ShopPage />} />
                    <Route path="/category/:slug" element={<ShopPage />} />
                    <Route path="/product/:id" element={<ProductDetailsPage />} />
                    <Route path="/cart" element={<CartPage />} />
                    <Route path="/checkout" element={<CheckoutPage />} />
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/register" element={<RegisterPage />} />
                    <Route path="/account" element={<CustomerDashboardPage />} />
                    <Route path="/dashboard" element={<Navigate to="/account" replace />} />
                    <Route path="/purchases" element={<PurchasesPage />} />
                    <Route path="/downloads" element={<DownloadCenterPage />} />
                    <Route path="/about" element={<AboutPage />} />
                    <Route path="/contact" element={<ContactPage />} />
                    <Route path="/privacy" element={<PrivacyPolicyPage />} />
                    <Route path="/terms" element={<TermsPage />} />
                    <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
                    <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
                    <Route path="/assistant/dashboard" element={<AssistantDashboardPage />} />
                    <Route path="*" element={<HomePage />} />
                  </Routes>
                </main>
                <Footer />
              </div>
            </BrowserRouter>
          </CartProvider>
        </AuthProvider>
      </LanguageProvider>
    </ErrorBoundary>
  );
}
