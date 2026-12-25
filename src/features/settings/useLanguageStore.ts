import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { SupportedLanguage } from '@/features/duel/utils/dictionary';

interface LanguageState {
  /** The language of the words to type and of the menus. */
  language: SupportedLanguage;
  setLanguage: (language: SupportedLanguage) => void;
}

export const useLanguageStore = create<LanguageState>()(
  persist(
    (set) => ({
      language: 'ES',
      setLanguage: (language) => set({ language }),
    }),
    { name: 'typeout-language' }
  )
);
