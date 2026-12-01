import { Fragment } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { CUISINES, Filter, FILTERS } from "../data/find";
import { fontMedium, useTheme } from "../theme";
import { useScale } from "./scale";
import { useStore } from "./store";

// Food filters as a row of chips: sweet / savoury, meat / fish / no meat, then the cuisines. Saved for next time,
// and used by the home feed, search, the dish picker and the random КБЖУ week.
export function FilterChips({ pad = 20 }: { pad?: number }) {
  const k = useScale();
  const t = useTheme();
  const { filters, setFilters } = useStore();
  const flip = (f: Filter) =>
    setFilters(
      filters.includes(f) ? filters.filter((x) => x !== f) : [...filters, f],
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
        ...CUISINES.map(([c, label]) => [c, label] as [Filter, string]),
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
            <Pressable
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
                backgroundColor: on ? t.text : "transparent",
                opacity: pressed ? 0.7 : 1,
              })}
            >
              <Text
                style={{
                  fontFamily: fontMedium,
                  fontSize: 13 * k,
                  color: on ? t.bg[0] : t.text,
                }}
              >
                {label}
              </Text>
            </Pressable>
          </Fragment>
        );
      })}
    </ScrollView>
  );
}
