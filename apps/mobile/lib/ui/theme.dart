import 'package:material_ui/material_ui.dart';

/// Industrial look: high contrast, large touch targets (usable with gloves), no decoration.
const brand = Color(0xFF1F4E3D);
const okColor = Color(0xFF2B8A3E);
const nokColor = Color(0xFFC92A2A);
const warnColor = Color(0xFFE67700);
const criticalColor = Color(0xFF7A0019);

ThemeData buildTheme(Brightness b) {
  final scheme = ColorScheme.fromSeed(seedColor: brand, brightness: b);
  return ThemeData(
    colorScheme: scheme,
    useMaterial3: true,
    visualDensity: VisualDensity.standard,
    materialTapTargetSize: MaterialTapTargetSize.padded,
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(minimumSize: const Size(64, 56), textStyle: const TextStyle(fontSize: 18, fontWeight: FontWeight.w600)),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(minimumSize: const Size(64, 56), textStyle: const TextStyle(fontSize: 17, fontWeight: FontWeight.w600)),
    ),
    inputDecorationTheme: const InputDecorationTheme(border: OutlineInputBorder(), contentPadding: EdgeInsets.symmetric(horizontal: 14, vertical: 16)),
    listTileTheme: const ListTileThemeData(minVerticalPadding: 12),
  );
}
