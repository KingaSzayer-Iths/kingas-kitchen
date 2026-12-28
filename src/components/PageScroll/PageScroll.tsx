import { Component } from 'react';
import { useLocation, useNavigationType, type Location, type NavigationType } from 'react-router-dom';
import { scrollPageTo } from '../../utils/pageScroll';
import { getRecipeReturnScrollLocation } from '../../utils/recipeReturnNavigation';

type ScrollLocation = Pick<Location, 'key' | 'pathname' | 'search' | 'hash'> & { state?: unknown };
type Props = { location: ScrollLocation; navigationType: NavigationType };

const STORAGE_KEY = 'kingas-kitchen:page-scroll';
const MAX_SAVED_POSITIONS = 100;

function entryKey({ key, pathname, search, hash }: ScrollLocation) {
  return JSON.stringify([key, pathname, search, hash]);
}

function readPositions(): Map<string, number> {
  try {
    const saved: unknown = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? '[]');
    if (Array.isArray(saved)) {
      return new Map(saved.filter((entry): entry is [string, number] =>
        Array.isArray(entry) && typeof entry[0] === 'string' &&
        Number.isFinite(entry[1]) && entry[1] >= 0
      ));
    }
  } catch {
    // Scrollning inom appen fungerar även om sessionslagringen är otillgänglig.
  }
  return new Map();
}

export class ScrollController extends Component<Props, never, number | null> {
  private positions = new Map<string, number>();
  private previousRestoration?: ScrollRestoration;
  private cancelRestore?: () => void;

  componentDidMount() {
    this.previousRestoration = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';
    window.addEventListener('pagehide', this.savePositions);

    const returnsToDocument = performance.getEntriesByType('navigation').some((entry) =>
      'type' in entry && (entry.type === 'reload' || entry.type === 'back_forward')
    );
    if (returnsToDocument) {
      this.positions = readPositions();
      const saved = this.positions.get(entryKey(this.props.location));
      if (saved !== undefined) this.restore(saved);
    }
  }

  // Läs positionen innan den nya sidans innehåll kan ändra dokumenthöjden.
  getSnapshotBeforeUpdate({ location }: Props) {
    return entryKey(location) === entryKey(this.props.location) ? null : window.scrollY;
  }

  componentDidUpdate({ location: previous }: Props, _state: never, snapshot: number | null) {
    if (snapshot === null) return;
    this.cancelRestore?.();
    this.remember(previous, snapshot);

    const { location, navigationType } = this.props;
    // Om historikåtergång inte kan verifieras används en vanlig länk med listans sparade position.
    const returnLocation = navigationType === 'PUSH' ? getRecipeReturnScrollLocation({ ...location, state: location.state }) : undefined;
    const saved = navigationType === 'POP' ? this.positions.get(entryKey(location))
      : returnLocation ? this.positions.get(entryKey(returnLocation)) : undefined;
    if (saved !== undefined) {
      this.restore(saved);
    } else if (location.pathname !== previous.pathname && !location.hash) {
      scrollPageTo(0);
    }
  }

  componentWillUnmount() {
    this.cancelRestore?.();
    window.removeEventListener('pagehide', this.savePositions);
    if (this.previousRestoration !== undefined) {
      window.history.scrollRestoration = this.previousRestoration;
    }
  }

  private remember(location: ScrollLocation, top: number) {
    const key = entryKey(location);
    this.positions.delete(key);
    this.positions.set(key, top);
    if (this.positions.size > MAX_SAVED_POSITIONS) {
      const oldest = this.positions.keys().next().value;
      if (oldest !== undefined) this.positions.delete(oldest);
    }
  }

  private savePositions = () => {
    this.remember(this.props.location, window.scrollY);
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify([...this.positions]));
    } catch {
      // Positionerna finns kvar i minnet under pågående sidbesök.
    }
  };

  private restore(top: number) {
    scrollPageTo(top);
    if (window.scrollY >= top - 1) return;

    // Recept som hämtas efter omladdning kan göra sidan högre först senare.
    const events = new AbortController();
    const observer = new ResizeObserver(() => {
      scrollPageTo(top);
      if (window.scrollY >= top - 1) cancel();
    });
    const timeout = window.setTimeout(() => cancel(), 3000);
    const cancel = () => {
      observer.disconnect();
      events.abort();
      window.clearTimeout(timeout);
      this.cancelRestore = undefined;
    };
    this.cancelRestore = cancel;
    observer.observe(document.body);
    for (const event of ['wheel', 'touchstart', 'pointerdown', 'keydown']) {
      window.addEventListener(event, cancel, { signal: events.signal, passive: true });
    }
  }

  render() {
    return null;
  }
}

export default function PageScroll() {
  return <ScrollController location={useLocation()} navigationType={useNavigationType()} />;
}
