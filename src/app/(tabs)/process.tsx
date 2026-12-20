import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { Page } from '../../components/Page';
import { useStore } from '../../components/store';
import { ShopList } from './cart';

// The third tab is the shopping list: what to buy for the week's plan, minus what is at home.
export default function Shopping() {
  const { shopNew, seenShop } = useStore();
  // Looking at the list clears the red dot on its tab.
  useFocusEffect(useCallback(() => { if (shopNew) seenShop(); }, [shopNew, seenShop]));
  return (
    <Page>
      <ShopList />
    </Page>
  );
}
