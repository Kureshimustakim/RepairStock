import { createContext, useContext } from 'react';

/** Opens the phone's page menu (set by AppLayout; null outside it). */
export const MenuContext = createContext(null);
export const useOpenMenu = () => useContext(MenuContext);
