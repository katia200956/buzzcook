import { tab } from '../../components/tab';
import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { useStore } from '../../components/store';
import { ShopScreen } from './cart';

// The third tab is the shopping list: what to buy for the week's plan, minus what is at home.
function Shopping() {
  const { shopNew, seenShop } = useStore();
  // Looking at the list clears the red dot on its tab.
  useFocusEffect(useCallback(() => { if (shopNew) seenShop(); }, [shopNew, seenShop]));
  return <ShopScreen />;
}

export default tab(Shopping);
