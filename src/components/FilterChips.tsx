import { Fragment } from "react";
import { ScrollView, Text, View } from "react-native";
import { recipes } from "../data";
import { CUISINES, cuisineOf, Filter, FILTERS } from "../data/find";
import { FILTER_EMOJI } from "../data/labels";
import { fontMedium, useTheme } from "../theme";
import { useScale } from "./scale";
import { useStore } from "./store";
import { Fill, Tap, tick } from "./motion";

// Food filters as a row of chips: sweet / savoury, meat / fish / no meat, then the cuisines. Saved for next time,
// and used by the home feed, search, the dish picker and the random КБЖУ week.
// Only cuisines that already have at least one recipe get a chip.
const LIVE = new Set(recipes.map(cuisineOf));
const SHOWN = CUISINES.filter(([c]) => LIVE.has(c));

export function FilterChips({ pad = 20 }: { pad?: number }) {
  const k = useScale();
  const t = useTheme();
  const { filters, setFilters } = useStore();
  const flip = (f: Filter) => (
    tick(),
    setFilters(
      filters.includes(f) ? filters.filter((x) => x !== f) : [...filters, f],
    )
  );
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: pad * k, gap: 8 * k }}
      keyboardShouldPersistTaps="handled"
    >
      {[
        ...FILTERS,
        ...SHOWN.map(([c, label]) => [c, label] as [Filter, string]),
      ].map(([f, label], i) => {
        const on = filters.includes(f);
        return (
          <Fragment key={f}>
            {/* A thin line between the food filters and the cuisines. */}
            {i === FILTERS.length && (
              <View
                style={{
                  width: 1,
                  alignSelf: "stretch",
                  marginVertical: 6 * k,
                  backgroundColor: t.textSoft,
                  opacity: 0.5,
                }}
              />
            )}
            <Tap
              onPress={() => flip(f)}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              style={({ pressed }) => ({
                height: 34 * k,
                paddingHorizontal: 14 * k,
                borderRadius: 100,
                justifyContent: "center",
                borderWidth: 1,
                borderColor: on ? t.text : t.textSoft,
                opacity: pressed ? 0.7 : 1,
              })}
            >
              <Fill on={on} color={t.text} />
              <Text
                style={{
                  fontFamily: fontMedium,
                  fontSize: 13 * k,
                  color: on ? t.bg[0] : t.text,
                }}
              >
                {FILTER_EMOJI[f]} {label}
              </Text>
            </Tap>
          </Fragment>
        );
      })}
    </ScrollView>
  );
}
