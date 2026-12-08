// src/components/SearchBar/SearchBar.tsx
// Tillgänglig realtidssökning med ARIA combobox-mönster och tangentbordsstöd
import { useState, useEffect, useRef, useId, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useRecipes } from '../../context/RecipeContext';
import type { Recipe } from '../../types/recipe';
import styles from './SearchBar.module.css';

interface SearchBarProps {
  placeholder?: string;
  onSearchChange?: (query: string) => void;
  className?: string;
}

export default function SearchBar({
  placeholder = 'Sök recept, kategori eller ingrediens...',
  onSearchChange,
  className = '',
}: SearchBarProps) {
  const { recipes, isLoading, error } = useRecipes();
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const navigate = useNavigate();
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listboxId = useId();

  // Filtrera recept i realtid baserat på titel, kategori, underkategori eller ingrediens
  const filteredRecipes = query.trim()
    ? recipes.filter((recipe) => {
        const q = query.toLowerCase();
        const matchesTitle = recipe.title.toLowerCase().includes(q);
        const matchesCategory = recipe.category.toLowerCase().includes(q);
        const matchesSubcategory = recipe.subcategory.toLowerCase().includes(q);
        const matchesIngredient = recipe.ingredients.some((ing) =>
          ing.name.toLowerCase().includes(q)
        );
        return matchesTitle || matchesCategory || matchesSubcategory || matchesIngredient;
      })
    : [];

  const showDropdown = isOpen && query.trim().length > 0;

  // Stäng förslagslistan vid klick utanför sökkomponenten
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleInputChange = (value: string) => {
    setQuery(value);
    setIsOpen(true);
    setActiveIndex(-1);
    if (onSearchChange) {
      onSearchChange(value);
    }
  };

  const handleClear = () => {
    setQuery('');
    setIsOpen(false);
    setActiveIndex(-1);
    if (onSearchChange) {
      onSearchChange('');
    }
    inputRef.current?.focus();
  };

  const handleSelectRecipe = (recipe: Recipe) => {
    setIsOpen(false);
    navigate(`/recept/${recipe.slug}`);
  };

  // Tangentbordsnavigering: pil upp/ner, Enter och Escape
  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!showDropdown) {
      if (e.key === 'ArrowDown' && query.trim()) {
        setIsOpen(true);
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev < filteredRecipes.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev > 0 ? prev - 1 : filteredRecipes.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (activeIndex >= 0 && activeIndex < filteredRecipes.length) {
        handleSelectRecipe(filteredRecipes[activeIndex]);
      } else if (filteredRecipes.length > 0) {
        handleSelectRecipe(filteredRecipes[0]);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setIsOpen(false);
      setActiveIndex(-1);
    }
  };

  return (
    <div ref={containerRef} className={`${styles.searchContainer} ${className}`}>
      <div className={styles.inputWrapper}>
        <span className={styles.searchIcon} aria-hidden="true">
          🔍
        </span>

        <input
          ref={inputRef}
          type="search"
          role="combobox"
          aria-expanded={showDropdown}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-activedescendant={
            activeIndex >= 0 ? `search-option-${filteredRecipes[activeIndex]?.id}` : undefined
          }
          className={styles.input}
          placeholder={placeholder}
          value={query}
          onChange={(e) => handleInputChange(e.target.value)}
          onFocus={() => query.trim() && setIsOpen(true)}
          onKeyDown={handleKeyDown}
        />

        {query && (
          <button
            type="button"
            className={styles.clearButton}
            onClick={handleClear}
            aria-label="Rensa sökfält"
            title="Rensa sökning"
          >
            ✕
          </button>
        )}
      </div>

      {/* Förslagslista */}
      {showDropdown && (
        <ul id={listboxId} role="listbox" className={styles.dropdown} aria-label="Sökförslag">
          {filteredRecipes.length > 0 ? (
            filteredRecipes.map((recipe, index) => {
              const isSelected = index === activeIndex;
              return (
                <li
                  key={recipe.id}
                  id={`search-option-${recipe.id}`}
                  role="option"
                  aria-selected={isSelected}
                  className={`${styles.option} ${isSelected ? styles.optionActive : ''}`}
                  onClick={() => handleSelectRecipe(recipe)}
                  onMouseEnter={() => setActiveIndex(index)}
                >
                  <img
                    src={recipe.imageUrl}
                    alt=""
                    className={styles.thumbnail}
                    loading="lazy"
                    width="44"
                    height="44"
                  />
                  <div className={styles.optionDetails}>
                    <span className={styles.optionTitle}>{recipe.title}</span>
                    <span className={styles.optionMeta}>
                      <span className={styles.badge}>{recipe.category}</span>
                      <span>⏱ {recipe.totalTimeMinutes} min</span>
                    </span>
                  </div>
                </li>
              );
            })
          ) : isLoading ? (
            <li role="status" className={styles.noMatches}>
              Hämtar recept...
            </li>
          ) : error && recipes.length === 0 ? (
            <li role="alert" className={styles.noMatches}>
              Kunde inte hämta recept för sökning just nu.
            </li>
          ) : (
            <li role="status" className={styles.noMatches}>
              Inga recept matchade "<strong>{query}</strong>".
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
