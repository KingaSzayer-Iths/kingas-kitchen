// src/components/Footer/Footer.tsx
// Semantisk sidfot med dynamiskt copyright-år och navigationslänkar
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import styles from './Footer.module.css';

export default function Footer() {
  const currentYear = new Date().getFullYear();

  // Hämtar administratörens inloggningsstatus
  const { isAdmin, isLoading } = useAuth();

  return (
    <footer className={styles.footer}>
      <div className="container">
        <div className={styles.grid}>
          {/* Varumärke och beskrivning */}
          <div className={styles.brand}>
            <h2 className={styles.title}>Kingas Kitchen</h2>
            <p className={styles.description}>
              En personlig digital receptbok fylld med kärlek till matlagning, bakning och gemenskap.
              Här sparas och delas favoritrecept för alla stunder och säsonger.
            </p>
          </div>

          {/* Snabblänkar */}
          <div>
            <h3 className={styles.sectionTitle}>Utforska</h3>
            <ul className={styles.linksList}>
              <li>
                <Link to="/" className={styles.link}>
                  Hem
                </Link>
              </li>
              <li>
                <Link to="/recept" className={styles.link}>
                  Alla recept
                </Link>
              </li>
              <li>
                <Link to="/kategorier" className={styles.link}>
                  Kategorier
                </Link>
              </li>
              <li>
                <Link to="/tillfallen" className={styles.link}>
                  Tillfällen
                </Link>
              </li>
              <li>
                <Link to="/favoriter" className={styles.link}>
                  Favoriter
                </Link>
              </li>
            </ul>
          </div>

          {/* Administration & Info */}
          <div>
            <h3 className={styles.sectionTitle}>Information</h3>
            <ul className={styles.linksList}>
              {/* Anpassar administrationslänken efter inloggningsstatus */}
              {!isLoading && (
                <li>
                  <Link
                    to={isAdmin ? '/admin' : '/login'}
                    className={styles.link}
                  >
                    {isAdmin ? 'Receptadministration' : 'Administratörsinloggning'}
                  </Link>
                </li>
              )}
              <li>
                <a
                  href="mailto:kingaszayer@gmail.com"
                  className={styles.link}
                  aria-label="Skicka e-post till Kinga Szayer"
                >
                  Kontakta Kinga
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottenrad med dynamiskt år */}
        <div className={styles.bottom}>
          <p>© {currentYear} Kingas Kitchen. Skapad av Kinga Szayer.</p>
          <p>Byggd med React, TypeScript och tillgänglighet i fokus.</p>
        </div>
      </div>
    </footer>
  );
}
