import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Button from '../Button/Button';
import ConfirmDialog from '../ConfirmDialog/ConfirmDialog';
import Pagination from '../Pagination/Pagination';
import PageSizeSelect from '../PageSizeSelect/PageSizeSelect';
import { DEFAULT_PAGE_SIZE, paginate, type PageSize } from '../../utils/pagination';
import { getRecipeImageInventory, IMAGE_STATUS_LABELS, performImageManagementAction, RecipeImageManagementError, type ImageReview, type ImageStatus, type RecipeImageInventory, type StoredRecipeImage } from '../../services/recipeImageManagement';
import { getRecipeImagePublicUrl } from '../../utils/recipeImageReference';
import styles from './RecipeImageManagement.module.css';

type Action = Parameters<typeof performImageManagementAction>[0];
type Selection = { action: Action; image: StoredRecipeImage; review?: ImageReview };
const actionLabels: Record<Action, string> = {
  remove: 'Radera bild', resume: 'Försök radera igen', reconcile: 'Kontrollera borttagningen',
  recover_upload: 'Kontrollera uppladdningen', review: 'Bekräfta granskningen',
};

function formatBytes(bytes: number | null) {
  if (bytes === null) return 'Okänd';
  const [value, unit] = bytes >= 1_000_000 ? [bytes / 1_000_000, 'MB'] : bytes >= 1_000 ? [bytes / 1_000, 'kB'] : [bytes, 'byte'];
  return `${Number(value).toLocaleString('sv-SE', { maximumFractionDigits: 1 })} ${unit}`;
}

export default function RecipeImageManagement({ beginOperation, endOperation }: { beginOperation: () => boolean; endOperation: () => void }) {
  const [inventory, setInventory] = useState<RecipeImageInventory>();
  const [filter, setFilter] = useState<ImageStatus | 'all'>('all');
  const [pageSize, setPageSize] = useState<PageSize>(DEFAULT_PAGE_SIZE);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [selection, setSelection] = useState<Selection>();
  const request = useRef<AbortController | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const listStatus = useRef<HTMLDivElement>(null);
  const active = useRef(false);

  const refresh = useCallback(async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setError('');
    try {
      const result = await getRecipeImageInventory(controller.signal);
      if (!controller.signal.aborted) setInventory(result);
    } catch (failure) {
      if (!controller.signal.aborted) setError(failure instanceof RecipeImageManagementError ? failure.message : 'Bildlistan kunde inte hämtas.');
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);

  useLayoutEffect(() => {
    active.current = true;
    void Promise.resolve().then(() => { if (active.current) return refresh(); });
    return () => { active.current = false; request.current?.abort(); };
  }, [refresh]);

  async function confirmAction() {
    if (!selection || !beginOperation()) return;
    setBusy(true);
    setNotice('');
    const current = selection;
    try {
      await performImageManagementAction(current.action, current.image, current.review);
      if (active.current) setNotice(current.action === 'remove' || current.action === 'resume' || current.action === 'reconcile'
        ? 'Bildens borttagning är verifierad.' : 'Kontrollen är genomförd. Bildens aktuella status visas i listan.');
    } catch (failure) {
      if (active.current) setNotice(failure instanceof RecipeImageManagementError ? failure.message : 'Åtgärden kunde inte bekräftas. Kontrollera statusen.');
    } finally {
      if (active.current) {
        setSelection(undefined);
        await refresh();
        setBusy(false);
      }
      endOperation();
    }
  }

  const available = !busy && !loading && !error;
  const images = inventory?.images.filter(image => filter === 'all' || image.status === filter) ?? [];
  const list = paginate(images, page, pageSize);
  // Korrigera sidan efter en bekräftad uppdatering av inventeringen.
  if (inventory && !loading && !error && page !== list.page) setPage(list.page);
  function changePage(nextPage: number) {
    setPage(nextPage);
    listStatus.current?.focus({ preventScroll: true });
    listStatus.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
  }
  const select = (action: Action, image: StoredRecipeImage, review?: ImageReview) => setSelection({ action, image, review });
  const destructive = selection?.action === 'remove' || selection?.action === 'resume';

  return (
    <section className={styles.panel} aria-labelledby="image-management-heading">
      <h2 id="image-management-heading" ref={heading} tabIndex={-1}>Bildhantering</h2>
      {inventory && <dl className={styles.summary}>
        <div><dt>Totalt antal egna bilder</dt><dd>{inventory.total}</dd></div>
        <div><dt>Använda bilder</dt><dd>{inventory.used}</dd></div>
        <div><dt>Överblivna bilder</dt><dd>{inventory.unused}</dd></div>
        <div><dt>Totalt lagringsutrymme</dt><dd>{inventory.sizeComplete ? '' : 'Minst '}{formatBytes(inventory.totalBytes)}</dd></div>
      </dl>}
      <div className={styles.filters}>
        <label htmlFor="recipe-image-status">Bildstatus</label>
        <select id="recipe-image-status" value={filter} onChange={event => { setFilter(event.target.value as ImageStatus | 'all'); setPage(1); }}>
          <option value="all">Alla bilder</option>
          {Object.entries(IMAGE_STATUS_LABELS).map(([status, label]) => <option key={status} value={status}>{label}</option>)}
        </select>
        <Button size="sm" variant="secondary" disabled={loading || busy} onClick={() => void refresh()}>Uppdatera bildlistan</Button>
      </div>
      <div role="status" aria-live="polite">{loading ? 'Hämtar bildlistan…' : notice}</div>
      {error && <p role="alert" className={styles.error}>{error}</p>}
      {inventory && <div ref={listStatus} tabIndex={-1} className={styles.listStatus}>
        <p role="status">{images.length ? `Visar ${list.first}–${list.last} av ${images.length} bilder` : 'Visar 0 bilder'}</p>
        <PageSizeSelect label="Bilder per sida" value={pageSize} onChange={size => { setPageSize(size); setPage(1); }} />
      </div>}
      {inventory && images.length === 0 && !loading && <p className={styles.empty}>Inga bilder matchar valt statusfilter.</p>}
      <Pagination page={list.page} pageCount={list.pageCount} onPageChange={changePage} label="Bildsidor överst" />
      <ul className={styles.list} aria-label="Egna receptbilder">
        {list.items.map(image => {
          const imageUrl = image.objectId && getRecipeImagePublicUrl(image.path);
          return <li className={styles.item} key={image.path}>
            <div className={styles.thumbnail}>{imageUrl && <img src={imageUrl} alt="" loading="lazy" />}</div>
            <div className={styles.content}>
              <strong className={styles.status} data-status={image.status}>{IMAGE_STATUS_LABELS[image.status]}</strong>
              <p>{formatBytes(image.size)}{image.createdAt ? ` · ${new Date(image.createdAt).toLocaleDateString('sv-SE')}` : ''}</p>
              {image.recipes.length > 0 ? <ul className={styles.recipes}>{image.recipes.map(recipe => <li key={recipe.id}><Link to={`/recept/${encodeURIComponent(recipe.slug)}`}>{recipe.title}</Link></li>)}</ul> : <p>Inga receptreferenser</p>}
              {(image.status === 'protected' || image.status === 'review') && image.protectionUntil && <p>
                Skyddstidens slut: <time dateTime={image.protectionUntil}>{new Date(image.protectionUntil).toLocaleString('sv-SE', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Stockholm' })}</time> (svensk tid).
                {' '}Rensning kräver även godkända säkerhetskontroller.
              </p>}
              {image.reviews.map(review => <div key={review.id} className={styles.review}>
                <p>{review.title} – {review.matchesExpected ? 'Förväntad ändring identifierad' : 'Aktuellt recept behöver granskas'}</p>
                {review.recipeExists && <p>Kontrollera receptets aktuella uppgifter i receptlistan före bekräftelse.</p>}
                <Button size="sm" variant="secondary" disabled={!available} onClick={() => select('review', image, review)}>Bekräfta granskningen</Button>
              </div>)}
            </div>
            {(image.status === 'ready' || image.status === 'reserved' || (image.status === 'uploading' && image.canRecoverUpload)) && <div className={styles.actions}>
                {image.status === 'ready' && <Button size="sm" variant="danger" disabled={!available} onClick={() => select('remove', image)}>Radera bild</Button>}
                {image.status === 'reserved' && <>
                  <Button size="sm" variant="secondary" disabled={!available} onClick={() => select('reconcile', image)}>Kontrollera borttagningen</Button>
                  {image.canResume && image.objectId === image.registeredId && <Button size="sm" variant="danger" disabled={!available} onClick={() => select('resume', image)}>Försök radera igen</Button>}
                </>}
                {image.status === 'uploading' && image.canRecoverUpload && <Button size="sm" variant="secondary" disabled={!available} onClick={() => select('recover_upload', image)}>Kontrollera uppladdningen</Button>}
            </div>}
          </li>;
        })}
      </ul>
      <Pagination page={list.page} pageCount={list.pageCount} onPageChange={changePage} label="Bildsidor nederst" />
      <ConfirmDialog isOpen={Boolean(selection)} title={selection ? actionLabels[selection.action] : ''}
        message={destructive ? 'Bilden tas bort permanent från bildlagringen om serverns kontroller godkänns.' : selection?.action === 'review'
          ? 'Bekräfta att du har granskat det aktuella sparresultatet och att den tidigare bilden inte behöver bevaras för denna ändring. Servern kontrollerar att uppgifterna fortfarande är aktuella.'
          : 'Kontrollera det tidigare resultatet. Servern verifierar objektets aktuella identitet och skyddsstatus.'}
        variant={destructive ? 'danger' : 'primary'} confirmLabel={selection ? actionLabels[selection.action] : 'Bekräfta'}
        isLoading={busy} onConfirm={() => void confirmAction()} onCancel={() => { if (!busy) setSelection(undefined); }}
        onRestoreFallbackFocus={() => heading.current?.focus()} />
    </section>
  );
}
