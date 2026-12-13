// src/components/Header/Header.tsx
// Huvudnavigation med integrerat sökfält, favoritbadge och hamburgermeny
import { useState, useEffect } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useRecipeInteractions } from '../../context/RecipeInteractionContext';
import SearchBar from '../SearchBar/SearchBar';
import styles from './Header.module.css';

export default function Header() {
  const [isOpen, setIsOpen] = useState(false);
  // Hanterar utloggning och eventuella fel
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState('');
  const location = useLocation();
  const navigate = useNavigate();
  const { favoriteRecipes } = useRecipeInteractions();

  // Hämtar administratörens inloggningsstatus
  const { isAdmin, isLoading, signOut } = useAuth();

  // Stäng mobilmenyn automatiskt vid sidbyte
  useEffect(() => {
    setIsOpen(false);
  }, [location.pathname]);

  // Stäng mobilmenyn vid Escape-tryck
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  const toggleMenu = () => setIsOpen((prev) => !prev);
  const closeMenu = () => setIsOpen(false);

  // Loggar ut administratören och återgår till startsidan
  const handleSignOut = async () => {
    if (isSigningOut) return;

    setIsSigningOut(true);
    setSignOutError('');

    try {
      await signOut();
      closeMenu();
      navigate('/', { replace: true });
    } catch {
      setSignOutError('Utloggningen misslyckades. Försök igen.');
    } finally {
      setIsSigningOut(false);
    }
  };

  const getNavLinkClass = ({ isActive }: { isActive: boolean }) =>
    `${styles.navLink} ${isActive ? styles.navLinkActive : ''}`;

  return (
    <header
      className={`${styles.header} ${!isLoading && isAdmin ? styles.headerAdmin : ''}`}
    >
      <div className={`container ${styles.inner}`}>
        {/* Logotyp */}
        <NavLink to="/" className={styles.logo} onClick={closeMenu} aria-label="Kingas Kitchen – Hem">
          <span className={styles.logoIcon} aria-hidden="true">
            👩‍🍳
          </span>
          <span className={styles.logoText}>
            <span className={styles.logoTitle}>Kingas Kitchen</span>
            <span className={styles.logoSubtitle}>Digital receptbok</span>
          </span>
        </NavLink>

        {/* Direkt sökfält på desktop */}
        <div className={styles.headerSearch}>
          <SearchBar placeholder="Sök recept eller ingrediens..." />
        </div>

        {/* Hamburgarknapp för mobil */}
        <button
          type="button"
          className={`${styles.hamburger} ${isOpen ? styles.hamburgerOpen : ''}`}
          onClick={toggleMenu}
          aria-expanded={isOpen}
          aria-controls="primary-navigation"
          aria-label={isOpen ? 'Stäng meny' : 'Öppna meny'}
        >
          <span className={styles.hamburgerLine} aria-hidden="true"></span>
          <span className={styles.hamburgerLine} aria-hidden="true"></span>
          <span className={styles.hamburgerLine} aria-hidden="true"></span>
        </button>

        {/* Navigationsmeny */}
        <nav
          id="primary-navigation"
          className={`${styles.nav} ${isOpen ? styles.navOpen : ''}`}
          aria-label="Huvudmeny"
        >
          {/* Sökfält inuti mobilmenyn för mobila besökare */}
          <div className={styles.mobileSearch}>
            <SearchBar placeholder="Sök recept..." />
          </div>

          <ul className={styles.navList}>
            <li>
              <NavLink to="/" end className={getNavLinkClass} onClick={closeMenu}>
                Hem
              </NavLink>
            </li>
            <li>
              <NavLink to="/recept" className={getNavLinkClass} onClick={closeMenu}>
                Alla recept
              </NavLink>
            </li>
            <li>
              <NavLink to="/kategorier" className={getNavLinkClass} onClick={closeMenu}>
                Kategorier
              </NavLink>
            </li>
            <li>
              <NavLink to="/tillfallen" className={getNavLinkClass} onClick={closeMenu}>
                Tillfällen
              </NavLink>
            </li>
            <li>
              <NavLink to="/favoriter" className={getNavLinkClass} onClick={closeMenu}>
                <span aria-hidden="true">♥</span> Favoriter
                {favoriteRecipes.length > 0 && (
                  <span
                    className={styles.favoritesBadge}
                    aria-label={`${favoriteRecipes.length} sparade favoriter`}
                  >
                    {favoriteRecipes.length}
                  </span>
                )}
              </NavLink>
            </li>
            {/* Visar adminlänken endast för inloggad administratör */}
            {!isLoading && isAdmin && (
              <li>
                <NavLink
                  to="/admin"
                  className={({ isActive }) =>
                    `${styles.navLink} ${styles.adminLink} ${isActive ? styles.navLinkActive : ''}`
                  }
                  onClick={closeMenu}
                >
                  <span aria-hidden="true">⚙︎</span> Admin
                </NavLink>
              </li>
            )}
            {/* Visar utloggningsknappen endast för administratören */}
            {!isLoading && isAdmin && (
              <li>
                <button
                  type="button"
                  className={styles.logoutButton}
                  onClick={handleSignOut}
                  disabled={isSigningOut}
                >
                  <span aria-hidden="true">↪</span>
                  {isSigningOut ? 'Loggar ut...' : 'Logga ut'}
                </button>
              </li>
            )}
          </ul>
          {/* Visar felmeddelande om utloggningen misslyckas */}
          {signOutError && (
            <p className={styles.logoutError} role="alert">
              {signOutError}
            </p>
          )}
        </nav>
      </div>
    </header>
  );
}
