import { useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fmtQty, guessKey, INGREDIENTS, Unit } from "../../data/pantry";
import { ProductTile } from "../ProductTile";
import { useScale } from "../scale";
import { Scanner } from "../Scanner";
import { Extra, useStore } from "../store";

const body400 = "Unbounded_300Light";
const body700 = "Unbounded_600SemiBold";
const PANEL = "#2a2a2b";
const LINE = "#3a3a3c";
const MUTED = "#a3a3a1";
const FG = "#f5f5f4";
const INK = "#1f1f20";

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const START: Record<Unit, number> = { г: 100, мл: 100, шт: 1, є: 0 };
type Pick = Extra & { fromFridge: boolean };
type Stage =
  | { at: "pick" }
  | { at: "list" }
  | { at: "amount"; x: Pick }
  | { at: "fridge"; x: Pick };

// "Додати свій інгредієнт" on a recipe: opens straight on what is in the fridge; any other product comes
// from the two round buttons top right (barcode, + for the whole catalogue); a product that was not at home can go into the fridge at the end.
export function AddIngredient({
  open,
  onClose,
  onAdd,
  skip,
}: {
  open: boolean;
  onClose: () => void;
  onAdd: (x: Extra) => void;
  skip: string[];
}) {
  const k = useScale();
  const insets = useSafeAreaInsets();
  const { fridge, addFridge } = useStore();
  const [stage, setStage] = useState<Stage>({ at: "pick" });
  const [query, setQuery] = useState("");
  const [qty, setQty] = useState("");
  const [scan, setScan] = useState(false);
  const [was, setWas] = useState(false);
  if (open && !was) {
    setWas(true);
    setStage({ at: "pick" });
    setQuery("");
  }
  if (!open && was) setWas(false);

  const lower = skip.map((x) => x.toLowerCase());
  const inFridge = fridge.filter((x) => !lower.includes(x.name.toLowerCase()));
  const toAmount = (x: Pick) => {
    setQty(x.unit === "є" ? "" : String(x.qty || START[x.unit]));
    setStage({ at: "amount", x });
  };
  const finish = (x: Pick) => {
    onAdd({ key: x.key, name: x.name, qty: x.qty, unit: x.unit });
    onClose();
  };
  const confirmAmount = (x: Pick) => {
    const n =
      x.unit === "є" ? 0 : Math.max(0, Number(qty.replace(",", ".")) || 0);
    const y = { ...x, qty: n };
    if (y.fromFridge) finish(y);
    else setStage({ at: "fridge", x: y });
  };

  const q = query.trim().toLowerCase();
  const list = Object.entries(INGREDIENTS)
    .filter(
      ([, x]) =>
        !lower.includes(x.name.toLowerCase()) &&
        (!q ||
          x.name.toLowerCase().includes(q) ||
          (x.alias ?? []).some((a) => a.includes(q))),
    )
    .sort((a, b) => a[1].name.localeCompare(b[1].name, "uk"))
    .slice(0, 60);

  const txt = {
    fontFamily: body400,
    fontSize: 13.2 * k,
    lineHeight: 18.5 * k,
    color: FG,
  };
  const label = {
    fontFamily: body700,
    fontSize: 9.7 * k,
    letterSpacing: 1.2 * k,
    color: MUTED,
    marginTop: 16 * k,
    marginBottom: 6 * k,
  };
  const btn = (on: boolean) => ({
    flex: 1,
    borderRadius: 14 * k,
    paddingVertical: 13 * k,
    alignItems: "center" as const,
    backgroundColor: on ? FG : "transparent",
    borderWidth: 1,
    borderColor: on ? FG : LINE,
  });
  const btnTxt = (on: boolean) => ({
    fontFamily: body700,
    fontSize: 13.2 * k,
    color: on ? INK : FG,
  });
  const round = {
    width: 40 * k,
    height: 40 * k,
    borderRadius: 100,
    borderWidth: 1,
    borderColor: LINE,
    alignItems: "center" as const,
    justifyContent: "center" as const,
  };
  const row = {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: 12 * k,
    paddingVertical: 8 * k,
    borderBottomWidth: 1,
    borderBottomColor: LINE,
  };

  const title =
    stage.at === "pick"
      ? "З холодильника"
      : stage.at === "list"
        ? "Каталог продуктів"
        : stage.at === "amount"
          ? stage.x.name
          : "Додати в холодильник?";

  return (
    <>
      <Modal
        visible={open && !scan}
        transparent
        animationType="slide"
        onRequestClose={onClose}
      >
        <Pressable
          onPress={onClose}
          style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.55)" }}
          accessibilityLabel="Закрити"
        />
        {/* The height limit lives here, against the whole screen: a percentage on the panel itself
            was counted from this wrapper (which is only as tall as the panel), so the panel was cut
            short and the page and tab bar showed through under it. */}
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={{ maxHeight: "86%" }}
        >
          <View
            style={{
              backgroundColor: PANEL,
              borderTopLeftRadius: 22 * k,
              borderTopRightRadius: 22 * k,
              paddingHorizontal: 16 * k,
              paddingTop: 10 * k,
              paddingBottom:
                insets.bottom + 16 * k,
              flexShrink: 1,
            }}
          >
            <View
              style={{
                alignSelf: "center",
                width: 40 * k,
                height: 4 * k,
                borderRadius: 2,
                backgroundColor: LINE,
                marginBottom: 10 * k,
              }}
            />
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 10 * k,
              }}
            >
              {stage.at !== "pick" && (
                <Pressable
                  onPress={() => setStage({ at: "pick" })}
                  hitSlop={8}
                  accessibilityLabel="Назад"
                >
                  <Text
                    style={{
                      fontFamily: body700,
                      fontSize: 19 * k,
                      color: FG,
                      marginTop: -3 * k,
                    }}
                  >
                    ‹
                  </Text>
                </Pressable>
              )}
              <Text
                style={{
                  flex: 1,
                  fontFamily: body700,
                  fontSize: 16 * k,
                  color: FG,
                }}
              >
                {title}
              </Text>
              {stage.at === "pick" && (
                <>
                  {/* Top right: any other product, by barcode or from the whole catalogue. */}
                  <Pressable
                    onPress={() => setScan(true)}
                    style={round}
                    accessibilityRole="button"
                    accessibilityLabel="Додати за штрих-кодом"
                  >
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "stretch",
                        height: 16 * k,
                        gap: 1.6 * k,
                      }}
                    >
                      {[2, 1, 3, 1, 1, 2, 1, 3, 2].map((w, i) => (
                        <View
                          key={i}
                          style={{ width: w * 1.1 * k, backgroundColor: FG }}
                        />
                      ))}
                    </View>
                  </Pressable>
                  <Pressable
                    onPress={() => setStage({ at: "list" })}
                    style={round}
                    accessibilityRole="button"
                    accessibilityLabel="Додати з каталогу продуктів"
                  >
                    <Text
                      style={{
                        fontFamily: body700,
                        fontSize: 22 * k,
                        lineHeight: 24 * k,
                        color: FG,
                        marginTop: -2 * k,
                      }}
                    >
                      +
                    </Text>
                  </Pressable>
                </>
              )}
            </View>

            {stage.at === "pick" && (
              <View style={{ marginTop: 4 * k }}>
                <Text style={[label, { marginTop: 10 * k }]}>
                  ОБЕРИ, ЩО Є ВДОМА
                </Text>
                {inFridge.length ? (
                  <ScrollView style={{ maxHeight: 440 * k }}>
                    {inFridge.map((x) => (
                      <Pressable
                        key={x.id}
                        onPress={() =>
                          toAmount({
                            key: x.key,
                            name: x.name,
                            qty:
                              x.unit === "є"
                                ? 0
                                : Math.min(x.qty, START[x.unit]) ||
                                  START[x.unit],
                            unit: x.unit,
                            fromFridge: true,
                          })
                        }
                        style={row}
                      >
                        <ProductTile size={36 * k} name={x.name} k={x.key} />
                        <Text style={[txt, { flex: 1 }]}>{cap(x.name)}</Text>
                        <Text style={[txt, { color: MUTED }]}>
                          {fmtQty(x.qty, x.unit) || "є"}
                        </Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                ) : (
                  <Text style={[txt, { color: MUTED }]}>
                    У холодильнику поки порожньо. Додай продукт штрих-кодом або
                    плюсиком угорі.
                  </Text>
                )}
              </View>
            )}

            {stage.at === "list" && (
              <>
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Знайти продукт"
                  placeholderTextColor={MUTED}
                  autoFocus
                  style={[
                    txt,
                    {
                      marginTop: 12 * k,
                      borderWidth: 1,
                      borderColor: LINE,
                      borderRadius: 12 * k,
                      paddingHorizontal: 12 * k,
                      paddingVertical: 10 * k,
                    },
                  ]}
                />
                <ScrollView
                  style={{ marginTop: 6 * k, height: 380 * k }}
                  keyboardShouldPersistTaps="handled"
                >
                  {list.map(([key, x]) => (
                    <Pressable
                      key={key}
                      onPress={() =>
                        toAmount({
                          key,
                          name: x.name,
                          qty: START[x.unit],
                          unit: x.unit,
                          fromFridge: false,
                        })
                      }
                      style={row}
                    >
                      <ProductTile size={36 * k} name={x.name} k={key} />
                      <Text style={[txt, { flex: 1 }]}>{cap(x.name)}</Text>
                    </Pressable>
                  ))}
                  {!list.length && (
                    <Text style={[txt, { color: MUTED, marginTop: 10 * k }]}>
                      Такого продукту немає. Спробуй штрих-код.
                    </Text>
                  )}
                </ScrollView>
              </>
            )}

            {stage.at === "amount" && (
              <>
                {stage.x.unit === "є" ? (
                  <Text style={[txt, { color: MUTED, marginTop: 12 * k }]}>
                    Додамо без кількості, за смаком.
                  </Text>
                ) : (
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 10 * k,
                      marginTop: 14 * k,
                    }}
                  >
                    <TextInput
                      value={qty}
                      onChangeText={setQty}
                      keyboardType="decimal-pad"
                      autoFocus
                      selectTextOnFocus
                      style={[
                        txt,
                        {
                          flex: 1,
                          fontSize: 20 * k,
                          lineHeight: 26 * k,
                          borderWidth: 1,
                          borderColor: LINE,
                          borderRadius: 12 * k,
                          paddingHorizontal: 12 * k,
                          paddingVertical: 10 * k,
                        },
                      ]}
                    />
                    <Text style={[txt, { fontSize: 16 * k, color: MUTED }]}>
                      {stage.x.unit}
                    </Text>
                  </View>
                )}
                <Pressable
                  onPress={() => confirmAmount(stage.x)}
                  style={[btn(true), { flex: 0, marginTop: 16 * k }]}
                  accessibilityRole="button"
                >
                  <Text style={btnTxt(true)}>Додати в рецепт</Text>
                </Pressable>
              </>
            )}

            {stage.at === "fridge" && (
              <>
                <Text style={[txt, { color: MUTED, marginTop: 10 * k }]}>
                  {stage.x.name}
                  {stage.x.qty
                    ? `, ${fmtQty(stage.x.qty, stage.x.unit).trim()}`
                    : ""}
                  . Покласти його й у холодильник, щоб він був у списку того, що
                  є вдома?
                </Text>
                <View
                  style={{
                    flexDirection: "row",
                    gap: 10 * k,
                    marginTop: 16 * k,
                  }}
                >
                  <Pressable
                    onPress={() => finish(stage.x)}
                    style={btn(false)}
                    accessibilityRole="button"
                  >
                    <Text style={btnTxt(false)}>Ні</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      addFridge({
                        key: stage.x.key,
                        name: stage.x.name,
                        qty: stage.x.qty,
                        unit: stage.x.unit,
                      });
                      finish(stage.x);
                    }}
                    style={btn(true)}
                    accessibilityRole="button"
                  >
                    <Text style={btnTxt(true)}>Так</Text>
                  </Pressable>
                </View>
              </>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>
      <Scanner
        open={open && scan}
        onClose={() => setScan(false)}
        onAdd={(x, grams) => {
          setScan(false);
          // The scanner already asked for grams, so go straight to the fridge question.
          setStage({
            at: "fridge",
            x: {
              key: guessKey(x.name),
              name: x.name,
              qty: grams,
              unit: "г",
              fromFridge: false,
            },
          });
        }}
      />
    </>
  );
}
