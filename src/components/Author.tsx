import { Image } from 'expo-image';
import { View } from 'react-native';
import { Recipe } from '../data';
import { Icon } from './Icon';
import { usePick } from './store';

// Who wrote a recipe. Today that is Buzzcook itself, or the person for a dish they put together;
// cooks with their own pages come later and get their ids here.
export type Author = { id: string; name: string };
export const BUZZCOOK: Author = { id: 'buzzcook', name: 'Buzzcook' };
export const authorOf = (r: { own?: boolean } | Recipe | undefined, nick?: string): Author => (r && (r as Recipe).own ? { id: 'me', name: nick || 'Ти' } : BUZZCOOK);

// The author's round picture: our mark, or the person's own photo.
export function AuthorDot({ id, size }: { id: string; size: number }) {
  const avatar = usePick((s) => s.me.avatar);
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden', backgroundColor: '#000', alignItems: 'center', justifyContent: 'center' }}>
      {id === 'me' ? (
        avatar ? <Image source={{ uri: avatar }} style={{ width: size, height: size }} contentFit="cover" /> : <Icon name="user" size={size * 0.6} color="#fff" />
      ) : (
        <Image source={require('../../assets/awards/author-buzzcook.webp')} style={{ width: size, height: size }} contentFit="cover" />
      )}
    </View>
  );
}
