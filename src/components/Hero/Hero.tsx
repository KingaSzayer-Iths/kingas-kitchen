// src/components/Hero/Hero.tsx
// Välkomnande Hero-sektion för startsidan
import Button from '../Button/Button';
import styles from './Hero.module.css';

export default function Hero() {
  return (
    <section className={styles.hero} aria-labelledby="hero-title">
      <div className={`container ${styles.inner}`}>
        {/* Textinnehåll */}
        <div className={styles.content}>
          <span className={styles.badge}>Välkommen till Kingas Kitchen</span>

          <h1 id="hero-title" className={styles.title}>
            Matglädje, doftande bakverk och älskade recept
          </h1>

          <p className={styles.description}>
            Det här är min personliga receptsamling där jag samlar mina bästa recept för både vardag och
            fest. Från krämiga pastarätter och mustiga långkok till frasiga pajer och söta marängdrömmar.
          </p>

          <div className={styles.actions}>
            <Button to="/recept" variant="primary">
              Utforska recepten <span aria-hidden="true">→</span>
            </Button>
            <Button to="/kategorier" variant="secondary">
              Se kategorier
            </Button>
          </div>
        </div>

        {/* Bildkomposition */}
        <div className={styles.imageWrapper}>
          <img
            src="https://images.unsplash.com/photo-1556910103-1c02745aae4d?auto=format&fit=crop&w=1000&q=80"
            alt="Ett vackert dukat köksbord fyllt med hemlagade rätter, färska örter och nybakat bröd"
            className={styles.image}
            width="800"
            height="600"
            loading="eager"
          />
        </div>
      </div>
    </section>
  );
}
