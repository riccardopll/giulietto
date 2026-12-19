export const ink = {
  paper: "#e6d7b6",
  stock: "#fbf6e9",
  edge: "#cdb98e",
  black: "#2a1c10",
  sepia: "#5b4229",
  vermilion: "#c4301c",
  wax: "#b3261a",
  waxDark: "#6f120d",
  ultramarine: "#233f96",
  ochre: "#c4912b",
  green: "#3c6b38",
  shadow: "#2b1806",
};

export const type = {
  roman: "IMFellEnglish_400Regular",
  italic: "IMFellEnglish_400Regular_Italic",
  slab: "AlfaSlabOne_400Regular",
};

export const fontFiles = {
  [type.roman]: require("@expo-google-fonts/im-fell-english/400Regular/IMFellEnglish_400Regular.ttf"),
  [type.italic]: require("@expo-google-fonts/im-fell-english/400Regular_Italic/IMFellEnglish_400Regular_Italic.ttf"),
  [type.slab]: require("@expo-google-fonts/alfa-slab-one/400Regular/AlfaSlabOne_400Regular.ttf"),
};
