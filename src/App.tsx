
// src/App.tsx
// Huvudkomponent med routing och globala Providers
import { useState } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { RecipeProvider } from './context/RecipeContext';
import { RecipeInteractionProvider } from './context/RecipeInteractionContext';
import Header from './components/Header/Header';
import Footer from './components/Footer/Footer';
import PageScroll from './components/PageScroll/PageScroll';
import ProtectedRoute from './components/ProtectedRoute/ProtectedRoute';

// Sidvyer
import HomePage from './pages/Home/HomePage';
import RecipesPage from './pages/Recipes/RecipesPage';
import RecipeDetailsPage from './pages/RecipeDetails/RecipeDetailsPage';
import CategoriesPage from './pages/Categories/CategoriesPage';
import OccasionsPage from './pages/Occasions/OccasionsPage';
import FavoritesPage from './pages/Favorites/FavoritesPage';
import AdminPage from './pages/Admin/AdminPage';
import LoginPage from './pages/Login/LoginPage';
import NotFoundPage from './pages/NotFound/NotFoundPage';

// Hanterar sidornas gemensamma layout
function AppLayout() {
  const { pathname } = useLocation();
  const [headerSearchKey, setHeaderSearchKey] = useState(0);

  // Inloggningssidan använder en separat helskärmslayout
  const isLoginPage = /^\/login\/?$/i.test(pathname);

  return (
    <>
      <PageScroll />
      {/* Tillgänglighetslänk för skärmläsare och tangentbordsnavigering */}
      <a href="#main-content" className="skip-link">
        Hoppa till huvudinnehåll
      </a>

      {/* Visar sidheadern på alla sidor utom inloggningssidan */}
      {!isLoginPage && <Header searchResetKey={headerSearchKey} />}

      {/* Huvudinnehåll */}
      <main id="main-content" tabIndex={-1} style={{ outline: 'none' }}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route
            path="/recept"
            element={<RecipesPage onResetSearch={() => setHeaderSearchKey((key) => key + 1)} />}
          />
          <Route path="/recept/:slug" element={<RecipeDetailsPage />} />
          <Route path="/kategorier" element={<CategoriesPage />} />
          <Route path="/tillfallen" element={<OccasionsPage />} />
          <Route path="/favoriter" element={<FavoritesPage />} />
          <Route path="/login" element={<LoginPage />} />
          {/* Skyddad route för administratören */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute>
                <AdminPage />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>

      {/* Visar sidfoten på alla sidor utom inloggningssidan */}
      {!isLoginPage && <Footer />}
    </>
  );
}

// Tillhandahåller globala Providers och routing
export default function App() {
  return (
    <AuthProvider>
      <RecipeProvider>
        <RecipeInteractionProvider>
          <BrowserRouter>
            <AppLayout />
          </BrowserRouter>
        </RecipeInteractionProvider>
      </RecipeProvider>
    </AuthProvider>
  );
}
