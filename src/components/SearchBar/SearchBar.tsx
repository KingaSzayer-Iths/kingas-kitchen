import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useRecipes } from '../../context/RecipeContext';
import type { Recipe } from '../../types/recipe';
import { searchRecipes } from '../../utils/recipeSearch';
import { buildRecipeCatalogHref } from '../../utils/recipeSearchParams';
import { createRecipeReturnState } from '../../utils/recipeReturnNavigation';
import { getRecipeFetchStatus } from '../../utils/recipeFetchStatus';
import { sortCatalogRecipes } from '../../utils/sorting';
import { getNextOptionIndex, getOptionScrollTop, getSearchMessage } from './searchPopup';
import styles from './SearchBar.module.css';

type SearchBarProps = {
  label: string;
  placeholder?: string;
  onNavigate?: () => void;
  popupInFlow?: boolean;
} & (
  | {
    query: string;
    suggestions: readonly Recipe[];
    onSearchChange: (query: string) => void;
    onShowResults: () => void;
    onSearchEnd: () => void;
  }
  | {
    query?: never;
    suggestions?: never;
    onSearchChange?: never;
    onShowResults?: never;
    onSearchEnd?: never;
  }
);

export default function SearchBar({
  label,
  placeholder = 'Sök recept, kategori eller ingrediens...',
  query: controlledQuery,
  suggestions,
  onSearchChange,
  onShowResults,
  onSearchEnd,
  onNavigate,
  popupInFlow = false,
}: SearchBarProps) {
  const recipeContext = useRecipes();
  const { recipes } = recipeContext;
  const fetchStatus = getRecipeFetchStatus(recipeContext);
  const [localQuery, setLocalQuery] = useState('');
  const [openQuery, setOpenQuery] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string>();
  const navigate = useNavigate();
  const location = useLocation();
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const activeOptionRef = useRef<HTMLLIElement>(null);
  const composing = useRef(false);
  const listboxId = `${useId()}-suggestions`;
  const query = controlledQuery ?? localQuery;
  const hasQuery = Boolean(query.trim());
  const showPopup = openQuery === query && hasQuery;
  const options = useMemo(
    () => suggestions ?? (hasQuery ? sortCatalogRecipes(searchRecipes(recipes, query)) : []),
    [suggestions, recipes, query, hasQuery],
  );
  const showListbox = showPopup && options.length > 0;
  const activeIndex = showListbox ? options.findIndex((recipe) => recipe.id === activeId) : -1;
  const activeOption = options[activeIndex];
  const statusMessage = showPopup && !showListbox ? getSearchMessage(fetchStatus) : '';
  const optionId = (id: string) => `${listboxId}-${encodeURIComponent(id)}`;

  const closePopup = useCallback(() => {
    setOpenQuery(null);
    setActiveId(undefined);
  }, [setOpenQuery, setActiveId]);

  // Glöm en gammal markering även om samma recept tillkommer igen senare.
  if (openQuery !== null && openQuery !== query) closePopup();
  else if (activeId !== undefined && !activeOption) setActiveId(undefined);

  useEffect(() => {
    if (!showPopup) return;
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (event.target instanceof Node && !formRef.current?.contains(event.target)) closePopup();
    };
    document.addEventListener('pointerdown', closeOnOutsideClick);
    return () => document.removeEventListener('pointerdown', closeOnOutsideClick);
  }, [showPopup, closePopup]);

  useLayoutEffect(() => {
    const form = formRef.current;
    const popup = popupRef.current;
    if (!showPopup || !form || !popup) return;

    const viewport = window.visualViewport;
    const header = document.querySelector<HTMLElement>('#site-header');
    const inHeader = header?.contains(form);

    const fitPopup = () => {
      if (!form.getClientRects().length) {
        closePopup();
        return;
      }
      if (popupInFlow) return;

      const rect = form.getBoundingClientRect();
      const top = viewport?.offsetTop ?? 0;
      const height = viewport?.height ?? document.documentElement.clientHeight;
      const clearTop = inHeader ? top : Math.max(top, header?.getBoundingClientRect().bottom ?? top);
      const above = rect.top - clearTop;
      const below = top + height - rect.bottom;
      const listHeight = popup.firstElementChild?.scrollHeight ?? 0;
      const contentHeight = Math.min(listHeight, height * 0.4) + (popup.lastElementChild?.clientHeight ?? 0);
      const placeAbove = below < contentHeight + rect.height / 2 && above > below;

      popup.dataset.placement = placeAbove ? 'above' : 'below';
      popup.style.setProperty('--search-popup-space', `${Math.max(0, placeAbove ? above : below)}px`);
    };

    fitPopup();
    const observer = new ResizeObserver(fitPopup);
    observer.observe(form);
    window.addEventListener('resize', fitPopup);
    window.addEventListener('scroll', fitPopup, { passive: true });
    viewport?.addEventListener('resize', fitPopup);
    viewport?.addEventListener('scroll', fitPopup);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', fitPopup);
      window.removeEventListener('scroll', fitPopup);
      viewport?.removeEventListener('resize', fitPopup);
      viewport?.removeEventListener('scroll', fitPopup);
    };
  }, [showPopup, options, statusMessage, closePopup, popupInFlow]);

  useLayoutEffect(() => {
    const list = listRef.current;
    const option = activeOptionRef.current;
    if (!list || !option) return;
    // Flytta bara listans rullning, även när sökfältet ligger nära skärmkanten.
    list.scrollTop = getOptionScrollTop(list.scrollTop, list.clientHeight, option.offsetTop, option.offsetHeight);

    const menu = popupInFlow ? list.closest('nav') : null;
    if (menu) {
      // Vid låg skärmhöjd kan även menyn behöva rulla fram den aktiva raden.
      const optionTop = menu.scrollTop + option.getBoundingClientRect().top -
        menu.getBoundingClientRect().top - menu.clientTop;
      menu.scrollTop = getOptionScrollTop(menu.scrollTop, menu.clientHeight, optionTop, option.offsetHeight);
    }
  }, [activeIndex, options, popupInFlow]);

  function changeQuery(value: string) {
    if (onSearchChange) onSearchChange(value);
    else setLocalQuery(value);
    setOpenQuery(value);
    setActiveId(undefined);
  }

  function showAllResults() {
    closePopup();
    if (onShowResults) onShowResults();
    else {
      navigate(buildRecipeCatalogHref({ query }));
      onNavigate?.();
    }
  }

  function selectRecipe(recipe: Recipe) {
    closePopup();
    onSearchEnd?.();
    navigate(`/recept/${recipe.slug}`, { state: createRecipeReturnState(location, query) });
    onNavigate?.();
  }

  function submitSearch() {
    if (activeOption) selectRecipe(activeOption);
    else showAllResults();
  }

  function handleInputKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (composing.current || event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      submitSearch();
      return;
    }
    if (!hasQuery) return;
    const nextIndex = getNextOptionIndex(event.key, activeIndex, options.length);
    if (nextIndex === undefined) return;
    event.preventDefault();
    setOpenQuery(query);
    setActiveId(options[nextIndex].id);
  }

  return (
    <form
      ref={formRef}
      role="search"
      aria-label={label}
      className={styles.searchContainer}
      data-popup-layout={popupInFlow ? 'inline' : undefined}
      onSubmit={(event) => {
        event.preventDefault();
        if (!composing.current) submitSearch();
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          closePopup();
          onSearchEnd?.();
        }
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || composing.current || event.nativeEvent.isComposing ||
          event.keyCode === 229 || !showPopup) return;
        // Header ska få Escape först när sökförslagen är stängda.
        event.preventDefault();
        event.stopPropagation();
        inputRef.current?.focus();
        closePopup();
      }}
    >
      <div className={styles.inputWrapper}>
        <span className={styles.searchIcon} aria-hidden="true">🔍</span>
        <input
          ref={inputRef}
          type="search"
          role="combobox"
          aria-label={label}
          aria-expanded={showListbox}
          aria-controls={showListbox ? listboxId : undefined}
          aria-autocomplete="list"
          aria-activedescendant={activeOption ? optionId(activeOption.id) : undefined}
          className={styles.input}
          placeholder={placeholder}
          value={query}
          onChange={(event) => changeQuery(event.target.value)}
          onFocus={() => setOpenQuery(query)}
          onCompositionStart={() => { composing.current = true; }}
          onCompositionEnd={() => { composing.current = false; }}
          onKeyDown={handleInputKeyDown}
        />
        {query && (
          <button
            type="button"
            className={styles.clearButton}
            onClick={() => {
              changeQuery('');
              inputRef.current?.focus();
              closePopup();
              onSearchEnd?.();
            }}
            aria-label="Rensa sökfält"
          >
            ✕
          </button>
        )}
      </div>

      <span className="visually-hidden" role="status">{statusMessage}</span>
      {showPopup && (
        <div ref={popupRef} className={styles.dropdown}>
          {showListbox ? (
            <ul ref={listRef} id={listboxId} role="listbox" tabIndex={-1} className={styles.options} aria-label="Sökförslag">
              {options.map((recipe, index) => {
                const isActive = index === activeIndex;
                return (
                  <li
                    key={recipe.id}
                    ref={isActive ? activeOptionRef : undefined}
                    id={optionId(recipe.id)}
                    role="option"
                    aria-selected={isActive}
                    className={`${styles.option} ${isActive ? styles.optionActive : ''}`}
                    onPointerDown={(event) => { if (event.button === 0) event.preventDefault(); }}
                    onClick={() => selectRecipe(recipe)}
                  >
                    <img src={recipe.imageUrl} alt="" className={styles.thumbnail} loading="lazy" width="44" height="44" />
                    <div className={styles.optionDetails}>
                      <span className={styles.optionTitle}>{recipe.title}</span>
                      <span className={styles.optionMeta}>
                        <span className={styles.badge}>{recipe.category}</span>
                        <span>⏱ {recipe.totalTimeMinutes} min</span>
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p aria-hidden="true" className={styles.noMatches}>
              {fetchStatus === 'ready' ? <>Inga recept matchade <strong>{query.trim()}</strong>.</> : statusMessage}
            </p>
          )}
          <button type="button" className={styles.showResults} onClick={showAllResults}>
            Visa alla sökresultat
          </button>
        </div>
      )}
    </form>
  );
}
