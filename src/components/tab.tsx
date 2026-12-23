import { useIsFocused } from 'expo-router';
import { ComponentType } from 'react';
import { Freeze } from 'react-freeze';

// A tab that is not on screen sleeps: it keeps its state and scroll, but does no work when the
// store changes (a heart on the home page no longer redraws the plan, the fridge and the profile).
// It catches up the moment it is opened.
export const tab = (Screen: ComponentType) =>
  function Tab() {
    const focused = useIsFocused();
    return (
      <Freeze freeze={!focused}>
        <Screen />
      </Freeze>
    );
  };
