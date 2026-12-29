import { useId } from 'react';
import { PAGE_SIZES, parsePageSize, type PageSize } from '../../utils/pagination';
import styles from './PageSizeSelect.module.css';

interface PageSizeSelectProps {
  value: PageSize;
  onChange: (value: PageSize) => void;
  label?: string;
}

export default function PageSizeSelect({ value, onChange, label = 'Recept per sida' }: PageSizeSelectProps) {
  const id = useId();
  return (
    <div className={styles.control}>
      <label htmlFor={id}>{label}</label>
      <select id={id} className={styles.select} value={value} onChange={(event) => onChange(parsePageSize(event.target.value))}>
        {PAGE_SIZES.map((size) => <option key={size} value={size}>{size === 'alla' ? 'Alla' : size}</option>)}
      </select>
    </div>
  );
}
