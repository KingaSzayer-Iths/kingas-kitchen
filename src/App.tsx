// src/App.tsx
// Huvudkomponent med routing, RecipeProvider och RecipeInteractionProvider
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { RecipeProvider } from './context/RecipeContext';
import { RecipeInteractionProvider } from './context/RecipeInteractionContext';
import Header from './components/Header/Header';
import Footer from './components/Footer/Footer';

// Sidvyer
import HomePage from './pages/Home/HomePage';
import RecipesPage from './pages/Recipes/RecipesPage';
import RecipeDetailsPage from './pages/RecipeDetails/RecipeDetailsPage';
import CategoriesPage from './pages/Categories/CategoriesPage';
import OccasionsPage from './pages/Occasions/OccasionsPage';
import FavoritesPage from './pages/Favorites/FavoritesPage';
import AdminPage from './pages/Admin/AdminPage';
import NotFoundPage from './pages/NotFound/NotFoundPage';

export default function App() {
  return (
    <RecipeProvider>
      <RecipeInteractionProvider>
        <BrowserRouter>
          {/* Tillgänglighetslänk för skärmläsare och tangentbordsnavigering */}
          <a href="#main-content" className="skip-link">
            Hoppa till huvudinnehåll
          </a>

          {/* Global sidheader med navigation */}
          <Header />

          {/* Huvudinnehåll */}
          <main id="main-content" tabIndex={-1} style={{ outline: 'none' }}>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/recept" element={<RecipesPage />} />
              <Route path="/recept/:slug" element={<RecipeDetailsPage />} />
              <Route path="/kategorier" element={<CategoriesPage />} />
              <Route path="/tillfallen" element={<OccasionsPage />} />
              <Route path="/favoriter" element={<FavoritesPage />} />
              <Route path="/admin" element={<AdminPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </main>

          {/* Global sidfot */}
          <Footer />
        </BrowserRouter>
      </RecipeInteractionProvider>
    </RecipeProvider>
  );
}
