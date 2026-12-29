import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, ReactNode, useContext, useEffect, useState } from 'react';

type HouseholdContextValue = {
  householdId: string | null;
  setHouseholdId: (id: string | null) => void;
};

const HouseholdContext = createContext<HouseholdContextValue>({
  householdId: null,
  setHouseholdId: () => undefined,
});

export function HouseholdProvider({ children }: { children: ReactNode }) {
  const [householdId, setHouseholdIdState] = useState<string | null>(null);

  useEffect(() => {
    void AsyncStorage.getItem('householdId').then(value => setHouseholdIdState(value));
  }, []);

  const setHouseholdId = (id: string | null) => {
    setHouseholdIdState(id);
    if (id) void AsyncStorage.setItem('householdId', id);
    else void AsyncStorage.removeItem('householdId');
  };

  return (
    <HouseholdContext.Provider value={{ householdId, setHouseholdId }}>
      {children}
    </HouseholdContext.Provider>
  );
}

export const useHousehold = () => useContext(HouseholdContext);
