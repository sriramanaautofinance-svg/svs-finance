import { useFonts } from "expo-font";

export function useAppFonts() {
  return useFonts({
    TiroTamil: require("../../assets/fonts/TiroTamil-Regular.ttf"),
    TiroTamilItalic: require("../../assets/fonts/TiroTamil-Italic.ttf"),
    Inter: require("../../assets/fonts/Inter-Regular.ttf"),
    InterMedium: require("../../assets/fonts/Inter-Medium.ttf"),
    InterSemiBold: require("../../assets/fonts/Inter-SemiBold.ttf"),
    InterBold: require("../../assets/fonts/Inter-Bold.ttf"),
  });
}
