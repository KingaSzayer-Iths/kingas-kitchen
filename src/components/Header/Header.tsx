// src/components/Header/Header.tsx
// Huvudnavigation med integrerat sökfält, favoritbadge och hamburgermeny
import { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useRecipeInteractions } from '../../context/RecipeInteractionContext';
import SearchBar from '../SearchBar/SearchBar';
import styles from './Header.module.css';

export default function Header({ searchResetKey }: { searchResetKey: number }) {
  const [isOpen, setIsOpen] = useState(false);
  // Hanterar utloggning och eventuella fel
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState('');
  const location = useLocation();
  const navigate = useNavigate();
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const { favoriteRecipes } = useRecipeInteractions();

  // Hämtar administratörens inloggningsstatus
  const { isAdmin, isLoading, signOut } = useAuth();

  // Stäng mobilmenyn automatiskt vid sidbyte
  useEffect(() => {
    setIsOpen(false);
  }, [location.pathname]);

  useLayoutEffect(() => {
    const nav = navRef.current;
    const viewport = window.visualViewport;
    if (!isOpen || !nav || !viewport) return;

    // Det synliga utrymmet kan krympa när skärmtangentbordet öppnas.
    const updateMenuHeight = () => {
      nav.style.setProperty('--menu-viewport-end', `${viewport.offsetTop + viewport.height}px`);
    };
    updateMenuHeight();
    viewport.addEventListener('resize', updateMenuHeight);
    viewport.addEventListener('scroll', updateMenuHeight);
    return () => {
      viewport.removeEventListener('resize', updateMenuHeight);
      viewport.removeEventListener('scroll', updateMenuHeight);
      nav.style.removeProperty('--menu-viewport-end');
    };
  }, [isOpen]);

  // Stäng mobilmenyn vid Escape-tryck
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented && !event.isComposing && event.keyCode !== 229 && isOpen) {
        event.preventDefault();
        setIsOpen(false);
        menuButtonRef.current?.focus();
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
      id="site-header"
      className={`${styles.header} ${!isLoading && isAdmin ? styles.headerAdmin : ''}`}
      onBlur={(event) => {
        // En öppen mobilmeny får inte täcka den kontroll som tar emot fokus.
        if (isOpen && !event.currentTarget.contains(event.relatedTarget)) closeMenu();
      }}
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
          <SearchBar key={searchResetKey} label="Sök recept i sidhuvudet" placeholder="Sök recept eller ingrediens..." />
        </div>

        {/* Hamburgarknapp för mobil */}
        <button
          ref={menuButtonRef}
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
          ref={navRef}
          id="primary-navigation"
          className={`${styles.nav} ${isOpen ? styles.navOpen : ''}`}
          aria-label="Huvudmeny"
        >
          {/* Sökfält inuti mobilmenyn för mobila besökare */}
          <div className={styles.mobileSearch}>
            <SearchBar key={searchResetKey} label="Sök recept i mobilmenyn" placeholder="Sök recept..." onNavigate={closeMenu} popupInFlow />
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
