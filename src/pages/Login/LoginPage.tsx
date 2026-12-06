
// src/pages/Login/LoginPage.tsx
import { useState } from 'react';
import type { FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import styles from './LoginPage.module.css';

export default function LoginPage() {
    const { signIn, isAdmin, isLoading } = useAuth();

    // Formulärets tillstånd
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState('');

    // Hanterar administratörens inloggning
    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        if (isSubmitting) return;

        setError('');
        setIsSubmitting(true);

        try {
            await signIn(email.trim(), password);
        } catch {
            setError(
                'Inloggningen misslyckades. Kontrollera dina inloggningsuppgifter och försök igen.'
            );
        } finally {
            setIsSubmitting(false);
        }
    }

    // Väntar tills användarens session har kontrollerats
    if (isLoading) {
        return (
            <div className={styles.loginPage}>
                <p className={styles.loading} role="status">
                    Kontrollerar inloggning...
                </p>
            </div>
        );
    }

    // Navigerar en redan inloggad administratör till adminpanelen
    if (isAdmin) {
        return <Navigate to="/admin" replace />;
    }

    return (
        <section
            className={styles.loginPage}
            aria-labelledby="login-heading"
        >
            <div className={styles.loginCard}>

                {/* Varumärke och dekorativ logotyp */}
                <div className={styles.brand}>
                    <img
                        src="/images/login/chef-heart.svg"
                        alt=""
                        className={styles.brandLogo}
                        width={160}
                        height={110}
                    />

                    <p className={styles.brandName}>
                        Kinga's Kitchen
                    </p>

                    <img
                        src="/images/login/herb-divider.svg"
                        alt=""
                        className={styles.herbDivider}
                        width={220}
                        height={44}
                    />
                </div>

                {/* Sidans rubrik och introduktion */}
                <div className={styles.intro}>
                    <h1 id="login-heading">
                        Administratörs&shy;inloggning
                    </h1>

                    <p>Logga in för att hantera recepten.</p>
                </div>

                {/* Inloggningsformulär */}
                <form
                    className={styles.loginForm}
                    onSubmit={handleSubmit}
                    aria-busy={isSubmitting}
                >
                    <div className={styles.formGroup}>
                        <label htmlFor="login-email">
                            E-postadress
                        </label>

                        <div className={styles.inputWrapper}>
                            <svg
                                className={styles.inputIcon}
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth={1.8}
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                            >
                                <rect x="3" y="5" width="18" height="14" rx="2" />
                                <path d="m3 7 9 6 9-6" />
                            </svg>

                            <input
                                id="login-email"
                                name="email"
                                type="email"
                                autoComplete="username"
                                autoCapitalize="none"
                                spellCheck={false}
                                placeholder="din@epost.se"
                                value={email}
                                onChange={(event) => setEmail(event.target.value)}
                                required
                                disabled={isSubmitting}
                            />
                        </div>
                    </div>

                    <div className={styles.formGroup}>
                        <label htmlFor="login-password">
                            Lösenord
                        </label>

                        <div className={styles.inputWrapper}>
                            <svg
                                className={styles.inputIcon}
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth={1.8}
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                            >
                                <rect x="5" y="10" width="14" height="11" rx="2" />
                                <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                            </svg>

                            <input
                                id="login-password"
                                name="password"
                                type={showPassword ? 'text' : 'password'}
                                autoComplete="current-password"
                                placeholder="Ditt lösenord"
                                value={password}
                                onChange={(event) => setPassword(event.target.value)}
                                required
                                disabled={isSubmitting}
                            />

                            {/* Visar eller döljer lösenordet */}
                            <button
                                type="button"
                                className={styles.passwordToggle}
                                onClick={() => setShowPassword((previous) => !previous)}
                                aria-label={
                                    showPassword ? 'Dölj lösenord' : 'Visa lösenord'
                                }
                                disabled={isSubmitting}
                            >
                                <svg
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth={1.8}
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    aria-hidden="true"
                                >
                                    <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z" />
                                    <circle cx="12" cy="12" r="3" />

                                    {showPassword && (
                                        <path d="m3 3 18 18" />
                                    )}
                                </svg>
                            </button>
                        </div>
                    </div>

                    {/* Felmeddelande vid misslyckad inloggning */}
                    {error && (
                        <p className={styles.errorMessage} role="alert">
                            {error}
                        </p>
                    )}

                    <button
                        type="submit"
                        className={styles.loginButton}
                        disabled={isSubmitting}
                    >
                        <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth={1.8}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                        >
                            <path d="M14 4h5a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-5" />
                            <path d="M3 12h13m-5-5 5 5-5 5" />
                        </svg>

                        {isSubmitting ? 'Loggar in...' : 'Logga in'}
                    </button>
                </form>

                {/* Information om administratörsbehörighet */}
                <div className={styles.securityInfo}>
                    <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={1.8}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                    >
                        <path d="M12 2 3 6v6c0 5 4 8 9 10 5-2 9-5 9-10V6l-9-4Z" />
                        <path d="m8 12 3 3 5-6" />
                    </svg>

                    <p>
                        Endast administratör har åtkomst till denna del.
                    </p>
                </div>

                {/* Dekorativ avslutning med bestick och hjärta */}
                <div className={styles.cardDecoration} aria-hidden="true">
                    <img
                        src="/images/login/cutlery-heart.svg"
                        alt=""
                        width={160}
                        height={120}
                    />
                </div>

            </div>
        </section>
    );
}
