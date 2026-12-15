# Budowanie i dystrybucja aplikacji mobilnej

> Aplikacji **nie skompilowano** w środowisku, w którym powstał kod (brak Xcode i Android SDK).
> Kod przechodzi `flutter analyze` i testy. Pierwsze uruchomienie na telefonie trzeba wykonać według tej instrukcji.

## Wymagania
- Flutter 3.50+ (`flutter doctor` bez błędów dla wybranej platformy).
- Android: Android Studio + SDK, telefon z Androidem 7+ (minSdk z Fluttera).
- iOS: Mac z Xcode 16+, konto Apple Developer, iPhone/iPad z iOS 15+.

## Konfiguracja (bez kluczy w kodzie)
Adres i klucz publiczny Supabase przekazuje się przy budowaniu:
```bash
cd apps/mobile
flutter pub get
flutter run --dart-define=SUPABASE_URL=https://<projekt>.supabase.co --dart-define=SUPABASE_ANON_KEY=<anon key>
```
Do testu z lokalnym Supabase podaj adres IP komputera w sieci (np. `http://192.168.1.10:54321`), nie `127.0.0.1`.
Na Androidzie ruch HTTP (bez S) jest domyślnie blokowany – do testów lokalnych użyj HTTPS lub tymczasowo zezwól
na cleartext w konfiguracji debug.

## Lista kontrolna pierwszego uruchomienia (na urządzeniu)
1. Logowanie kontem demo (np. `worker@demo.spedwood.local`), lista „Moje obchody”.
2. Wydruk arkusza etykiet z panelu (Kody QR → zaznacz → PDF) i skan etykiety – otwiera się formularz punktu.
3. Próba skanu obcego kodu (np. kod produktu) – komunikat „Nieznany kod”.
4. Zapis NOK bez komentarza/zdjęcia – blokada z komunikatem; ze zdjęciem z aparatu – zapis.
5. Tryb samolotowy: zapis kilku punktów, licznik „Do wysłania”, wyłączenie trybu samolotowego – automatyczna wysyłka,
   obchód i niezgodność widoczne w panelu.
6. Zakończenie obchodu z brakującymi punktami – ostrzeżenie i status „niekompletny”.
7. Zmiana języka (PL/EN/UK/DE) i motywu (jasny/ciemny) w Ustawieniach.

## Android – wydanie
```bash
keytool -genkey -v -keystore ~/spedwood-upload.jks -keyalg RSA -keysize 2048 -validity 10000 -alias upload
# android/key.properties (NIE commitować): storePassword, keyPassword, keyAlias=upload, storeFile=/ścieżka/spedwood-upload.jks
flutter build appbundle --release --dart-define=SUPABASE_URL=... --dart-define=SUPABASE_ANON_KEY=...
```
Konfigurację podpisu w `android/app/build.gradle.kts` (signingConfigs → release) dodaj według
dokumentacji Flutter „Build and release an Android app”.

**Google Play:** konto Google Play Console (jednorazowa opłata rejestracyjna), aplikacja → ścieżka testów
wewnętrznych → wgraj `.aab` → zaproś testerów. Dla aplikacji tylko dla pracowników: Managed Google Play
(prywatna aplikacja dla organizacji w Google Workspace / EMM) albo dystrybucja `.apk` przez system MDM.

## iOS – wydanie
1. `open ios/Runner.xcworkspace` → Signing & Capabilities → wybierz Team, ustaw Bundle Identifier (np. `pl.spedwood.inspector`).
2. `flutter build ipa --release --dart-define=SUPABASE_URL=... --dart-define=SUPABASE_ANON_KEY=...`
3. Wyślij `build/ios/ipa/*.ipa` przez Transporter lub Xcode Organizer do App Store Connect.
4. **TestFlight:** App Store Connect → TestFlight → dodaj testerów wewnętrznych (do 100 osób z zespołu) lub zewnętrznych.
5. **Apple Business Manager (aplikacja tylko dla firmy):** firma zakłada konto Apple Business Manager
   (wymaga numeru D-U-N-S), przy wysyłce do recenzji wybierz „Custom App Distribution” i wskaż organizację;
   pracownicy instalują aplikację prywatnie (lub przez MDM), bez publikacji w App Store.

Opis użycia aparatu (`NSCameraUsageDescription`) jest już w `ios/Runner/Info.plist`.

## Testy automatyczne
```bash
flutter analyze
flutter test test/domain_test.dart test/sync_test.dart
SSI_LIVE=1 SUPABASE_ANON_KEY=... DEMO_PASSWORD=... flutter test test/live   # z uruchomionym lokalnym Supabase
```
