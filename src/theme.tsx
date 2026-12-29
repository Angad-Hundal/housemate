import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import { useColorScheme } from 'react-native';

export const palettes = {
  light: {
    bg: '#FFFFFF', surface: '#F4F5F7', text: '#17191C', muted: '#555D66',
    border: '#D5D9DE', accent: '#0B6E5F', onAccent: '#FFFFFF', danger: '#B3261E',
  },
  dark: {
    bg: '#111315', surface: '#1C1F23', text: '#F2F3F5', muted: '#AAB2BC',
    border: '#353A41', accent: '#4FD1B5', onAccent: '#08211C', danger: '#FF8A80',
  },
};

export type Choice = 'system' | 'light' | 'dark';
type ThemeContextValue = {
  colors: typeof palettes.light;
  dark: boolean;
  choice: Choice;
  setChoice: (choice: Choice) => void;
};

const Ctx = createContext<ThemeContextValue>({
  colors: palettes.light,
  dark: false,
  choice: 'system',
  setChoice: () => undefined,
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const device = useColorScheme();
  const [choice, setChoiceState] = useState<Choice>('system');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem('theme')
      .then(value => {
        if (value === 'light' || value === 'dark' || value === 'system') {
          setChoiceState(value);
        }
      })
      .finally(() => setReady(true));
  }, []);

  const dark = choice === 'dark' || (choice === 'system' && device === 'dark');
  const setChoice = useCallback((next: Choice) => {
    setChoiceState(next);
    void AsyncStorage.setItem('theme', next);
  }, []);

  if (!ready) return null;
  return (
    <Ctx.Provider value={{ colors: dark ? palettes.dark : palettes.light, dark, choice, setChoice }}>
      {children}
    </Ctx.Provider>
  );
}

export const useTheme = () => useContext(Ctx);
