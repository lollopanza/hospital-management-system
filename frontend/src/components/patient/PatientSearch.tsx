import React, { useEffect, useRef, useState } from 'react';
import styles from './PatientSearch.module.css';

interface PatientSearchProps {
  onSearch: (query: string) => void;
  isLoading?: boolean;
}

export const PatientSearch: React.FC<PatientSearchProps> = ({ onSearch, isLoading = false }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const searchTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (searchTimeout.current) {
        clearTimeout(searchTimeout.current);
      }
    };
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const query = e.target.value;
    setSearchQuery(query);

    if (searchTimeout.current) {
      clearTimeout(searchTimeout.current);
    }

    searchTimeout.current = setTimeout(() => {
      onSearch(query);
    }, 300);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchTimeout.current) {
      clearTimeout(searchTimeout.current);
    }
    onSearch(searchQuery);
  };

  const handleClear = () => {
    if (searchTimeout.current) {
      clearTimeout(searchTimeout.current);
    }
    setSearchQuery('');
    onSearch('');
  };

  return (
    <form className={styles.searchContainer} onSubmit={handleSubmit}>
      <div className={styles.searchWrapper}>
        <input
          type="text"
          className={styles.searchInput}
          placeholder="Cerca per nome, email o telefono..."
          value={searchQuery}
          onChange={handleChange}
          autoComplete="off"
        />
        {searchQuery && (
          <button
            type="button"
            className={styles.clearButton}
            onClick={handleClear}
            title="Cancella ricerca"
          >
            ✕
          </button>
        )}
        <button
          type="submit"
          className={styles.searchButton}
          disabled={isLoading}
        >
          {isLoading ? 'Ricerca...' : '🔍'}
        </button>
      </div>
    </form>
  );
};

export default PatientSearch;
